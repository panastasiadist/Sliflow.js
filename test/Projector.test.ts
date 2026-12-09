import { describe, expect, it, beforeEach, jest, beforeAll, afterEach } from '@jest/globals';
import RuntimeInterface from '../lib/Interfaces/RuntimeInterface';
import ProjectionStrategyInterface from '../lib/Interfaces/ProjectionStrategyInterface';
import Slide from '../lib/Slide';
import Projector from '../lib/Projector';
import Scheduler from '../lib/Scheduler';
import countStyleWrites from './__mocks__/countStyleWrites';
import useManualAnimationFrames from './__mocks__/manualAnimationFrames';
import Bus from './__mocks__/Bus';
import Runtime from './__mocks__/Runtime';
import setupRuntimeMock from './__mocks__/setupRuntimeMock';
import HtmlClass from '../lib/Enums/HtmlClass';
import BusEvent from '../lib/Enums/BusEvent';

describe('Projector', () => {
    let mockRuntime: RuntimeInterface;
    let mockProjectionStrategy: ProjectionStrategyInterface;
    let projector: Projector;
    let bus: Bus;
    let scheduler: Scheduler;
    let sliderElement: HTMLElement;

    // Dimensions of the projector element's content box, set by its inline style.
    const PROJECTOR_WIDTH = 600;
    const PROJECTOR_HEIGHT = 300;

    function testDimensions(isHorizontal: boolean) {
        const expectedLength = isHorizontal ? PROJECTOR_WIDTH : PROJECTOR_HEIGHT;

        expect(projector.getSlideLength()).toBe(expectedLength);
        expect(projector.getOffsetInterval()).toBe(expectedLength * (projector.getSlides().length - 1));

        // All slides, active and inactive, should be sized according to the orientation.
        expect(Slide.prototype.setLength).toHaveBeenCalledTimes(projector.getSlides(false).length);

        (Slide.prototype.setLength as jest.Mock).mock.calls.forEach((args) => {
            expect(args).toEqual([expectedLength, isHorizontal]);
        });
    }

    function setupRuntimeOperation(isRTL: boolean, isHorizontal: boolean): void {
        setupRuntimeMock(
            mockRuntime,
            undefined,
            () => isRTL,
            () => isHorizontal,
        );
    }

    beforeAll(() => {
        jest.spyOn(Slide.prototype, 'setLength').mockImplementation(() => {});
        jest.spyOn(Slide.prototype, 'setCurrentPosition').mockImplementation(() => {});

        mockProjectionStrategy = {
            project: jest.fn((offset: number) => {
                projector.setOffset(offset);
            }),
            resolveSlideIndex: jest.fn((activeSlideIndex: number) => activeSlideIndex),
            switch: jest.fn((targetIndex: number) => {
                projector.setCurrentSlide(targetIndex);
            }),
        };
    });

    beforeEach(() => {
        sliderElement = document.createElement('div');
        // Attach the element, as styles are only computed (and kept up to date) for elements within the document.
        document.body.appendChild(sliderElement);
        sliderElement.innerHTML = `
            <div class="${HtmlClass.PROJECTOR}" style="width: ${PROJECTOR_WIDTH}px; height: ${PROJECTOR_HEIGHT}px">
                <div class="${HtmlClass.STAGE}">
                    <div class="${HtmlClass.SLIDE}"></div>
                    <div class="${HtmlClass.SLIDE}"></div>
                    <div class="${HtmlClass.SLIDE}"></div>
                    <div class="${HtmlClass.SLIDE}" style="display: none"></div>
                 </div>
            </div>
        `;

        mockRuntime = new Runtime(sliderElement, false, true);
        bus = new Bus();
        scheduler = new Scheduler();
        projector = new Projector(mockRuntime, bus, scheduler);

        projector.setProjectionStrategy(mockProjectionStrategy);
    });

    afterEach(() => {
        jest.clearAllMocks();
        document.body.innerHTML = '';
    });

    describe('lifecycle operations', () => {
        it.each([[`.${HtmlClass.PROJECTOR}`]])(
            "should throw an exception during initialization if the '%s' element is non existent",
            (className: string) => {
                // Setup
                sliderElement.querySelector(className)?.remove();

                // Execute & Verify
                expect(() => new Projector(mockRuntime, new Bus(), new Scheduler())).toThrow();
            },
        );

        it(`should fallback to the "${HtmlClass.PROJECTOR}" element as the stage`, () => {
            // Setup
            sliderElement.querySelector(`.${HtmlClass.STAGE}`)?.remove();

            const projector2 = new Projector(mockRuntime, new Bus(), new Scheduler());

            // Execute & Verify
            expect(projector2.getStageElement()).toBe(projector2.getProjectorElement());
        });

        it.each([
            ['Horizontal', true, false],
            ['Horizontal, RTL', true, true],
            ['Vertical', false, false],
            ['Vertical, RTL', false, true],
        ])('should initialize properly - %s', (_description: string, isHorizontal: boolean, isRTL: boolean) => {
            // Setup
            setupRuntimeOperation(isRTL, isHorizontal);
            jest.clearAllMocks();

            // Execute
            projector = new Projector(mockRuntime, new Bus(), new Scheduler());

            // Verify
            testDimensions(isHorizontal);
            expect(projector.getSlides().length).toBe(3);
        });

        it.each([
            ['Horizontal', true, false],
            ['Horizontal, RTL', true, true],
            ['Vertical', false, false],
            ['Vertical, RTL', false, true],
        ])('should calculate dimensions - %s', (_mode: string, isHorizontal: boolean, isRTL: boolean) => {
            // Setup
            setupRuntimeOperation(isRTL, isHorizontal);
            jest.clearAllMocks();

            // Execute
            projector.setDimensions();

            // Verify
            testDimensions(isHorizontal);
        });

        it.each([
            ['Horizontal', true],
            ['Vertical', false],
        ])(
            "should derive the slide length from the projector element's content box, not the slider element - %s",
            (_mode: string, isHorizontal: boolean) => {
                // Setup
                setupRuntimeOperation(false, isHorizontal);
                sliderElement.setAttribute('style', 'width: 900px; height: 500px; padding: 10px; border: 5px solid');
                projector
                    .getProjectorElement()
                    .setAttribute(
                        'style',
                        `width: ${PROJECTOR_WIDTH}px; height: ${PROJECTOR_HEIGHT}px; padding: 20px; border: 2px solid`,
                    );

                // Execute
                projector.setDimensions();

                // Verify
                expect(projector.getSlideLength()).toBe(isHorizontal ? PROJECTOR_WIDTH : PROJECTOR_HEIGHT);
            },
        );

        it('should set a slide length of 0 when the projector element is not rendered', () => {
            // Setup
            projector.getProjectorElement().setAttribute('style', 'display: none');

            // Execute
            projector.setDimensions();

            // Verify
            expect(projector.getSlideLength()).toBe(0);
            expect(projector.getOffsetInterval()).toBe(0);
        });

        it(`should find a projector element with the class "${HtmlClass.PROJECTOR}"`, () => {
            // Execute & Verify
            expect(projector.getProjectorElement()).toBeInstanceOf(HTMLElement);
            expect(projector.getProjectorElement().classList).toContain(HtmlClass.PROJECTOR);
        });

        it(`should find a stage element with the class "${HtmlClass.STAGE}"`, () => {
            // Execute & Verify
            expect(projector.getStageElement()).toBeInstanceOf(HTMLElement);
            expect(projector.getStageElement().classList).toContain(HtmlClass.STAGE);
        });
    });

    describe('active slide management', () => {
        it('should refresh the slides', () => {
            Array.from(sliderElement.querySelectorAll(`.${HtmlClass.SLIDE}`))
                .slice(1)
                .forEach((element) => {
                    element.remove();
                });

            projector.setSlides();
            expect(projector.getSlides(false).length).toBe(1);
        });

        it('inactive (hidden) slides should be omitted', () => {
            expect(projector.getSlides().length).toBe(3);
            expect(projector.getSlides(true).length).toBe(3);
        });

        it('inactive (hidden) slides should be returned when instructed so', () => {
            expect(projector.getSlides(false).length).toBe(4);
        });

        it('should set the current slide index', () => {
            // For every slide index
            [...Array(projector.getSlides().length).keys()].forEach((index) => {
                // Execute
                projector.setCurrentSlide(index);

                // Verify
                expect(projector.getCurrentSlideIndex()).toBe(index);
            });
        });

        it.each([
            [3, 0],
            [5, 2],
            [-1, 2],
        ])(
            'should keep the out-of-bound slide index %s as is, setting the active slide %s as the current one',
            (slideIndex: number, expectedActiveSlideIndex: number) => {
                // Setup
                const slides = projector.getSlides();

                // Execute
                projector.setCurrentSlide(slideIndex);

                // Verify
                expect(projector.getCurrentSlideIndex()).toBe(slideIndex);

                slides.forEach((slide, index) => {
                    expect(slide.setCurrentPosition).toHaveBeenCalledWith(index - expectedActiveSlideIndex);
                });
            },
        );

        it('should set the current slide index before notifying that the current slide has been set', () => {
            // Setup
            let slideIndexWhenNotified: number | null = null;

            (bus.notify as jest.Mock).mockImplementationOnce(() => {
                slideIndexWhenNotified = projector.getCurrentSlideIndex();
            });

            // Execute
            projector.setCurrentSlide(2);

            // Verify
            expect(bus.notify).toHaveBeenCalledWith(BusEvent.CURRENT_SLIDE_SET);
            expect(slideIndexWhenNotified).toBe(2);
        });

        it('should set current slide and the relative positions of the other slides', () => {
            const slides = projector.getSlides();

            // For every slide index
            [...Array(slides.length).keys()].forEach((targetIndex) => {
                // Execute
                projector.setCurrentSlide(targetIndex);

                // Verify
                expect(projector.getSlides()[targetIndex].setCurrentPosition).toHaveBeenCalledWith(0);

                [...Array(targetIndex).keys()].forEach((index) => {
                    expect(slides[index].setCurrentPosition).toHaveBeenCalledWith(index - targetIndex);
                });
            });
        });
    });

    describe('slide switching', () => {
        it('should not switch if the targetSlide is invalid', () => {
            // Execute
            projector.switch('+');

            // Verify
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();
        });

        it('should subsequently switch to every slide', () => {
            [...Array(projector.getSlides().length).keys()].forEach((index) => {
                // Execute
                projector.switch(index);

                // Verify
                expect(mockProjectionStrategy.switch).toHaveBeenCalledWith(index);
            });
        });

        it.each([
            ['next slide', 0, '+1', 1],
            ['the slide after the next one', 0, '+2', 2],
            ['previous slide', 1, '-1', 0],
            ['the slide before the previous one', 2, '-2', 0],
        ])(
            `should switch to %s`,
            (_description: string, initialSlide: number, relativeTargetSlide: string, expectedSlide: number) => {
                // Execute
                projector.switch(initialSlide);
                projector.switch(relativeTargetSlide);

                // Verify
                expect(mockProjectionStrategy.switch).toHaveBeenNthCalledWith(1, initialSlide);
                expect(mockProjectionStrategy.switch).toHaveBeenNthCalledWith(2, expectedSlide);
                expect(mockProjectionStrategy.switch).toHaveBeenCalledTimes(2);
            },
        );

        it.each([[0], [2]])(
            'should switch to the slide index determined by the switching strategy for the absolute target %s',
            (absoluteTargetSlide: number) => {
                // Setup
                // Emulate a strategy whose slide indices are offset by 10 from the active slide indices.
                (mockProjectionStrategy.resolveSlideIndex as jest.Mock).mockImplementationOnce(
                    (activeSlideIndex) => (activeSlideIndex as number) + 10,
                );

                // Execute
                projector.switch(absoluteTargetSlide.toString());

                // Verify
                expect(mockProjectionStrategy.resolveSlideIndex).toHaveBeenCalledWith(absoluteTargetSlide);
                expect(mockProjectionStrategy.switch).toHaveBeenCalledTimes(1);
                expect(mockProjectionStrategy.switch).toHaveBeenCalledWith(absoluteTargetSlide + 10);
            },
        );

        it.each([['+1'], ['-1'], ['+0']])(
            'should not involve the switching strategy in determining the slide index for the relative target %s',
            (relativeTargetSlide: string) => {
                // Execute
                projector.switch(relativeTargetSlide);

                // Verify
                expect(mockProjectionStrategy.resolveSlideIndex).not.toHaveBeenCalled();
                expect(mockProjectionStrategy.switch).toHaveBeenCalledTimes(1);
            },
        );
    });

    describe('instant slide switching', () => {
        it.each([
            [2, 2],
            ['1', 1],
            ['+1', 1],
        ])('should switch to the target %s right away', (targetSlide: number | string, expectedSlideIndex: number) => {
            // Execute
            projector.switchInstantly(targetSlide);

            // Verify
            expect(mockProjectionStrategy.switch).toHaveBeenCalledTimes(1);
            expect(mockProjectionStrategy.switch).toHaveBeenCalledWith(expectedSlideIndex);
            expect(projector.getCurrentSlideIndex()).toBe(expectedSlideIndex);
        });

        it('should not switch if the targetSlide is invalid', () => {
            // Execute
            projector.switchInstantly('+');

            // Verify
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();
        });

        it('should disable any transition of the projector element only while switching', () => {
            // Setup
            const { style } = projector.getProjectorElement();
            let transitionWhileSwitching = '';
            style.setProperty('transition', 'transform 1s linear');

            (mockProjectionStrategy.switch as jest.Mock).mockImplementationOnce(() => {
                transitionWhileSwitching = style.getPropertyValue('transition');
            });

            // Execute
            projector.switchInstantly(1);

            // Verify
            expect(transitionWhileSwitching).toBe('none');
            expect(style.getPropertyValue('transition')).toBe('transform 1s linear');
        });

        it('should not be reported as a transition', () => {
            // Setup
            const notify = jest.spyOn(bus, 'notify');

            // Execute
            projector.switchInstantly(1);

            // Verify
            expect(notify).not.toHaveBeenCalledWith(BusEvent.TRANSITIONING_STARTED);
            expect(notify).not.toHaveBeenCalledWith(BusEvent.TRANSITIONING_FINISHED);
        });
    });

    describe('transition tracking', () => {
        function getTransitionNotifications(): unknown[] {
            return (bus.notify as jest.Mock).mock.calls
                .map((args) => args[0])
                .filter((event) =>
                    [BusEvent.TRANSITIONING_STARTED, BusEvent.TRANSITIONING_FINISHED].includes(event as BusEvent),
                );
        }

        it('should notify the start and the finish of a switch', () => {
            // Execute
            projector.switch(1);

            // Verify
            expect(getTransitionNotifications()).toEqual([
                BusEvent.TRANSITIONING_STARTED,
                BusEvent.TRANSITIONING_FINISHED,
            ]);
        });

        it('should notify the start and the finish of a single transition', () => {
            // Execute & Verify
            projector.startTransition();
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);

            projector.finishTransition();
            expect(getTransitionNotifications()).toEqual([
                BusEvent.TRANSITIONING_STARTED,
                BusEvent.TRANSITIONING_FINISHED,
            ]);
        });

        it('should report overlapping transitions as one, finishing once all of them have finished', () => {
            // Execute & Verify
            projector.startTransition();
            projector.startTransition();
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);

            projector.finishTransition();
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);

            projector.finishTransition();
            expect(getTransitionNotifications()).toEqual([
                BusEvent.TRANSITIONING_STARTED,
                BusEvent.TRANSITIONING_FINISHED,
            ]);
        });

        it('should not notify the finish of a transition while a switch overlaps with another transition', () => {
            // Execute & Verify
            projector.startTransition();
            projector.switch(1);
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);

            projector.finishTransition();
            expect(getTransitionNotifications()).toEqual([
                BusEvent.TRANSITIONING_STARTED,
                BusEvent.TRANSITIONING_FINISHED,
            ]);
        });

        it('should ignore finishing a transition that has not been started', () => {
            // Execute & Verify
            projector.finishTransition();
            expect(getTransitionNotifications()).toEqual([]);

            // The ignored call should not affect the transitions that follow.
            projector.startTransition();
            projector.finishTransition();
            expect(getTransitionNotifications()).toEqual([
                BusEvent.TRANSITIONING_STARTED,
                BusEvent.TRANSITIONING_FINISHED,
            ]);
        });
    });

    describe('slide projection', () => {
        it.each([
            ['X', -100, 'Horizontal', true, false],
            ['X', 0, 'Horizontal', true, false],
            ['X', 100, 'Horizontal', true, false],
            ['X', -100, 'Horizontal, RTL', true, true],
            ['X', 0, 'Horizontal, RTL', true, true],
            ['X', 100, 'Horizontal, RTL', true, true],
            ['Y', -100, 'Vertical', false, false],
            ['Y', 0, 'Vertical', false, false],
            ['Y', 100, 'Vertical', false, false],
            ['Y', -100, 'Vertical, RTL', false, true],
            ['Y', 0, 'Vertical, RTL', false, true],
            ['Y', 100, 'Vertical, RTL', false, true],
        ])(
            'should set projector element %s offset to %spx - %s',
            (_orientation: string, offset: number, _mode: string, isHorizontal: boolean, isRTL: boolean) => {
                // Setup
                setupRuntimeOperation(isRTL, isHorizontal);

                // Execute
                projector.setOffset(offset);

                // Verify
                expect(projector.getCurrentOffset()).toBe(offset);
                expect(projector.getProjectorElement().style.transform).toBe(`translate${_orientation}(${offset}px)`);
            },
        );

        it.each([[-100], [0], [100]])(`should call a projection strategy with an offset of %spx`, (offset: number) => {
            // Execute
            projector.project(offset, false);

            // Verify
            expect(mockProjectionStrategy.project).toHaveBeenCalledWith(offset);
            expect(mockProjectionStrategy.project).toHaveBeenCalledTimes(1);
        });

        it.each([
            ['Horizontal', true, false, -1200],
            ['Horizontal, RTL', true, true, 1200],
            ['Vertical', false, false, -600],
        ])(
            'should synchronously re-project the current slide using the current slide length on realign - %s',
            (_mode: string, isHorizontal: boolean, isRTL: boolean, expectedOffset: number) => {
                // Setup
                setupRuntimeOperation(isRTL, isHorizontal);
                projector.setDimensions();
                projector.setCurrentSlide(2);
                jest.clearAllMocks();

                // Execute
                projector.realign();

                // Verify
                expect(mockProjectionStrategy.project).toHaveBeenCalledTimes(1);
                expect(mockProjectionStrategy.project).toHaveBeenCalledWith(expectedOffset);
                expect(projector.getCurrentOffset()).toBe(expectedOffset);
            },
        );

        it('should disable any transition of the projector element while realigning', () => {
            // Setup
            const { style } = projector.getProjectorElement();
            let transitionWhileProjecting: [string, string] | null = null;

            style.setProperty('transition', 'transform 1s linear');

            (mockProjectionStrategy.project as jest.Mock).mockImplementationOnce(() => {
                transitionWhileProjecting = [
                    style.getPropertyValue('transition'),
                    style.getPropertyPriority('transition'),
                ];
            });

            // Execute
            projector.realign();

            // Verify
            expect(transitionWhileProjecting).toEqual(['none', 'important']);
        });

        it('should compute the style of the projector element after projecting, with transitions disabled', () => {
            // Setup
            const element = projector.getProjectorElement();
            const getComputedStyleSpy = jest.spyOn(window, 'getComputedStyle');
            let transitionWhenComputed: string | null = null;

            getComputedStyleSpy.mockImplementationOnce((computedElement) => {
                expect(computedElement).toBe(element);
                expect(mockProjectionStrategy.project).toHaveBeenCalledTimes(1);
                transitionWhenComputed = element.style.getPropertyValue('transition');

                return { getPropertyValue: () => '' } as unknown as CSSStyleDeclaration;
            });

            try {
                // Execute
                projector.realign();

                // Verify
                expect(getComputedStyleSpy).toHaveBeenCalledTimes(1);
                expect(transitionWhenComputed).toBe('none');
            } finally {
                // Reset
                getComputedStyleSpy.mockRestore();
            }
        });

        it.each([
            ['no inline transition', '', ''],
            ['an inline transition', 'transform 1s linear', ''],
            ['an important inline transition', 'transform 1s linear', 'important'],
        ])(
            'should restore the inline transition of the projector element after realigning, given %s',
            (_description: string, transition: string, priority: string) => {
                // Setup
                const { style } = projector.getProjectorElement();

                if (transition) {
                    style.setProperty('transition', transition, priority);
                }

                // Execute
                projector.realign();

                // Verify
                expect(style.getPropertyValue('transition')).toBe(transition);
                expect(style.getPropertyPriority('transition')).toBe(priority);
            },
        );

        it.each([
            [-100, 100, 0],
            [0, 100, 100],
            [100, 100, 200],
            [200, -400, -200],
        ])(
            `should call a projection strategy with an offset shifted from %spx (%spx) to %spx`,
            (initialOffset: number, shiftingOffset: number, expectedOffset: number) => {
                // Execute
                projector.project(initialOffset, false);
                projector.project(shiftingOffset, true);

                // Verify
                expect(mockProjectionStrategy.project).toHaveBeenNthCalledWith(1, initialOffset);
                expect(mockProjectionStrategy.project).toHaveBeenNthCalledWith(2, expectedOffset);
                expect(mockProjectionStrategy.project).toHaveBeenCalledTimes(2);
            },
        );
    });

    it('should get the runtime', () => {
        expect(projector.getRuntime()).toBe(mockRuntime);
    });

    describe('destruction', () => {
        it('should remove the styles it has set on the projector element and the slides', () => {
            // Setup
            const reset = jest.spyOn(Slide.prototype, 'reset');
            projector.setOffset(-600);

            // Execute
            projector.destroy();

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('');
            expect(reset).toHaveBeenCalledTimes(projector.getSlides(false).length);
        });

        it('should not switch slide any longer, including through a switch already requested', () => {
            // Setup
            const frames: FrameRequestCallback[] = [];
            const requestFrame = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
                frames.push(callback);
                return 0;
            });
            projector.switch(1);
            jest.clearAllMocks();

            // Execute
            projector.destroy();

            while (frames.length) {
                frames.shift()?.(0);
            }

            projector.switch(2);
            projector.switchInstantly(2);

            // Verify
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();
            requestFrame.mockRestore();
        });
    });

    describe('scheduled changes', () => {
        let runFrame: () => void;

        beforeEach(() => {
            // The test environment runs animation frames immediately, whereas these tests control them.
            ({ runFrame } = useManualAnimationFrames());
        });

        afterEach(() => {
            // Reset
            jest.restoreAllMocks();
        });

        it('should know the offset right away, but offset the projector element in the next frame', () => {
            // Execute
            projector.setOffset(-100);

            // Verify
            expect(projector.getCurrentOffset()).toBe(-100);
            expect(projector.getProjectorElement().style.transform).toBe('');

            runFrame();
            expect(projector.getProjectorElement().style.transform).toBe('translateX(-100px)');
        });

        it('should offset the projector element once per frame, to the last offset', () => {
            // Setup
            const getWriteCount = countStyleWrites(projector.getProjectorElement(), 'transform');

            // Execute
            projector.setOffset(-100);
            projector.setOffset(-200);
            projector.setOffset(-300);
            runFrame();

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('translateX(-300px)');
            expect(getWriteCount()).toBe(1);
        });

        it('should offset the projector element along the axis of the orientation as of when it was set', () => {
            // Setup
            setupRuntimeOperation(false, false);

            // Execute
            projector.setOffset(-100);
            runFrame();

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('translateY(-100px)');
        });

        it('should project from the offset that was set, even if it has not been applied yet', () => {
            // Setup
            const project = jest.fn();
            projector.setProjectionStrategy({ ...mockProjectionStrategy, project });
            projector.setOffset(-100);

            // Execute
            projector.project(-50, true);

            // Verify
            expect(project).toHaveBeenCalledWith(-150);
        });

        it('should apply the offset before returning when realigning', () => {
            // Setup
            projector.switchInstantly(1);

            // Execute
            projector.realign();

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('translateX(-600px)');
        });

        it('should apply the offset before returning when switching instantly', () => {
            // Setup
            (mockProjectionStrategy.switch as jest.Mock).mockImplementationOnce(() => projector.setOffset(-600));

            // Execute
            projector.switchInstantly(1);

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('translateX(-600px)');
        });

        it('should apply the offset of a switch in the same frame as its move step', () => {
            // Setup
            (mockProjectionStrategy.switch as jest.Mock).mockImplementationOnce(() => projector.setOffset(-600));

            // Execute
            projector.switch(1);
            runFrame(); // Start step: the slides do not move yet

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('');

            runFrame(); // Move step: the slides move in the same frame
            expect(projector.getProjectorElement().style.transform).toBe('translateX(-600px)');
        });

        it('should apply no offset that was set before it was destroyed', () => {
            // Setup
            const getWriteCount = countStyleWrites(projector.getProjectorElement(), 'transform');
            projector.setOffset(-100);

            // Execute
            projector.destroy();
            runFrame();

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('');
            expect(getWriteCount()).toBe(1);
        });
    });

    describe('scheduled switching', () => {
        // A switch takes three subsequent frames. The first one runs its start step (it starts the transition), the
        // second one runs its move step (it moves the slides), and the third one runs its finish step (it finishes the
        // transition).
        let runFrame: () => void;

        function getTransitionNotifications(): unknown[] {
            return (bus.notify as jest.Mock).mock.calls
                .map((args) => args[0])
                .filter((event) =>
                    [BusEvent.TRANSITIONING_STARTED, BusEvent.TRANSITIONING_FINISHED].includes(event as BusEvent),
                );
        }

        beforeEach(() => {
            // The test environment runs animation frames immediately, whereas these tests control them.
            ({ runFrame } = useManualAnimationFrames());
            jest.spyOn(bus, 'notify');
        });

        afterEach(() => {
            // Reset
            jest.restoreAllMocks();
        });

        it('should run no step before the first frame', () => {
            // Execute
            projector.switch(1);

            // Verify
            expect(getTransitionNotifications()).toEqual([]);
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();
        });

        it('should run the start, the move and the finish step in three subsequent frames', () => {
            // Execute & Verify
            projector.switch(1);

            runFrame(); // Start step
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();

            runFrame(); // Move step
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);
            expect(mockProjectionStrategy.switch).toHaveBeenCalledWith(1);

            runFrame(); // Finish step
            expect(getTransitionNotifications()).toEqual([
                BusEvent.TRANSITIONING_STARTED,
                BusEvent.TRANSITIONING_FINISHED,
            ]);
        });

        it('should leave the move step to its own frame when changes are flushed after the start step', () => {
            // Setup
            projector.switch(1);
            runFrame(); // Start step

            // Execute
            // An observer callback of a plugin flushes the pending changes between the start and the move frame.
            scheduler.flushSync();

            // Verify
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();

            runFrame(); // Move step
            expect(mockProjectionStrategy.switch).toHaveBeenCalledTimes(1);
        });

        it('should run the start step in the frame in which the switch is requested during a frame', () => {
            // Setup
            scheduler.scheduleWrite(() => projector.switch(1));

            // Execute
            runFrame(); // Runs the write that requests the switch, followed by the start step of the switch

            // Verify
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();
        });

        it('should apply the offsets of the move step once, in the frame of the move step', () => {
            // Setup
            const getWriteCount = countStyleWrites(projector.getProjectorElement(), 'transform');
            (mockProjectionStrategy.switch as jest.Mock).mockImplementationOnce(() => {
                projector.setOffset(-300);
                projector.setOffset(-600);
            });

            projector.switch(1);
            runFrame(); // Start step

            // Execute
            runFrame(); // Move step

            // Verify
            expect(projector.getProjectorElement().style.transform).toBe('translateX(-600px)');
            expect(getWriteCount()).toBe(1);
        });

        it('should run neither the move nor the finish step when destroyed after the start step', () => {
            // Setup
            projector.switch(1);
            runFrame(); // Start step

            // Execute
            projector.destroy();
            runFrame(); // Move step, which is skipped
            runFrame(); // Finish step, which is skipped

            // Verify
            expect(mockProjectionStrategy.switch).not.toHaveBeenCalled();
            expect(getTransitionNotifications()).toEqual([BusEvent.TRANSITIONING_STARTED]);
        });
    });
});
