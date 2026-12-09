import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { createPluginMockBundle, PluginMockBundle } from '../__mocks__/createPluginMockBundle';
import setupRuntimeMock from '../__mocks__/setupRuntimeMock';
import StateUpdatePlugin from '../../lib/Plugins/StateUpdatePlugin';
import BusEvent from '../../lib/Enums/BusEvent';
import HtmlClass from '../../lib/Enums/HtmlClass';
import { BusListenerFunction } from '../../lib/Interfaces/BusInterface';
import Slide from '../../lib/Slide';
import useManualAnimationFrames, { ManualAnimationFrames } from '../__mocks__/manualAnimationFrames';

describe('StateUpdatePlugin', () => {
    let mockBundle: PluginMockBundle;
    let sliderElement: HTMLElement;
    let slides: Slide[];
    let eventToListener: Partial<Record<BusEvent, BusListenerFunction>>;

    /**
     * Creates a slide, along with an indicator for it, both of which are hidden if the slide is inactive.
     */
    function addSlide(isActive = true, indicatorSlideIndex: string | null = null): Slide {
        const slideElement = document.createElement('div');
        const indicatorElement = document.createElement('button');

        if (!isActive) {
            slideElement.style.display = 'none';
            indicatorElement.style.display = 'none';
        }

        const activeCount = slides.filter((slide) => slide.getIsActive()).length;
        indicatorElement.setAttribute(
            'data-sliflow-slide-indicator',
            indicatorSlideIndex ?? (isActive ? activeCount : 99).toString(),
        );

        sliderElement.appendChild(slideElement);
        sliderElement.appendChild(indicatorElement);

        const slide = new Slide(slideElement, mockBundle.scheduler);
        slide.setIsActive();
        slides.push(slide);

        return slide;
    }

    function getIndicator(slideIndex: number | string): HTMLElement {
        return sliderElement.querySelector(`[data-sliflow-slide-indicator="${slideIndex}"]`) as HTMLElement;
    }

    function getClasses(element: HTMLElement): string[] {
        return Array.from(element.classList).sort();
    }

    /**
     * Makes the active slide with the given index the current one, and notifies that the current slide has been set.
     */
    function setCurrentSlide(currentIndex: number): void {
        slides
            .filter((slide) => slide.getIsActive())
            .forEach((slide, index) => slide.setCurrentPosition(index - currentIndex));

        mockBundle.bus.notify(BusEvent.CURRENT_SLIDE_SET);
    }

    beforeAll(() => {
        mockBundle = createPluginMockBundle();

        setupRuntimeMock(mockBundle.runtime, () => sliderElement);

        (mockBundle.projector.getSlides as jest.MockedFunction<(activeOnly?: boolean) => Slide[]>).mockImplementation(
            (activeOnly = true) => (activeOnly ? slides.filter((slide) => slide.getIsActive()) : slides),
        );

        (
            mockBundle.bus.subscribe as jest.MockedFunction<(event: BusEvent, fn: BusListenerFunction) => void>
        ).mockImplementation((event: BusEvent, fn: BusListenerFunction) => {
            eventToListener[event] = fn;
        });

        (mockBundle.bus.notify as jest.MockedFunction<(event: BusEvent) => void>).mockImplementation(
            (event: BusEvent) => eventToListener[event]?.(event),
        );
    });

    beforeEach(() => {
        sliderElement = document.createElement('div');
        // Attach the element, as styles are only computed (and kept up to date) for elements within the document.
        document.body.appendChild(sliderElement);
        slides = [];
        eventToListener = {};

        new StateUpdatePlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        ).init();
    });

    afterEach(() => {
        jest.clearAllMocks();
        document.body.innerHTML = '';
    });

    it('should add the transitioning class to the slider element while transitioning', () => {
        // Execute & Verify
        mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
        expect(sliderElement.classList.contains(HtmlClass.TRANSITIONING)).toBe(true);

        mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);
        expect(sliderElement.classList.contains(HtmlClass.TRANSITIONING)).toBe(false);
    });

    it('should add the ready class to the slider element when the slider is ready', () => {
        // Execute
        mockBundle.bus.notify(BusEvent.SLIDER_READY);

        // Verify
        expect(sliderElement.classList.contains(HtmlClass.READY)).toBe(true);
    });

    it('should notify the start and end of each state update', () => {
        // Setup
        addSlide();

        // Execute
        mockBundle.bus.notify(BusEvent.SLIDER_READY);
        setCurrentSlide(0);

        // Verify
        expect((mockBundle.bus.notify as jest.Mock).mock.calls.map((call) => call[0])).toEqual([
            BusEvent.SLIDER_READY,
            BusEvent.STATE_UPDATE_STARTED,
            BusEvent.STATE_UPDATE_FINISHED,
            BusEvent.CURRENT_SLIDE_SET,
            BusEvent.STATE_UPDATE_STARTED,
            BusEvent.STATE_UPDATE_FINISHED,
        ]);
    });

    describe('when the current slide is set', () => {
        it('should add the position, first and last classes to the active slides and their active indicators', () => {
            // Setup
            const [firstSlide, secondSlide, hiddenSlide, thirdSlide] = [
                addSlide(),
                addSlide(),
                addSlide(false),
                addSlide(),
            ];

            // Execute
            setCurrentSlide(1);

            // Verify
            expect(getClasses(firstSlide.getElement())).toEqual([`${HtmlClass.CURRENT}-p1`, HtmlClass.FIRST]);
            expect(getClasses(secondSlide.getElement())).toEqual([HtmlClass.CURRENT]);
            expect(getClasses(hiddenSlide.getElement())).toEqual([]);
            expect(getClasses(thirdSlide.getElement())).toEqual([`${HtmlClass.CURRENT}-n1`, HtmlClass.LAST]);

            expect(getClasses(getIndicator(0))).toEqual([`${HtmlClass.CURRENT}-p1`, HtmlClass.FIRST]);
            expect(getClasses(getIndicator(1))).toEqual([HtmlClass.CURRENT]);
            expect(getClasses(getIndicator(99))).toEqual([]);
            expect(getClasses(getIndicator(2))).toEqual([`${HtmlClass.CURRENT}-n1`, HtmlClass.LAST]);
        });

        it('should replace the classes set for the previous current slide', () => {
            // Setup
            const [firstSlide, secondSlide, thirdSlide] = [addSlide(), addSlide(), addSlide()];
            firstSlide.getElement().classList.add('custom');
            setCurrentSlide(0);

            // Execute
            setCurrentSlide(2);

            // Verify
            expect(getClasses(firstSlide.getElement())).toEqual(['custom', `${HtmlClass.CURRENT}-p2`, HtmlClass.FIRST]);
            expect(getClasses(secondSlide.getElement())).toEqual([`${HtmlClass.CURRENT}-p1`]);
            expect(getClasses(thirdSlide.getElement())).toEqual([HtmlClass.CURRENT, HtmlClass.LAST]);
            expect(getClasses(getIndicator(0))).toEqual([`${HtmlClass.CURRENT}-p2`, HtmlClass.FIRST]);
        });

        it('should remove the classes of slides and indicators that have become inactive', () => {
            // Setup
            const [firstSlide, secondSlide] = [addSlide(), addSlide()];
            setCurrentSlide(0);

            // Execute
            secondSlide.getElement().style.display = 'none';
            getIndicator(1).style.display = 'none';
            secondSlide.setIsActive();
            setCurrentSlide(0);

            // Verify
            expect(getClasses(firstSlide.getElement())).toEqual([HtmlClass.CURRENT, HtmlClass.FIRST, HtmlClass.LAST]);
            expect(getClasses(secondSlide.getElement())).toEqual([]);
            expect(getClasses(getIndicator(1))).toEqual([]);
        });

        it('should disregard indicators without a valid slide index', () => {
            // Setup
            addSlide(true, 'invalid');

            // Execute
            setCurrentSlide(0);

            // Verify
            expect(getClasses(getIndicator('invalid'))).toEqual([]);
        });

        it.each([
            [0, [HtmlClass.START]],
            [1, []],
            [2, [HtmlClass.END]],
        ])(
            'should set the start and end classes of the slider element when the current index is %s',
            (index, classes) => {
                // Setup
                addSlide();
                addSlide();
                addSlide();
                setCurrentSlide(index === 0 ? 2 : 0);

                // Execute
                setCurrentSlide(index);

                // Verify
                expect(getClasses(sliderElement)).toEqual(classes);
            },
        );

        it('should add both the start and end classes to the slider element when there is a single slide', () => {
            // Setup
            addSlide();

            // Execute
            setCurrentSlide(0);

            // Verify
            expect(getClasses(sliderElement)).toEqual([HtmlClass.END, HtmlClass.START]);
        });

        it('should not update the classes when neither the current slide nor the active slides have changed', () => {
            // Setup
            const [firstSlide] = [addSlide(), addSlide()];
            setCurrentSlide(0);
            firstSlide.getElement().classList.add(`${HtmlClass.CURRENT}-n5`);

            // Execute
            setCurrentSlide(0);

            // Verify
            expect(firstSlide.getElement().classList.contains(`${HtmlClass.CURRENT}-n5`)).toBe(true);
        });

        it('should update the classes when the slide count has changed', () => {
            // Setup
            const [firstSlide] = [addSlide(), addSlide()];
            setCurrentSlide(0);

            // Execute
            addSlide();
            setCurrentSlide(0);

            // Verify
            expect(getClasses(getIndicator(2))).toEqual([`${HtmlClass.CURRENT}-n2`, HtmlClass.LAST]);
            expect(getClasses(firstSlide.getElement())).toEqual([HtmlClass.CURRENT, HtmlClass.FIRST]);
        });

        it.each([
            [
                'replaced by as many new ones',
                () => {
                    sliderElement.innerHTML = '';
                    slides = [];
                    addSlide();
                    addSlide();
                },
            ],
            ['reordered', () => slides.reverse()],
            [
                'swapped for as many hidden ones',
                () => {
                    addSlide(false);
                    slides[0].getElement().style.display = 'none';
                    slides[0].setIsActive();
                    slides[2].getElement().style.display = '';
                    slides[2].setIsActive();
                },
            ],
        ])('should update the classes when the active slides are %s', (_description: string, change: () => unknown) => {
            // Setup
            addSlide();
            addSlide();
            setCurrentSlide(0);

            // Execute
            change();
            setCurrentSlide(0);

            // Verify
            const [first, last] = slides.filter((slide) => slide.getIsActive());
            expect(getClasses(first.getElement())).toEqual([HtmlClass.CURRENT, HtmlClass.FIRST]);
            expect(getClasses(last.getElement())).toEqual([`${HtmlClass.CURRENT}-n1`, HtmlClass.LAST]);
        });

        it('should not update the classes when there is no current slide', () => {
            // Setup
            const slide = addSlide();

            // Execute
            mockBundle.bus.notify(BusEvent.CURRENT_SLIDE_SET);

            // Verify
            expect(getClasses(slide.getElement())).toEqual([]);
            expect(getClasses(sliderElement)).toEqual([]);
        });
    });

    it('should remove the state classes, but no others, once destroyed', () => {
        // Setup
        const plugin = new StateUpdatePlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        );

        plugin.init();

        const slide = addSlide();
        slide.getElement().classList.add('custom');
        sliderElement.classList.add('custom');

        mockBundle.bus.notify(BusEvent.SLIDER_READY);
        mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);

        setCurrentSlide(0);

        // Execute
        plugin.destroy();

        // Verify
        expect(getClasses(sliderElement)).toEqual(['custom']);
        expect(getClasses(slide.getElement())).toEqual(['custom']);
        expect(getClasses(getIndicator(0))).toEqual([]);
    });

    describe('scheduled changes', () => {
        let runFrame: ManualAnimationFrames['runFrame'];
        let restoreAnimationFrames: ManualAnimationFrames['restore'];

        beforeEach(() => {
            // The test environment runs animation frames immediately, whereas these tests control them.
            ({ runFrame, restore: restoreAnimationFrames } = useManualAnimationFrames());
        });

        afterEach(() => {
            // Reset
            // Run any frame that is still requested, as the scheduler is shared by the tests and would otherwise wait
            // for it forever.
            runFrame();
            restoreAnimationFrames();
        });

        it('should change the position, first, last, start and end classes in the next frame', () => {
            // Setup
            const slide = addSlide();

            // Execute
            setCurrentSlide(0);

            // Verify
            expect(getClasses(slide.getElement())).toEqual([]);
            expect(getClasses(sliderElement)).toEqual([]);

            runFrame();
            expect(getClasses(slide.getElement())).toEqual([HtmlClass.CURRENT, HtmlClass.FIRST, HtmlClass.LAST].sort());
            expect(getClasses(sliderElement)).toEqual([HtmlClass.END, HtmlClass.START].sort());
        });

        it('should read the style of the indicators before it changes any class', () => {
            // Setup
            addSlide();
            addSlide();
            setCurrentSlide(0);
            runFrame();

            const htmlBeforeUpdate = sliderElement.outerHTML;
            const htmlWhenReading: string[] = [];
            const getComputedStyle = window.getComputedStyle.bind(window);

            const getComputedStyleSpy = jest.spyOn(window, 'getComputedStyle').mockImplementation((element) => {
                htmlWhenReading.push(sliderElement.outerHTML);
                return getComputedStyle(element);
            });

            try {
                // Execute
                setCurrentSlide(1);
                runFrame();

                // Verify
                expect(htmlWhenReading.length).toBeGreaterThan(0);
                htmlWhenReading.forEach((html) => expect(html).toBe(htmlBeforeUpdate));
            } finally {
                getComputedStyleSpy.mockRestore();
            }
        });

        it('should read the style of the indicators when the slide is set, not in the next frame', () => {
            // Setup
            addSlide();
            addSlide();

            const getComputedStyleSpy = jest.spyOn(window, 'getComputedStyle');

            try {
                // Execute
                setCurrentSlide(0);

                // Verify
                expect(getComputedStyleSpy).toHaveBeenCalledTimes(2);

                runFrame();
                expect(getComputedStyleSpy).toHaveBeenCalledTimes(2);
            } finally {
                getComputedStyleSpy.mockRestore();
            }
        });

        it('should end up with the classes of the last current slide when it changes more than once per frame', () => {
            // Setup
            const firstSlide = addSlide();
            const secondSlide = addSlide();
            const thirdSlide = addSlide();

            // Execute
            setCurrentSlide(0);
            setCurrentSlide(1);
            setCurrentSlide(2);
            runFrame();

            // Verify
            expect(getClasses(firstSlide.getElement())).toEqual(['sliflow-current-p2', HtmlClass.FIRST]);
            expect(getClasses(secondSlide.getElement())).toEqual(['sliflow-current-p1']);
            expect(getClasses(thirdSlide.getElement())).toEqual([HtmlClass.CURRENT, HtmlClass.LAST].sort());
            expect(getClasses(sliderElement)).toEqual([HtmlClass.END]);
        });

        it('should add the ready class in the next frame', () => {
            // Execute
            mockBundle.bus.notify(BusEvent.SLIDER_READY);

            // Verify
            expect(getClasses(sliderElement)).toEqual([]);

            runFrame();
            expect(getClasses(sliderElement)).toEqual([HtmlClass.READY]);
        });

        it('should add and remove the transitioning class in the frames of the changes', () => {
            // Execute & Verify
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            expect(getClasses(sliderElement)).toEqual([]);

            runFrame();
            expect(getClasses(sliderElement)).toEqual([HtmlClass.TRANSITIONING]);

            mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);
            expect(getClasses(sliderElement)).toEqual([HtmlClass.TRANSITIONING]);

            runFrame();
            expect(getClasses(sliderElement)).toEqual([]);
        });

        it('should end up without the transitioning class when a transition starts and finishes in a frame', () => {
            // Execute
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            mockBundle.bus.notify(BusEvent.TRANSITIONING_FINISHED);
            runFrame();

            // Verify
            expect(getClasses(sliderElement)).toEqual([]);
        });

        it('should not add any class once destroyed, through an update that was still waiting', () => {
            // Setup
            const plugin = new StateUpdatePlugin(
                mockBundle.runtime,
                mockBundle.configuration,
                mockBundle.projector,
                mockBundle.bus,
                mockBundle.scheduler,
            );

            plugin.init();

            const slide = addSlide();

            mockBundle.bus.notify(BusEvent.SLIDER_READY);
            mockBundle.bus.notify(BusEvent.TRANSITIONING_STARTED);
            setCurrentSlide(0);

            // Execute
            plugin.destroy();
            runFrame();

            // Verify
            expect(getClasses(slide.getElement())).toEqual([]);
            expect(getClasses(getIndicator(0))).toEqual([]);
            expect(getClasses(sliderElement)).toEqual([]);
        });
    });
});
