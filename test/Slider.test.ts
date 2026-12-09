import { describe, expect, it, beforeEach, jest, afterEach } from '@jest/globals';

import Slider from '../lib/Slider';
import Runtime from '../lib/Runtime';
import Scheduler from '../lib/Scheduler';
import SchedulerInterface from '../lib/Interfaces/SchedulerInterface';
import useManualAnimationFrames, { ManualAnimationFrames } from './__mocks__/manualAnimationFrames';
import HtmlClass from '../lib/Enums/HtmlClass';
import Projector from '../lib/Projector';
import SimpleProjectionStrategy from '../lib/Strategies/SimpleProjectionStrategy';
import LoopProjectionStrategy from '../lib/Strategies/LoopProjectionStrategy';
import RewindProjectionStrategy from '../lib/Strategies/RewindProjectionStrategy';
import SwipePlugin from '../lib/Plugins/SwipePlugin';
import NavigationPlugin from '../lib/Plugins/NavigationPlugin';
import ResizeRefreshPlugin from '../lib/Plugins/ResizeRefreshPlugin';
import TimedTransitionPlugin from '../lib/Plugins/TimedTransitionPlugin';
import SlideRefreshPlugin from '../lib/Plugins/SlideRefreshPlugin';
import RuntimeInterface from '../lib/Interfaces/RuntimeInterface';

jest.mock('../lib/Strategies/SimpleProjectionStrategy');
jest.mock('../lib/Strategies/LoopProjectionStrategy');
jest.mock('../lib/Strategies/RewindProjectionStrategy');
jest.mock('../lib/Plugins/SwipePlugin');
jest.mock('../lib/Plugins/NavigationPlugin');
jest.mock('../lib/Plugins/ResizeRefreshPlugin');
jest.mock('../lib/Plugins/TimedTransitionPlugin');
jest.mock('../lib/Plugins/SlideRefreshPlugin');

jest.mock('../lib/Runtime', () => ({
    __esModule: true,
    default: jest.fn().mockImplementation(
        (element: unknown, isRTL: unknown, isHorizontal: unknown) =>
            ({
                getIsRTL: jest.fn(() => isRTL),
                getSliderElement: jest.fn(() => element),
                setIsRTL: jest.fn(() => {}),
                getDirectionCoefficient: jest.fn(() => (isRTL ? 1 : -1)),
                getIsHorizontal: jest.fn(() => isHorizontal),
            }) as RuntimeInterface,
    ),
}));

