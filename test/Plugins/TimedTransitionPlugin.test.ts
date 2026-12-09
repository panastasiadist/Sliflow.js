import { describe, expect, it, beforeEach, jest, beforeAll, afterEach } from '@jest/globals';
import TimedTransitionPlugin from '../../lib/Plugins/TimedTransitionPlugin';
import { PluginMockBundle, createPluginMockBundle } from '../__mocks__/createPluginMockBundle';
import setupRuntimeMock from '../__mocks__/setupRuntimeMock';
import BusEvent from '../../lib/Enums/BusEvent';
import { BusListenerFunction } from '../../lib/Interfaces/BusInterface';

describe('TimedTransitionPlugin', () => {
    let plugin: TimedTransitionPlugin;
    let currentSlideIndex = 0;
    let mockSliderElement: HTMLElement;
    let mockBundle: PluginMockBundle;
    let eventToListeners: Partial<Record<BusEvent, BusListenerFunction[]>> = {};
    // Like the Projector, which performs slide switches over subsequent browser repaints.
    const switchDelay = 50;

    function mockConfig<T>(values: Record<string, T>) {
        (
            mockBundle.configuration.getValue as jest.MockedFunction<(key: string, defaultValue: T) => T>
        ).mockImplementation((key, defaultValue) => (key in values ? values[key] : defaultValue));
    }

    function notify(event: BusEvent) {
        eventToListeners[event]?.forEach((listener) => listener(event));
    }

    // Sets the current slide, as the Projector does once it performs a slide switch.
    function setCurrentSlide(slideIndex: number) {
        currentSlideIndex = slideIndex;
        notify(BusEvent.CURRENT_SLIDE_SET);
    }

    beforeAll(() => {
        // Setup
        jest.useFakeTimers();
        jest.spyOn(global, 'setInterval');

        mockSliderElement = document.createElement('div');

        mockBundle = createPluginMockBundle();

        setupRuntimeMock(mockBundle.runtime, () => mockSliderElement);

        (mockBundle.projector.switch as jest.MockedFunction<(slideIndex: number | string) => void>).mockImplementation(
            () => {
                const targetIndex = currentSlideIndex + 1;
                setTimeout(() => setCurrentSlide(targetIndex), switchDelay);
            },
        );
        (
            mockBundle.bus.subscribe as jest.MockedFunction<(event: BusEvent, listener: BusListenerFunction) => void>
        ).mockImplementation((event, listener) => {
            eventToListeners[event] = [...(eventToListeners[event] ?? []), listener];
        });
        (mockBundle.projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockImplementation(
            () => currentSlideIndex,
        );
    });

    beforeEach(() => {
        plugin = new TimedTransitionPlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        );
    });

    afterEach(() => {
        // Reset
        jest.clearAllMocks();
        jest.clearAllTimers();
        currentSlideIndex = 0;
        eventToListeners = {};
    });

    describe('when initialized without a positive, finite timedTransitionInterval configuration value', () => {
        it.each([[0], [-1], [undefined], ['0'], ['5s'], ['abc'], ['Infinity']])(
            'should not switch to the next slide if timedTransitionInterval is %s',
            (timedTransitionInterval: number | string | undefined) => {
                // Setup
                const config = timedTransitionInterval !== undefined ? { timedTransitionInterval } : {};
                mockConfig(config as Record<string, string>);

                // Execute
                plugin.init();
                jest.advanceTimersByTime(100);

                // Verify
                expect(mockBundle.projector.switch).not.toHaveBeenCalled();
            },
        );
    });

    // eslint-disable-next-line max-len
    describe('when initialized with a positive timedTransitionInterval and different timedTransitionHoverStrategy configuration values', () => {
        describe('when hovering', () => {
            // eslint-disable-next-line max-len
            it('should not switch to next slide if timedTransitionHoverStrategy configuration option is set to pause value', () => {
                // Setup
                mockConfig({
                    timedTransitionInterval: 1,
                    timedTransitionHoverStrategy: 'pause',
                });

                jest.spyOn(mockSliderElement, 'matches').mockImplementation((key: string) => key === ':hover');

                // Execute
                plugin.init();
                jest.advanceTimersByTime(1000);

                // Verify
                expect(mockBundle.projector.switch).not.toHaveBeenCalled();
            });

            // eslint-disable-next-line max-len
            it('should switch to next slide if timedTransitionHoverStrategy configuration option is not set to pause value', () => {
                // Setup
                mockConfig({
                    timedTransitionInterval: 1,
                    timedTransitionHoverStrategy: 'invalid.value',
                });

                jest.spyOn(mockSliderElement, 'matches').mockImplementation((key: string) => key === ':hover');

                // Execute
                plugin.init();
                jest.advanceTimersByTime(1000);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledWith('+1');
            });
        });

        describe('when swiping', () => {
            beforeEach(() => {
                // Setup
                mockConfig({ timedTransitionInterval: 1 });
                plugin.init();
            });

            it('should not switch slide until the swipe has finished', () => {
                // Execute
                notify(BusEvent.SWIPING_STARTED);
                jest.advanceTimersByTime(3000);

                // Verify
                expect(mockBundle.projector.switch).not.toHaveBeenCalled();
            });

            it('should let a whole interval pass after the swipe has finished', () => {
                // Setup
                jest.advanceTimersByTime(900);
                notify(BusEvent.SWIPING_STARTED);
                jest.advanceTimersByTime(500);

                // Execute & Verify
                notify(BusEvent.SWIPING_FINISHED);
                jest.advanceTimersByTime(999);
                expect(mockBundle.projector.switch).not.toHaveBeenCalled();

                jest.advanceTimersByTime(1);
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            });

            it('should switch one interval after a swipe that has switched slide', () => {
                // Setup
                jest.advanceTimersByTime(1000 + switchDelay); // A timed switch has already occurred.
                notify(BusEvent.SWIPING_STARTED);
                notify(BusEvent.SWIPING_FINISHED);
                setCurrentSlide(5); // The switch that the swipe has led to.

                // Execute
                jest.advanceTimersByTime(1000);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(2);
            });
        });

        describe('when slide switches are performed after the tick event that requested them', () => {
            it.each([[1], [3], ['2']])(
                'should switch to the next slide every %s seconds',
                (timedTransitionInterval: number | string) => {
                    // Setup
                    mockConfig({ timedTransitionInterval });
                    const interval = Number(timedTransitionInterval) * 1000;

                    // Execute
                    plugin.init();

                    for (let tick = 1; tick <= 4; tick += 1) {
                        jest.advanceTimersByTime(interval - 1);

                        // Verify
                        expect(mockBundle.projector.switch).toHaveBeenCalledTimes(tick - 1);

                        jest.advanceTimersByTime(1);

                        expect(mockBundle.projector.switch).toHaveBeenCalledTimes(tick);
                    }
                },
            );
        });

        describe('when not hovering', () => {
            it('should switch to the next slides after the interval', () => {
                // Setup
                mockConfig({
                    timedTransitionInterval: 1,
                    timedTransitionHoverStrategy: 'pause',
                });

                jest.spyOn(mockSliderElement, 'matches').mockImplementation((key: string) => !(key === ':hover'));

                // Execute
                plugin.init();
                jest.advanceTimersByTime(1000);
                jest.advanceTimersByTime(1000);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(2);
                expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(1, '+1');
                expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(2, '+1');
            });
        });

        describe('when slide switching happens from a third party between two consecutive tick events', () => {
            it('should wait for another tick event to switch to the next slide', () => {
                // Setup
                mockConfig({ timedTransitionInterval: 1 });

                // Execute
                plugin.init();
                jest.advanceTimersByTime(1000); // Should lead to currentSlideIndex = 1
                jest.advanceTimersByTime(1000); // Should lead to currentSlideIndex = 2
                jest.advanceTimersByTime(switchDelay);
                setCurrentSlide(3); // Simulate a slide switch which has been performed by third-party code
                jest.advanceTimersByTime(1000); // Should leave currentSlideIndex = 3, as set by the third-party code
                jest.advanceTimersByTime(1000); // Should lead to currentSlideIndex = 4
                jest.advanceTimersByTime(switchDelay);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(3);
                expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(1, '+1');
                expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(2, '+1');
                expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(3, '+1');
                expect(currentSlideIndex).toBe(4);
            });

            // Looping sliders have unbounded slide indices, so -1 is the index of a slide like any other.
            it('should wait for another tick event after a timed switch to the slide index -1', () => {
                // Setup
                mockConfig({ timedTransitionInterval: 1 });
                currentSlideIndex = -2;

                // Execute
                plugin.init();
                jest.advanceTimersByTime(1000); // Should lead to currentSlideIndex = -1
                jest.advanceTimersByTime(switchDelay);
                setCurrentSlide(-5);
                jest.advanceTimersByTime(1000);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            });
        });
    });

    it('should not switch slide once destroyed, even after a swipe has restarted its timer', () => {
        // Setup
        mockConfig({ timedTransitionInterval: 1 });
        plugin.init();
        notify(BusEvent.SWIPING_STARTED);
        notify(BusEvent.SWIPING_FINISHED);

        // Execute
        plugin.destroy();
        jest.advanceTimersByTime(3000);

        // Verify
        expect(mockBundle.projector.switch).not.toHaveBeenCalled();
    });
});
