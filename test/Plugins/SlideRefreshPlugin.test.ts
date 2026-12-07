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
    let stageElement: HTMLElement;
    let mockBundle: PluginMockBundle;
    const currentSlides: Slide[] = [];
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
     * Creates a 'childList' mutation record for the stage element, with arbitrary added or removed nodes (e.g. text
     * nodes).
     */
    function createChildListRecord(addedNodes: Node[], removedNodes: Node[]): MutationRecord {
        const toNodeList = (nodes: Node[]) => {
            const fragment = document.createDocumentFragment();
            nodes.forEach((node) => fragment.appendChild(node));
            return fragment.childNodes;
        };

        return {
            ...createMutationRecord('childList', stageElement),
            addedNodes: toNodeList(addedNodes),
            removedNodes: toNodeList(removedNodes),
        };
    }

    function fireSlideAttributeMutation(slideElement: HTMLElement): void {
        slideElement.setAttribute('class', 'new-class');

        fireMutationObserverCallbacks(slideElement, [
            createMutationRecord('attributes', slideElement, 'class', null, null, 'old-class'),
        ]);
    }

    beforeAll(() => {
        mockBundle = createPluginMockBundle();

        (mockBundle.projector.getStageElement as jest.MockedFunction<() => HTMLElement>).mockImplementation(
            () => stageElement,
        );

        (mockBundle.projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockImplementation(
            () => currentSlideIndex,
        );

        (mockBundle.projector.getSlides as jest.MockedFunction<() => Slide[]>).mockImplementation(() => currentSlides);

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
        stageElement = document.createElement('div');
        stageElement.setAttribute('id', 'test');

        plugin = new SlideRefreshPlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
        currentSlideIndex = 0;
        currentSlides.splice(0);
        eventToListener = {};
        resetResizeObserverCallbacks();
        resetMutationObserverCallbacks();
    });

    describe('changes during slide switching', () => {
        it('should defer a refresh requested while slide switching is in progress until switching finishes', () => {
            // Setup
            setupSlides(1, true, 0);
            plugin.init();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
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
            plugin.init();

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
            plugin.init();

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
            plugin.init();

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
            plugin.init();

            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            setupSlides(1, true, -1, 'append', slideElement2);
            fireMutationObserverCallbacks(stageElement, [createChildListRecord([slideElement2], [])]);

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
            plugin.init();

            // Execute & Verify
            expect(() =>
                fireMutationObserverCallbacks(stageElement, [
                    createChildListRecord([], [document.createElement('div')]),
                ]),
            ).not.toThrow();
            expect(mockBundle.projector.setSlides).toHaveBeenCalledTimes(1);
        });

        it('should not throw on the addition or removal of text nodes', () => {
            // Setup
            setupSlides(1, true, 0);
            plugin.init();

            // Execute & Verify
            expect(() =>
                fireMutationObserverCallbacks(stageElement, [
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
            plugin.init();

            currentSlides.splice(1);
            fireMutationObserverCallbacks(stageElement, [createChildListRecord([], [slideElement2])]);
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
            plugin.init();

            setupSlides(1, true, -1, 'append', slideElement2);
            fireMutationObserverCallbacks(stageElement, [createChildListRecord([slideElement2], [])]);
            fireMutationObserverCallbacks(stageElement, [createChildListRecord([slideElement2], [])]);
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
            plugin.init();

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
            plugin.init();

            // Simulate a resize event.
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Create another active, non-current slide and place it before the previous slide.
            setupSlides(1, true, -1, 'prepend');

            // Simulate another resize event.
            fireResizeObserverCallbacks(document.documentElement, 500, 500);

            // Verify
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(2);
            expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(1, 0);
            expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(2, 1);
        });

        it('should switch to the first available slide if no slide is the current one', () => {
            // Setup
            // Create a single, active, non-current slide.
            setupSlides(1, true, -1);

            // Execute
            plugin.init();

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
            plugin.init();

            // Simulate the creation of another active, non-current slide.
            setupSlides(1, true, -1, 'append', slideElement2);

            // By the time the mutation is fired, the last slide will have been added.
            // The addition should be detected by the plugin and projector.setSlides and projector.switch be called.
            fireMutationObserverCallbacks(stageElement, [
                createMutationRecord('childList', stageElement, null, slideElement2, null),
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
            plugin.init();

            // Remove the slide created last.
            currentSlides.splice(1);

            // By the time the mutation is fired, the last slide will have been removed.
            // The removal should be detected by the plugin and projector.setSlides and projector.switch be called.
            fireMutationObserverCallbacks(stageElement, [
                createMutationRecord('childList', stageElement, null, null, slideElement2),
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
        ])(
            "should refresh and switch slide if the '%s' attribute of a slide has changed from '%s' to '%s'",
            (attribute: string, oldValue: string | null, newValue: string | null) => {
                // Setup
                const slideElement = document.createElement('div');

                // Create a single active, current slide.
                setupSlides(1, true, 0, 'replace', slideElement);

                // Execute
                // On initialization, it will take 1 slide into account.
                plugin.init();

                // Simulate change of attributes of a slide element.
                if (newValue) {
                    slideElement.setAttribute(attribute, newValue);
                } else {
                    slideElement.removeAttribute(attribute);
                }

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
    });
});