describe('Slider', () => {
    let sliderElement: HTMLElement;

    beforeEach(() => {
        // Setup
        sliderElement = document.createElement('div');

        sliderElement.innerHTML = `
            <div class="${HtmlClass.PROJECTOR}">
                <div class="${HtmlClass.STAGE}">
                    <div class="${HtmlClass.SLIDE}"></div>
                    <div class="${HtmlClass.SLIDE}"></div>
                    <div class="${HtmlClass.SLIDE}"></div>
                </div>
            </div>
        `;

        jest.spyOn(Projector.prototype, 'switchInstantly').mockImplementation(() => {});
        jest.spyOn(Projector.prototype, 'setProjectionStrategy').mockImplementation(() => {});
    });

    afterEach(() => {
        // Reset
        jest.clearAllMocks();
    });

    describe('lifecycle', () => {
        it(`should add the "${HtmlClass.READY}" if the slider element is properly structured`, () => {
            // Execute
            new Slider(sliderElement);

            // Verify
            // expect(emptySlideElement.classList.contains(Class.READY)).not.toBeTruthy();
            expect(sliderElement.classList).toContain(HtmlClass.READY);
        });

        it(`should throw an exception during initialization if the slider element is not properly structured`, () => {
            const emptySlideElement = document.createElement('div');

            // Execute & Verify
            expect(() => new Slider(emptySlideElement)).toThrow();
        });
    });

    describe('services', () => {
        it('should give the plugins one and the same scheduler', () => {
            // Execute
            new Slider(sliderElement);

            // Verify
            const pluginClasses = [
                SwipePlugin,
                NavigationPlugin,
                ResizeRefreshPlugin,
                SlideRefreshPlugin,
                TimedTransitionPlugin,
            ];

            const schedulers = pluginClasses.map((pluginClass) => (pluginClass as jest.Mock).mock.calls[0][4]);

            expect(schedulers[0]).toBeInstanceOf(Scheduler);
            schedulers.forEach((scheduler) => expect(scheduler).toBe(schedulers[0]));
        });

        it('should give each slider its own scheduler', () => {
            // Execute
            new Slider(sliderElement);
            new Slider(sliderElement);

            // Verify
            const { calls } = (SwipePlugin as jest.Mock).mock;

            expect(calls).toHaveLength(2);
            expect(calls[0][4]).not.toBe(calls[1][4]);
        });
    });

    describe('orientation management', () => {
        it.each([
            ['', false],
            ['ltr', false],
            ['rtl', true],
        ])(
            `should initialize correctly and add the "${HtmlClass.READY}" class to the slider element (%s)`,
            (dir: string, isRTL: boolean) => {
                // Setup
                sliderElement.style.direction = dir;

                // Execute
                new Slider(sliderElement);

                // Verify
                expect(Runtime).toHaveBeenCalledTimes(1);
                expect(Runtime).toHaveBeenCalledWith(sliderElement, isRTL, true);
                expect(SwipePlugin.prototype.init).toHaveBeenCalledTimes(1);
                expect(NavigationPlugin.prototype.init).toHaveBeenCalledTimes(1);
                expect(ResizeRefreshPlugin.prototype.init).toHaveBeenCalledTimes(1);
                expect(SlideRefreshPlugin.prototype.init).toHaveBeenCalledTimes(1);
                expect(TimedTransitionPlugin.prototype.init).toHaveBeenCalledTimes(1);
                expect(sliderElement.classList.contains(HtmlClass.READY)).toBeTruthy();
            },
        );
    });

    describe('configuration handling', () => {
        it.each([
            ['no configuration has been provided', {}, SimpleProjectionStrategy],
            ['replayStrategy has been configured to "none"', { replayStrategy: 'none' }, SimpleProjectionStrategy],
            ['replayStrategy has been configured to "loop"', { replayStrategy: 'loop' }, LoopProjectionStrategy],
            ['replayStrategy has been configured to "rewind"', { replayStrategy: 'rewind' }, RewindProjectionStrategy],
        ])(
            'should set the corresponding projection strategy when %s',
            (_description: string, config: Record<string, string>, projectionStrategy: unknown) => {
                // Execute
                new Slider(sliderElement, config);

                // Verify
                const strategyClass = projectionStrategy as jest.Mock;

                [SimpleProjectionStrategy, LoopProjectionStrategy, RewindProjectionStrategy].forEach(
                    (otherStrategy) => {
                        if (otherStrategy !== projectionStrategy) {
                            expect(otherStrategy).not.toHaveBeenCalled();
                        }
                    },
                );

                expect(strategyClass).toHaveBeenCalledTimes(1);
                expect(Projector.prototype.setProjectionStrategy).toHaveBeenCalledTimes(1);
                expect(Projector.prototype.setProjectionStrategy).toHaveBeenCalledWith(strategyClass.mock.instances[0]);
            },
        );

        it.each([['unknown'], ['toString']])(
            'should throw an exception when replayStrategy has been configured to the invalid value "%s"',
            (replayStrategy: string) => {
                // Execute & Verify
                expect(() => new Slider(sliderElement, { replayStrategy })).toThrow('Invalid configuration');
                expect(Projector.prototype.setProjectionStrategy).not.toHaveBeenCalled();
            },
        );

        it.each([
            ['should switch to the first slide when no configuration has been provided', {}, 0],
            [
                'should switch to the second slide when "initialSlideIndex" configuration value is "1"',
                { initialSlideIndex: '1' },
                '1',
            ],
        ])('%s', (_description: string, config: Record<string, string>, expectedInitialSlide: string | number) => {
            // Execute
            new Slider(sliderElement, config);

            // Verify
            expect(Projector.prototype.switchInstantly).toHaveBeenCalledTimes(1);
            expect(Projector.prototype.switchInstantly).toHaveBeenCalledWith(expectedInitialSlide);
        });

        it(`should switch to the initial slide with the plugins listening, before adding "${HtmlClass.READY}"`, () => {
            // Setup
            let wasReady: boolean | null = null;
            let initializedPlugins = 0;

            jest.spyOn(Projector.prototype, 'switchInstantly').mockImplementation(() => {
                wasReady = sliderElement.classList.contains(HtmlClass.READY);
                initializedPlugins = (TimedTransitionPlugin.prototype.init as jest.Mock).mock.calls.length;
            });

            // Execute
            new Slider(sliderElement);

            // Verify
            expect(wasReady).toBe(false);
            expect(initializedPlugins).toBe(1);
        });
    });

    describe('layout attributes', () => {
        const ORIENTATION_MODE = 'data-sliflow-orientation-mode';
        const REPLAY_STRATEGY = 'data-sliflow-replay-strategy';

        function getSliflowAttributes() {
            return Object.fromEntries(
                sliderElement
                    .getAttributeNames()
                    .filter((name) => name.startsWith('data-sliflow-'))
                    .map((name) => [name, sliderElement.getAttribute(name)]),
            );
        }

        it.each([
            ['add no attributes without any configuration', {}, {}, {}],
            [
                'set the orientation mode of the configuration object',
                {},
                { orientationMode: 'vertical' },
                { [ORIENTATION_MODE]: 'vertical' },
            ],
            [
                'set the replay strategy of the configuration object',
                {},
                { replayStrategy: 'loop' },
                { [REPLAY_STRATEGY]: 'loop' },
            ],
            [
                'override the attributes with the values of the configuration object',
                { [ORIENTATION_MODE]: 'vertical', [REPLAY_STRATEGY]: 'loop' },
                { orientationMode: 'horizontal', replayStrategy: 'none' },
                { [ORIENTATION_MODE]: 'horizontal', [REPLAY_STRATEGY]: 'none' },
            ],
            [
                'keep the attributes without a corresponding option',
                { [ORIENTATION_MODE]: 'vertical', [REPLAY_STRATEGY]: 'loop' },
                { orientationMode: undefined, replayStrategy: null },
                { [ORIENTATION_MODE]: 'vertical', [REPLAY_STRATEGY]: 'loop' },
            ],
            ['add no attributes for options that do not affect the layout', {}, { swipe: true }, {}],
        ])(
            'should %s',
            (
                _description: string,
                attributes: Record<string, string>,
                config: Record<string, unknown>,
                expectedAttributes: Record<string, string>,
            ) => {
                // Setup
                Object.entries(attributes).forEach(([name, value]) => sliderElement.setAttribute(name, value));

                // Execute
                new Slider(sliderElement, config);

                // Verify
                expect(getSliflowAttributes()).toEqual(expectedAttributes);
            },
        );

        it('should set the attributes before the slides are first measured', () => {
            // Setup
            let attributesOnMeasurement = {};

            jest.spyOn(Projector.prototype, 'setDimensions').mockImplementationOnce(() => {
                attributesOnMeasurement = getSliflowAttributes();
            });

            // Execute
            new Slider(sliderElement, { orientationMode: 'vertical' });

            // Verify
            expect(attributesOnMeasurement).toEqual({ [ORIENTATION_MODE]: 'vertical' });
        });

        it('should not modify the slider element when the configuration is invalid', () => {
            // Execute & Verify
            expect(() => new Slider(sliderElement, { orientationMode: 'vertical', replayStrategy: 'unknown' })).toThrow(
                'Invalid configuration',
            );
            expect(getSliflowAttributes()).toEqual({});
        });
    });

    describe('scheduled changes', () => {
        const PROJECTOR_WIDTH = 300;
        let getRequestedFrameCount: ManualAnimationFrames['getRequestedFrameCount'];
        let runFrame: ManualAnimationFrames['runFrame'];

        function getSlideWidths() {
            return Array.from(sliderElement.querySelectorAll<HTMLElement>(`.${HtmlClass.SLIDE}`)).map(
                (slide) => slide.style.width,
            );
        }

        beforeEach(() => {
            // Setup
            // Attach the element, as styles are only computed (and kept up to date) for elements within the document.
            document.body.appendChild(sliderElement);
            (sliderElement.querySelector(`.${HtmlClass.PROJECTOR}`) as HTMLElement).style.width =
                `${PROJECTOR_WIDTH}px`;

            // The test environment runs animation frames immediately, whereas these tests control them.
            ({ getRequestedFrameCount, runFrame } = useManualAnimationFrames());
        });

        afterEach(() => {
            // Reset
            jest.restoreAllMocks();
            document.body.innerHTML = '';
        });

        it('should size the slides before the slider is ready, without waiting for an animation frame', () => {
            // Setup
            jest.spyOn(Projector.prototype, 'switchInstantly').mockImplementation(() => {});

            // Execute
            new Slider(sliderElement);

            // Verify
            expect(getSlideWidths()).toEqual(new Array(3).fill(`${PROJECTOR_WIDTH}px`));
            expect(sliderElement.classList).toContain(HtmlClass.READY);
        });

        it('should set the layout attributes before the slides are first measured, without waiting for a frame', () => {
            // Setup
            let attributesOnMeasurement: string | null = null;

            jest.spyOn(Projector.prototype, 'setDimensions').mockImplementationOnce(() => {
                attributesOnMeasurement = sliderElement.getAttribute('data-sliflow-orientation-mode');
            });

            // Execute
            new Slider(sliderElement, { orientationMode: 'vertical' });

            // Verify
            expect(attributesOnMeasurement).toBe('vertical');
        });

        it('should show the slider as ready before the constructor returns, without waiting for a frame', () => {
            // Execute
            new Slider(sliderElement);

            // Verify
            expect(sliderElement.classList).toContain(HtmlClass.READY);
        });

        it('should restore the layout attributes before destroying returns, without waiting for a frame', () => {
            // Setup
            sliderElement.setAttribute('data-sliflow-orientation-mode', 'vertical');
            const slider = new Slider(sliderElement, { orientationMode: 'horizontal', replayStrategy: 'loop' });

            // Execute
            slider.destroy();

            // Verify
            expect(sliderElement.getAttribute('data-sliflow-orientation-mode')).toBe('vertical');
            expect(sliderElement.hasAttribute('data-sliflow-replay-strategy')).toBe(false);
        });

        it('should restore the classes of the plugins before destroying returns, without waiting for a frame', () => {
            // Setup
            const slider = new Slider(sliderElement);

            // Execute
            slider.destroy();

            // Verify
            expect(sliderElement.classList).not.toContain(HtmlClass.READY);
        });

        it('should restore the slides before destroying returns, without waiting for an animation frame', () => {
            // Setup
            const slider = new Slider(sliderElement);

            // Execute
            slider.destroy();

            // Verify
            expect(getSlideWidths()).toEqual(['', '', '']);
        });

        it('should have no animation frame requested once destroyed', () => {
            // Setup
            const slider = new Slider(sliderElement);

            // Execute
            slider.destroy();

            // Verify
            expect(getRequestedFrameCount()).toBe(0);
        });

        it('should run no change that was scheduled for a later frame, once destroyed', () => {
            // Setup
            const slider = new Slider(sliderElement);
            const scheduler = (SwipePlugin as jest.Mock).mock.calls[0][4] as SchedulerInterface;
            const task = jest.fn();

            scheduler.scheduleDeferredWrite(task);

            // Execute
            slider.destroy();
            runFrame();
            runFrame();

            // Verify
            expect(task).not.toHaveBeenCalled();
            expect(getRequestedFrameCount()).toBe(0);
        });
    });

    describe('destruction', () => {
        const plugins = [SwipePlugin, NavigationPlugin, ResizeRefreshPlugin, SlideRefreshPlugin, TimedTransitionPlugin];

        it('should destroy the plugins and the projector once', () => {
            // Setup
            const destroyProjector = jest.spyOn(Projector.prototype, 'destroy');
            const slider = new Slider(sliderElement);

            // Execute
            slider.destroy();
            slider.destroy();

            // Verify
            plugins.forEach((Plugin) => expect(Plugin.prototype.destroy).toHaveBeenCalledTimes(1));
            expect(destroyProjector).toHaveBeenCalledTimes(1);
            expect(sliderElement.classList).not.toContain(HtmlClass.READY);
        });

        it('should restore the layout attributes that the configuration object has replaced or added', () => {
            // Setup
            sliderElement.setAttribute('data-sliflow-orientation-mode', 'vertical');
            const slider = new Slider(sliderElement, { orientationMode: 'horizontal', replayStrategy: 'loop' });

            // Execute
            slider.destroy();

            // Verify
            expect(sliderElement.getAttribute('data-sliflow-orientation-mode')).toBe('vertical');
            expect(sliderElement.hasAttribute('data-sliflow-replay-strategy')).toBe(false);
        });
    });
});
