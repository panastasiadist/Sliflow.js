import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
    createMutationRecord,
    fireMutationObserverCallbacks,
    resetMutationObserverCallbacks,
} from '../__mocks__/MutationObserver';
import { createPluginMockBundle, PluginMockBundle } from '../__mocks__/createPluginMockBundle';
import { fireResizeObserverCallbacks, resetResizeObserverCallbacks } from '../__mocks__/ResizeObserver';
import SlideRefreshPlugin from '../../lib/Plugins/SlideRefreshPlugin';
import BusEvent from '../../lib/Enums/BusEvent';
import { BusListenerFunction } from '../../lib/Interfaces/BusInterface';
import Slide from '../../lib/Slide';

describe('SlideRefreshPlugin', () => {
    let plugin: SlideRefreshPlugin;
    let projectorElement: HTMLElement;
    let mockBundle: PluginMockBundle;
    // The slides as present in the DOM, which the Projector takes into account upon setSlides().
    const currentSlides: Slide[] = [];
    // The slides the Projector has taken into account.
    let projectorSlides: Slide[] = [];
    let currentSlideIndex = 0;
    let eventToListener: Record<string, jest.MockedFunction<BusListenerFunction>> = {};

    function setupSlides(
        count: number,
        isActive: boolean,
        isCurrent: number,
        mode: 'replace' | 'prepend' | 'append' = 'replace',
        element: HTMLElement = document.createElement('div'),
    ) {
        const slides: Slide[] = [];

        for (let index = 0; index < count; index += 1) {
            slides.push({
                getIsActive: () => isActive,
                getIsCurrent: () => index === isCurrent,
                getElement: () => element,
            } as unknown as Slide);
        }

        if (mode === 'replace') {
            currentSlides.splice(0);
            currentSlides.push(...slides);
        } else if (mode === 'prepend') {
            currentSlides.unshift(...slides);
        } else if (mode === 'append') {
            currentSlides.push(...slides);
        }

        currentSlideIndex = slides.findIndex((slide) => slide.getIsCurrent());
    }

    /**
     * Creates a 'childList' mutation record for the projector element, with arbitrary added or removed nodes (e.g. text
     * nodes).
     */
    function createChildListRecord(addedNodes: Node[], removedNodes: Node[]): MutationRecord {
        const toNodeList = (nodes: Node[]) => {
            const fragment = document.createDocumentFragment();
            nodes.forEach((node) => fragment.appendChild(node));
            return fragment.childNodes;
        };

        return {
            ...createMutationRecord('childList', projectorElement),
            addedNodes: toNodeList(addedNodes),
            removedNodes: toNodeList(removedNodes),
        };
    }

    /**
     * Initializes the plugin for a Projector that has taken into account the slides currently present in the DOM, as it
     * does upon its construction. Any calls caused by the initialization (e.g. due to the initial ResizeObserver
     * callback) are cleared.
     */
    function initPlugin(): void {
        projectorSlides = [...currentSlides];
        plugin.init();
        jest.clearAllMocks();
    }

    function fireSlideAttributeMutation(slideElement: HTMLElement): void {
        slideElement.setAttribute('class', 'new-class');

        fireMutationObserverCallbacks(slideElement, [
            createMutationRecord('attributes', slideElement, 'class', null, null, 'old-class'),
        ]);
    }

    beforeAll(() => {
        mockBundle = createPluginMockBundle();

        (mockBundle.projector.getProjectorElement as jest.MockedFunction<() => HTMLElement>).mockImplementation(
            () => projectorElement,
        );

        (mockBundle.projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockImplementation(
            () => currentSlideIndex,
        );

        (mockBundle.projector.getSlides as jest.MockedFunction<(activeOnly?: boolean) => Slide[]>).mockImplementation(
            (activeOnly = true) =>
                activeOnly ? projectorSlides.filter((slide) => slide.getIsActive()) : projectorSlides,
        );

        (mockBundle.projector.setSlides as jest.MockedFunction<() => void>).mockImplementation(() => {
            projectorSlides = [...currentSlides];
        });

        const { bus } = mockBundle;

        (bus.subscribe as jest.MockedFunction<(event: BusEvent, fn: BusListenerFunction) => void>).mockImplementation(
            (event: BusEvent, fn: BusListenerFunction) => {
                eventToListener[event] = jest.fn((eventType) => fn(eventType));
            },
        );

        (bus.notify as jest.MockedFunction<(event: BusEvent) => void>).mockImplementation((event: BusEvent) => {
            const fn = eventToListener[event];
            if (typeof fn !== 'undefined') {
                fn(event);
            }
        });
    });

    beforeEach(() => {
        projectorElement = document.createElement('div');
        projectorElement.setAttribute('id', 'test');

        plugin = new SlideRefreshPlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
        currentSlideIndex = 0;
        currentSlides.splice(0);
        projectorSlides = [];
        eventToListener = {};
        resetResizeObserverCallbacks();
        resetMutationObserverCallbacks();
    });

    describe('changes during slide switching', () => {
        it('should defer a refresh requested while slide switching is in progress until switching finishes', () => {
            // Setup
            setupSlides(1, true, 0);
            initPlugin();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            // E.g. a media query shows another slide.
            setupSlides(1, true, -1, 'append');
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Verify
            expect(mockBundle.projector.setSlides).not.toHaveBeenCalled();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledWith(0);
        });

        it('should carry out multiple refreshes deferred during the same switching only once', () => {
            // Setup
            const slideElement = document.createElement('div');
            setupSlides(1, true, 0, 'replace', slideElement);
            initPlugin();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            fireResizeObserverCallbacks(document.documentElement, 500, 500);
            fireSlideAttributeMutation(slideElement);
            mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });

        it('should not refresh when switching finishes if no refresh has been deferred', () => {
            // Setup
            setupSlides(1, true, 0);
            initPlugin();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);

            // Verify
            expect(mockBundle.projector.setSlides).not.toHaveBeenCalled();
        });

        it('should defer the refresh due to a slide attribute modification while switching is in progress', () => {
            // Setup
            const slideElement = document.createElement('div');
            setupSlides(1, true, 0, 'replace', slideElement);
            initPlugin();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            fireSlideAttributeMutation(slideElement);

            // Verify
            expect(mockBundle.projector.setSlides).not.toHaveBeenCalled();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });

        it('should observe a slide added while slide switching is in progress and defer the refresh', () => {
            // Setup
            const slideElement1 = document.createElement('div');
            const slideElement2 = document.createElement('div');
            setupSlides(1, true, 0, 'replace', slideElement1);
            initPlugin();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            setupSlides(1, true, -1, 'append', slideElement2);
            fireMutationObserverCallbacks(projectorElement, [createChildListRecord([slideElement2], [])]);

            // Verify
            expect(mockBundle.projector.setSlides).not.toHaveBeenCalled();
            expect(mockBundle.bus.notify).toHaveBeenCalledWith(BusEvent.SLIDES_UPDATED);

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);

            // Execute
            // The added slide should be observed for attribute modifications.
            fireSlideAttributeMutation(slideElement2);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(2);
        });
    });

    describe('slide observation bookkeeping', () => {
        it('should not throw on the removal of an element that has never been observed', () => {
            // Setup
            setupSlides(1, true, 0);
            initPlugin();

            // Execute & Verify
            expect(() =>
                fireMutationObserverCallbacks(projectorElement, [
                    createChildListRecord([], [document.createElement('div')]),
                ]),
            ).not.toThrow();
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });

        it('should not throw on the addition or removal of text nodes', () => {
            // Setup
            setupSlides(1, true, 0);
            initPlugin();

            // Execute & Verify
            expect(() =>
                fireMutationObserverCallbacks(projectorElement, [
                    createChildListRecord([document.createTextNode(' ')], [document.createTextNode(' ')]),
                ]),
            ).not.toThrow();
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });

        it('should stop observing a removed slide', () => {
            // Setup
            const slideElement1 = document.createElement('div');
            const slideElement2 = document.createElement('div');
            setupSlides(1, true, 0, 'replace', slideElement1);
            setupSlides(1, true, -1, 'append', slideElement2);
            initPlugin();

            currentSlides.splice(1);
            fireMutationObserverCallbacks(projectorElement, [createChildListRecord([], [slideElement2])]);
            jest.clearAllMocks();

            // Execute
            fireSlideAttributeMutation(slideElement2);

            // Verify
            expect(mockBundle.projector.setSlides).not.toHaveBeenCalled();
        });

        it('should observe a slide only once, even if reported as added more than once', () => {
            // Setup
            const slideElement1 = document.createElement('div');
            const slideElement2 = document.createElement('div');
            setupSlides(1, true, 0, 'replace', slideElement1);
            initPlugin();

            setupSlides(1, true, -1, 'append', slideElement2);
            fireMutationObserverCallbacks(projectorElement, [createChildListRecord([slideElement2], [])]);
            fireMutationObserverCallbacks(projectorElement, [createChildListRecord([slideElement2], [])]);
            jest.clearAllMocks();

            // Execute
            fireSlideAttributeMutation(slideElement2);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });
    });

    describe('viewport resize', () => {
        it('calls the projector to refresh the slides on viewport resize', () => {
            // Setup
            // No slides available

            // Execute
            initPlugin();

            // Simulate a resize event.
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });

        it('should switch slide on resize if slides have changed', () => {
            // Create a single, active, current slide.
            setupSlides(1, true, 0);

            // Execute
            // On initialization, it will take into account a single present.
            initPlugin();

            // Simulate a resize event, which doesn't change the active slides.
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Create another active, non-current slide and place it before the previous slide.
            setupSlides(1, true, -1, 'prepend');

            // Simulate another resize event.
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Verify
            // Only the resize event that has changed the active slides should lead to switching.
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledWith(1);
        });

        it('should apply the changes of the new slide dimensions before it switches slide', () => {
            // Setup
            setupSlides(1, true, 0);
            initPlugin();
            setupSlides(1, true, -1, 'prepend');

            const flushSync = jest.spyOn(mockBundle.scheduler, 'flushSync');

            try {
                // Execute
                fireResizeObserverCallbacks(document.documentElement, 500, 500);

                // Verify
                const getCallOrder = (mock: jest.Mock) => mock.mock.invocationCallOrder[0];

                expect(flushSync).toHaveBeenCalledTimes(1);
                expect(getCallOrder(mockBundle.projector.setDimensions as jest.Mock)).toBeLessThan(
                    getCallOrder(flushSync as unknown as jest.Mock),
                );
                expect(getCallOrder(flushSync as unknown as jest.Mock)).toBeLessThan(
                    getCallOrder(mockBundle.projector.switch as jest.Mock),
                );
            } finally {
                flushSync.mockRestore();
            }
        });

        it('should not switch slide on resize if the active slides have not changed', () => {
            // Setup
            setupSlides(2, true, 0);
            initPlugin();

            // Execute
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.setDimensions).not.toHaveBeenCalled();
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });

        it('should handle the initial callback if the active slides have changed since they were determined', () => {
            // Setup
            setupSlides(1, true, 0);
            // The Projector has determined that there are no active slides (e.g. before a stylesheet has been applied).
            projectorSlides = [];

            // Execute
            // The ResizeObserver invokes its initial callback upon initialization.
            plugin.init();

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.setDimensions).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledWith(0);
        });

        it('should not switch slide upon the initial callback if the active slides have not changed', () => {
            // Setup
            setupSlides(1, true, 0);
            projectorSlides = [...currentSlides];

            // Execute
            // The ResizeObserver invokes its initial callback upon initialization.
            plugin.init();

            // Verify
            // Switching would override any pending switch, e.g. to the initial slide.
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });

        it('should switch to the first available slide if no slide is the current one', () => {
            // Setup
            // Initially, there are no slides.
            initPlugin();

            // A single, active, non-current slide appears (e.g. shown by a media query).
            setupSlides(1, true, -1);

            // Execute
            // Simulate a resize event.
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Verify
            expect(mockBundle.projector.switch).toHaveBeenCalledWith(0);
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
        });
    });

    describe('slide addition and removal', () => {
        it('should refresh and switch slide if a slide has been added', () => {
            // Setup
            const slideElement1 = document.createElement('div');
            const slideElement2 = document.createElement('div');

            // Create an active, current slide.
            setupSlides(1, true, 0, 'replace', slideElement1);

            // Execute
            // On initialization, it will take into account a single present.
            initPlugin();

            // Simulate the creation of another active, non-current slide.
            setupSlides(1, true, -1, 'append', slideElement2);

            // By the time the mutation is fired, the last slide will have been added.
            // The addition should be detected by the plugin and projector.setSlides and projector.switch be called.
            fireMutationObserverCallbacks(projectorElement, [
                createMutationRecord('childList', projectorElement, null, slideElement2, null),
            ]);

            // Verify
            expect(mockBundle.projector.switch).toHaveBeenCalledWith(0);
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });

        it('should refresh and switch slide if a slide has been removed', () => {
            // Setup
            const slideElement1 = document.createElement('div');
            const slideElement2 = document.createElement('div');

            // Create 2 slides, both of them active, the first of them current
            setupSlides(1, true, 0, 'replace', slideElement1);
            setupSlides(1, true, -1, 'append', slideElement2);

            // Execute
            // On initialization, it will take 2 slides into account.
            initPlugin();

            // Remove the slide created last.
            currentSlides.splice(1);

            // By the time the mutation is fired, the last slide will have been removed.
            // The removal should be detected by the plugin and projector.setSlides and projector.switch be called.
            fireMutationObserverCallbacks(projectorElement, [
                createMutationRecord('childList', projectorElement, null, null, slideElement2),
            ]);

            // Verify
            expect(mockBundle.projector.switch).toHaveBeenCalledWith(0);
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });
    });

    describe('slide attribute modification', () => {
        it.each([
            // attribute, oldValue, newValue
            ['class', 'class1', 'class2'],
            ['class', null, 'class1'],
            ['class', 'class1', null],
            ['style', 'display: none', 'display: block'],
            ['style', null, 'display: block'],
            ['style', 'display: none', null],
            ['hidden', '', null],
            ['hidden', null, ''],
        ])(
            "should refresh and switch slide if the '%s' attribute of a slide has changed from '%s' to '%s'",
            (attribute: string, oldValue: string | null, newValue: string | null) => {
                // Setup
                const slideElement = document.createElement('div');

                // Create an active, current slide, followed by an inactive slide.
                setupSlides(1, true, 0, 'replace');
                setupSlides(1, false, -1, 'append', slideElement);

                // Execute
                // On initialization, it will take 1 active slide into account.
                initPlugin();

                // Simulate change of attributes of a slide element, which makes the inactive slide active.
                if (newValue !== null) {
                    slideElement.setAttribute(attribute, newValue);
                } else {
                    slideElement.removeAttribute(attribute);
                }

                currentSlides.splice(1);
                setupSlides(1, true, -1, 'append', slideElement);

                // By the time the mutation is fired, attributes on the elements will have changed.
                // The change should be detected by the plugin and projector.setSlides and projector.switch be called.
                fireMutationObserverCallbacks(slideElement, [
                    createMutationRecord('attributes', slideElement, attribute, null, null, oldValue),
                ]);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledWith(0);
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
                expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
            },
        );

        it('should observe the attributes of a slide that can show or hide it', () => {
            // Setup
            const slideElement = document.createElement('div');
            const observe = jest.spyOn(window.MutationObserver.prototype, 'observe');
            setupSlides(1, true, 0, 'replace', slideElement);

            // Execute
            projectorSlides = [...currentSlides];
            plugin.init();

            // Verify
            expect(observe).toHaveBeenCalledWith(slideElement, {
                attributes: true,
                attributeOldValue: true,
                attributeFilter: ['class', 'hidden', 'style'],
            });

            observe.mockRestore();
        });

        it('should not switch slide if a slide attribute modification has not changed the active slides', () => {
            // Setup
            const slideElement = document.createElement('div');
            setupSlides(1, true, 0, 'replace', slideElement);
            initPlugin();

            // Execute
            fireSlideAttributeMutation(slideElement);

            // Verify
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.setDimensions).not.toHaveBeenCalled();
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });
    });

    describe('destruction', () => {
        it('should not refresh due to any further change once destroyed', () => {
            // Setup
            const slideElement = document.createElement('div');
            setupSlides(1, true, 0, 'replace', slideElement);
            initPlugin();

            // Execute
            plugin.destroy();
            fireSlideAttributeMutation(slideElement);
            fireResizeObserverCallbacks(document.documentElement, 500, 500);
            fireMutationObserverCallbacks(projectorElement, [createChildListRecord([slideElement], [])]);

            // Verify
            expect(mockBundle.projector.setSlides).not.toHaveBeenCalled();
        });
    });
});
