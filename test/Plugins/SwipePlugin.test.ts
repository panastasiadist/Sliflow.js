import { describe, expect, it, jest, beforeEach, beforeAll, afterEach } from '@jest/globals';
import SwipePlugin from '../../lib/Plugins/SwipePlugin';
import { createPluginMockBundle, PluginMockBundle } from '../__mocks__/createPluginMockBundle';
import setupRuntimeMock from '../__mocks__/setupRuntimeMock';
import HtmlClass from '../../lib/Enums/HtmlClass';
import BusEvent from '../../lib/Enums/BusEvent';
import useManualAnimationFrames, { ManualAnimationFrames } from '../__mocks__/manualAnimationFrames';

describe('SwipePlugin', () => {
    let plugin: SwipePlugin;
    let projectorElement: HTMLElement;
    let sliderElement: HTMLElement;
    let mockBundle: PluginMockBundle;

    enum GestureMode {
        Touch = 'touch',
        MouseUp = 'mouseup',
        MouseLeave = 'mouseleave',
    }

    enum GestureEvent {
        TouchStart = 'touchstart',
        TouchMove = 'touchmove',
        TouchEnd = 'touchend',
        MouseDown = 'mousedown',
        MouseMove = 'mousemove',
        MouseLeave = 'mouseleave',
        MouseUp = 'mouseup',
    }

    function mockConfig<T>(values: Record<string, T>) {
        (
            mockBundle.configuration.getValue as jest.MockedFunction<(key: string, defaultValue: T) => T>
        ).mockImplementation((key, defaultValue) => (key in values ? values[key] : defaultValue));
    }

    function createGesturePositionEventFromEventType(
        eventType: GestureEvent,
        isHorizontal: boolean,
        clientPos: number,
    ): Event {
        const isTouchGesture = [
            GestureEvent.TouchStart.toString(),
            GestureEvent.TouchMove.toString(),
            GestureEvent.TouchEnd.toString(),
        ].includes(eventType.toString());

        const EventClass = isTouchGesture ? TouchEvent : MouseEvent;
        const direction = isHorizontal ? 'clientX' : 'clientY';

        const options = isTouchGesture
            ? { touches: [{ [direction]: clientPos } as unknown as Touch] }
            : { [direction]: clientPos };

        return new EventClass(eventType, options);
    }

    function dispatchGestureEvents(
        mode: GestureMode,
        isHorizontal: boolean,
        sourceClientPos: number,
        targetClientPos: number,
    ) {
        const gestureKindStart = mode === GestureMode.Touch ? GestureEvent.TouchStart : GestureEvent.MouseDown;
        const gestureKindMove = mode === GestureMode.Touch ? GestureEvent.TouchMove : GestureEvent.MouseMove;
        const gestureKindEnd = mode === GestureMode.Touch ? 'touchend' : mode.toString();

        projectorElement.dispatchEvent(
            createGesturePositionEventFromEventType(gestureKindStart, isHorizontal, sourceClientPos),
        );

        projectorElement.dispatchEvent(
            createGesturePositionEventFromEventType(gestureKindMove, isHorizontal, targetClientPos),
        );

        projectorElement.dispatchEvent(new (mode === GestureMode.Touch ? TouchEvent : MouseEvent)(gestureKindEnd));
    }

    function simulateGestureLifecycle<T>(
        values: Record<string, T>,
        sourceClientPos: number,
        targetClientPos: number,
        mode: GestureMode,
        isHorizontal: boolean,
    ) {
        // Setup
        mockConfig(values);

        // Execute
        plugin.init();

        dispatchGestureEvents(mode, isHorizontal, sourceClientPos, targetClientPos);
    }

    function testProjectOnGesture<T>(
        values: Record<string, T>,
        sourceClientPos: number,
        targetClientPos: number,
        expectedOffset: number,
        mode: GestureMode,
        isHorizontal: boolean,
    ) {
        // Setup & Execute
        simulateGestureLifecycle(values, sourceClientPos, targetClientPos, mode, isHorizontal);

        // Verify
        expect(mockBundle.projector.project).toHaveBeenCalledTimes(1);
        expect(mockBundle.projector.project).toHaveBeenCalledWith(expectedOffset, true);
    }

    function testSwitchOnGesture<T>(
        values: Record<string, T>,
        sourceClientPos: number,
        targetClientPos: number,
        expectedSwitch: string,
        mode: GestureMode,
        isHorizontal: boolean,
    ) {
        // Setup & Execute
        simulateGestureLifecycle(values, sourceClientPos, targetClientPos, mode, isHorizontal);

        // Verify
        expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
        expect(mockBundle.projector.switch).toHaveBeenCalledWith(expectedSwitch);
    }

    function testClassPresenceWithinGestureLifecycle(
        startEventType: GestureEvent,
        endEventType: GestureEvent,
        isHorizontal: boolean,
    ) {
        // Setup
        const startEvent = createGesturePositionEventFromEventType(startEventType, isHorizontal, 0);
        const endEvent = createGesturePositionEventFromEventType(endEventType, isHorizontal, 0);

        mockConfig({ swipe: 'true' });

        // Execute & Verify
        plugin.init();

        mockBundle.projector.getProjectorElement().dispatchEvent(startEvent);
        expect(sliderElement.classList).toContain(HtmlClass.SWIPING);

        mockBundle.projector.getProjectorElement().dispatchEvent(endEvent);
        expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);
    }

    function setupRuntime(isRTL: boolean, isHorizontal: boolean) {
        setupRuntimeMock(
            mockBundle.runtime,
            undefined,
            () => isRTL,
            () => isHorizontal,
        );
    }

    beforeAll(() => {
        // Setup
        mockBundle = createPluginMockBundle();

        (mockBundle.projector.getProjectorElement as jest.MockedFunction<() => HTMLElement>).mockImplementation(
            () => projectorElement,
        );

        setupRuntimeMock(mockBundle.runtime, () => sliderElement);
    });

    beforeEach(() => {
        // Setup
        projectorElement = document.createElement('div');
        sliderElement = document.createElement('div');
        plugin = new SwipePlugin(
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
    });

    describe('when initialized with different swipe values', () => {
        it.each([
            [0, 'does not exist', 'horizontal', {} as Record<string, unknown>],
            [0, 'is not "true"', 'horizontal', { swipe: true } as Record<string, unknown>],
            [1, 'is "true"', 'horizontal', { swipe: 'true' } as Record<string, unknown>],
            [0, 'is not exist', 'vertical', {} as Record<string, unknown>],
            [0, 'is not "true"', 'vertical', { swipe: true } as Record<string, unknown>],
            [1, 'is "true"', 'vertical', { swipe: 'true' } as Record<string, unknown>],
        ])(
            'Triggers run() %s times when swipe configuration value %s and the mode is %s',
            (expectedCalledTimes: number, _description: string, mode: string, config: Record<string, unknown>) => {
                // Setup
                mockConfig(config);

                // Execute
                plugin.init();
                dispatchGestureEvents(GestureMode.Touch, mode === 'horizontal', 0, 10);

                // Verify
                expect(mockBundle.projector.project).toHaveBeenCalledTimes(expectedCalledTimes);
            },
        );
    });

    it.each([['touchstart'], ['touchmove']])('registers a passive "%s" event listener', (eventType: string) => {
        // Setup
        const addEventListenerSpy = jest.spyOn(projectorElement, 'addEventListener');
        mockConfig({ swipe: 'true' });

        // Execute
        plugin.init();

        // Verify
        expect(addEventListenerSpy).toHaveBeenCalledWith(eventType, expect.any(Function), { passive: true });
    });

    describe("when a gesture's lifecycle is not complete", () => {
        it.each([
            ['horizontal mouse', GestureEvent.MouseMove, true],
            ['horizontal touch', GestureEvent.TouchMove, true],
            ['vertical mouse', GestureEvent.MouseMove, false],
            ['vertical touch', GestureEvent.TouchMove, false],
        ])(
            "should not project if a %s gesture's lifecycle is not complete",
            (_description: string, eventType: GestureEvent, isHorizontal: boolean) => {
                // Setup
                mockConfig({ swipe: 'true' });

                // Execute
                plugin.init();
                projectorElement.dispatchEvent(createGesturePositionEventFromEventType(eventType, isHorizontal, 0));

                // Verify
                expect(mockBundle.projector.project).not.toHaveBeenCalled();
            },
        );
    });

    describe('when initialized with no swipeAutoSlidingThreshold and swipeAccelerationMultiplier values', () => {
        it.each([
            ['left-to-right', GestureMode.Touch, 'horizontal', 0, 100, 100], // left-to-right, touch gesture
            ['right-to-left', GestureMode.Touch, 'horizontal', 100, 0, -100], // right-to-left, touch gesture
            ['left-to-right', GestureMode.MouseUp, 'horizontal', 0, 100, 100], // left-to-right, mouse gesture
            ['right-to-left', GestureMode.MouseUp, 'horizontal', 100, 0, -100], // right-to-left, mouse gesture
            ['left-to-right', GestureMode.MouseLeave, 'horizontal', 0, 100, 100], // left-to-right, mouse gesture
            ['right-to-left', GestureMode.MouseLeave, 'horizontal', 100, 0, -100], // right-to-left, mouse gesture
            ['top-to-bottom', GestureMode.Touch, 'vertical', 0, 100, 100], // top-to-bottom, touch gesture
            ['bottom-to-top', GestureMode.Touch, 'vertical', 100, 0, -100], // bottom-to-top, touch gesture
            ['top-to-bottom', GestureMode.MouseUp, 'vertical', 0, 100, 100], // top-to-bottom, mouse gesture
            ['bottom-to-top', GestureMode.MouseUp, 'vertical', 100, 0, -100], // bottom-to-top, mouse gesture
            ['top-to-bottom', GestureMode.MouseLeave, 'vertical', 0, 100, 100], // top-to-bottom, mouse gesture
            ['bottom-to-top', GestureMode.MouseLeave, 'vertical', 100, 0, -100], // bottom-to-top, mouse gesture
        ])(
            'projects a %s gesture using a %s event in %s orientation',
            (
                _movement: string,
                mode: GestureMode,
                orientation: string,
                sourceClientPos: number,
                targetClientPos: number,
                expectedOffset: number,
            ) => {
                const isHorizontal = orientation === 'horizontal';

                setupRuntime(false, isHorizontal);
                testProjectOnGesture(
                    { swipe: 'true' },
                    sourceClientPos,
                    targetClientPos,
                    expectedOffset,
                    mode,
                    isHorizontal,
                );
            },
        );

        it.each([
            [GestureEvent.TouchStart, GestureEvent.TouchEnd, 'horizontal'],
            [GestureEvent.MouseDown, GestureEvent.MouseUp, 'horizontal'],
            [GestureEvent.MouseDown, GestureEvent.MouseLeave, 'horizontal'],
            [GestureEvent.TouchStart, GestureEvent.TouchEnd, 'vertical'],
            [GestureEvent.MouseDown, GestureEvent.MouseUp, 'vertical'],
            [GestureEvent.MouseDown, GestureEvent.MouseLeave, 'vertical'],
        ])(
            // eslint-disable-next-line max-len
            `toggles "${HtmlClass.SWIPING}" class during the lifecycle of a %s event, ending with a %s event, in %s orientation`,
            (startEventType: GestureEvent, endEventType: GestureEvent, orientation: string) => {
                const isHorizontal = orientation === 'horizontal';

                setupRuntime(false, isHorizontal);
                testClassPresenceWithinGestureLifecycle(startEventType, endEventType, isHorizontal);
            },
        );
    });

    describe('transition tracking', () => {
        function dispatch(eventType: GestureEvent, clientPos = 0) {
            projectorElement.dispatchEvent(createGesturePositionEventFromEventType(eventType, true, clientPos));
        }

        beforeEach(() => {
            // Setup
            setupRuntime(false, true);
            mockConfig({ swipe: 'true' });
            plugin.init();
        });

        it.each([
            [GestureEvent.TouchStart, GestureEvent.TouchEnd],
            [GestureEvent.MouseDown, GestureEvent.MouseUp],
            [GestureEvent.MouseDown, GestureEvent.MouseLeave],
        ])(
            'starts a transition on %s and finishes it on %s',
            (startEventType: GestureEvent, endEventType: GestureEvent) => {
                // Execute & Verify
                dispatch(startEventType);
                expect(mockBundle.projector.startTransition).toHaveBeenCalledTimes(1);
                expect(mockBundle.projector.finishTransition).not.toHaveBeenCalled();

                dispatch(endEventType);
                expect(mockBundle.projector.startTransition).toHaveBeenCalledTimes(1);
                expect(mockBundle.projector.finishTransition).toHaveBeenCalledTimes(1);
            },
        );

        it.each([[GestureEvent.TouchEnd], [GestureEvent.MouseUp], [GestureEvent.MouseLeave]])(
            'does not finish a transition on %s without a gesture in progress',
            (endEventType: GestureEvent) => {
                // Execute
                dispatch(endEventType);

                // Verify
                expect(mockBundle.projector.finishTransition).not.toHaveBeenCalled();
            },
        );

        it('does not finish a transition twice when a gesture ends with more than one event', () => {
            // Execute
            dispatch(GestureEvent.MouseDown);
            dispatch(GestureEvent.MouseUp);
            dispatch(GestureEvent.MouseLeave);

            // Verify
            expect(mockBundle.projector.finishTransition).toHaveBeenCalledTimes(1);
        });

        function getNotifications() {
            return (mockBundle.bus.notify as jest.Mock).mock.calls.map((call) => call[0]);
        }

        it('notifies the start and end of a swipe once, even if it restarts or ends more than once', () => {
            // Execute & Verify
            dispatch(GestureEvent.TouchStart, 0);
            dispatch(GestureEvent.TouchStart, 50);
            expect(getNotifications()).toEqual([BusEvent.SWIPING_STARTED]);

            dispatch(GestureEvent.MouseUp);
            dispatch(GestureEvent.MouseLeave);
            expect(getNotifications()).toEqual([BusEvent.SWIPING_STARTED, BusEvent.SWIPING_FINISHED]);
        });

        it('does not notify the end of a swipe that has not started', () => {
            // Execute
            dispatch(GestureEvent.MouseLeave);

            // Verify
            expect(getNotifications()).toEqual([]);
        });

        it('does not start another transition when a gesture restarts while in progress', () => {
            // Execute
            dispatch(GestureEvent.TouchStart, 0);
            dispatch(GestureEvent.TouchStart, 50);
            dispatch(GestureEvent.TouchMove, 60);
            dispatch(GestureEvent.TouchEnd);

            // Verify
            expect(mockBundle.projector.startTransition).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.finishTransition).toHaveBeenCalledTimes(1);

            // The gesture should continue from the position where it restarted.
            expect(mockBundle.projector.project).toHaveBeenCalledWith(10, true);
        });

        it('finishes the transition of a gesture before switching on reaching the threshold', () => {
            // Setup
            mockConfig({ swipe: 'true', swipeTransitionThreshold: '50' });
            plugin = new SwipePlugin(
                mockBundle.runtime,
                mockBundle.configuration,
                mockBundle.projector,
                mockBundle.bus,
                mockBundle.scheduler,
            );
            projectorElement = document.createElement('div');
            plugin.init();

            // Execute
            dispatch(GestureEvent.TouchStart, 100);
            dispatch(GestureEvent.TouchMove, 0);
            dispatch(GestureEvent.TouchEnd);

            // Verify
            expect(mockBundle.projector.startTransition).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.finishTransition).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledWith('+1');
            expect((mockBundle.projector.finishTransition as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
                (mockBundle.projector.switch as jest.Mock).mock.invocationCallOrder[0],
            );
            expect(mockBundle.bus.notify).toHaveBeenLastCalledWith(BusEvent.SWIPING_FINISHED);
        });
    });

    describe('browser behaviors that would interfere with a gesture', () => {
        let slideElement: HTMLElement;
        let clickListener: jest.Mock;

        function mouse(eventType: string, clientX = 0, button = 0) {
            slideElement.dispatchEvent(new MouseEvent(eventType, { bubbles: true, clientX, button }));
        }

        // A detail of 0 denotes a click that doesn't originate from a pointing device, e.g. a keyboard one.
        function click(detail = 1): MouseEvent {
            const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail });
            slideElement.dispatchEvent(event);
            return event;
        }

        function init(config: Record<string, unknown> = { swipe: 'true' }, isHorizontal = true) {
            setupRuntime(false, isHorizontal);
            mockConfig(config);
            plugin.init();
        }

        beforeEach(() => {
            // Setup
            slideElement = document.createElement('a');
            clickListener = jest.fn();
            slideElement.addEventListener('click', clickListener);
            projectorElement.appendChild(slideElement);
        });

        it('prevents native drag and drop, e.g. of images, which would swallow the end of the gesture', () => {
            // Setup
            init();
            const event = new Event('dragstart', { bubbles: true, cancelable: true });

            // Execute
            slideElement.dispatchEvent(event);

            // Verify
            expect(event.defaultPrevented).toBe(true);
        });

        it('ends a gesture that the browser cancels', () => {
            // Setup
            init();
            projectorElement.dispatchEvent(createGesturePositionEventFromEventType(GestureEvent.TouchStart, true, 0));

            // Execute
            projectorElement.dispatchEvent(new TouchEvent('touchcancel'));

            // Verify
            expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);
            expect(mockBundle.projector.finishTransition).toHaveBeenCalledTimes(1);
        });

        it.each([
            ['horizontal', 'pan-y pinch-zoom'],
            ['vertical', 'pan-x pinch-zoom'],
        ])('leaves only the other axis to the browser in %s orientation', (orientation: string, expected: string) => {
            // Execute
            init({ swipe: 'true' }, orientation === 'horizontal');

            // Verify
            expect(projectorElement.style.touchAction).toBe(expected);
        });

        it('leaves all touch gestures to the browser when swiping is disabled', () => {
            // Execute
            init({});

            // Verify
            expect(projectorElement.style.touchAction).toBeFalsy();
        });

        it.each([[1], [2]])('does not start a gesture with mouse button %s', (button: number) => {
            // Setup
            init();

            // Execute
            mouse('mousedown', 100, button);
            mouse('mousemove', 0, button);

            // Verify
            expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);
            expect(mockBundle.projector.startTransition).not.toHaveBeenCalled();
            expect(mockBundle.projector.project).not.toHaveBeenCalled();
        });

        it.each([
            ['no threshold', {}],
            ['a threshold that switches slides', { swipeTransitionThreshold: '50' }],
        ])('suppresses the click that follows a mouse drag with %s', (_description: string, config: object) => {
            // Setup
            init({ swipe: 'true', ...config });

            // Execute
            mouse('mousedown', 100);
            mouse('mousemove', 0);
            mouse('mouseup', 0);
            const event = click();

            // Verify
            expect(event.defaultPrevented).toBe(true);
            expect(clickListener).not.toHaveBeenCalled();
        });

        it('lets through a click without a drag, tolerating a slight movement', () => {
            // Setup
            init();

            // Execute
            mouse('mousedown', 100);
            mouse('mousemove', 97);
            mouse('mouseup', 97);
            const event = click();

            // Verify
            expect(event.defaultPrevented).toBe(false);
            expect(clickListener).toHaveBeenCalledTimes(1);
        });

        it.each([
            [
                'a click following the suppressed one',
                () => {
                    click();
                    clickListener.mockClear();
                    return click();
                },
            ],
            [
                'the click of a new press, after a drag that produced none',
                () => {
                    mouse('mousedown', 100);
                    mouse('mouseup', 100);
                    return click();
                },
            ],
            ['a keyboard click, after a drag that produced none', () => click(0)],
        ])('lets through %s', (_description: string, act: () => MouseEvent) => {
            // Setup
            init();
            mouse('mousedown', 100);
            mouse('mousemove', 0);
            projectorElement.dispatchEvent(new MouseEvent('mouseleave'));

            // Execute
            const event = act();

            // Verify
            expect(event.defaultPrevented).toBe(false);
            expect(clickListener).toHaveBeenCalledTimes(1);
        });
    });

    describe('releasing a swipe that has not switched slide', () => {
        function dispatch(eventType: string, clientX = 0) {
            const options = eventType.startsWith('touch')
                ? { touches: [{ clientX } as unknown as Touch] }
                : { clientX };
            const EventClass = eventType.startsWith('touch') ? TouchEvent : MouseEvent;

            projectorElement.dispatchEvent(new EventClass(eventType, options));
        }

        function init(config: Record<string, unknown>) {
            setupRuntime(false, true);
            mockConfig({ swipe: 'true', ...config });
            plugin.init();
        }

        it.each([
            ['touchstart', 'touchmove', 'touchend'],
            ['touchstart', 'touchmove', 'touchcancel'],
            ['mousedown', 'mousemove', 'mouseup'],
            ['mousedown', 'mousemove', 'mouseleave'],
        ])(
            'moves back to the current slide on %s, %s and %s, when a threshold is set',
            (start: string, move: string, end: string) => {
                // Setup
                init({ swipeTransitionThreshold: '50' });

                // Execute
                dispatch(start, 100);
                dispatch(move, 80);
                dispatch(end);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
                expect(mockBundle.projector.switch).toHaveBeenCalledWith('+0');
                expect((mockBundle.projector.finishTransition as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(
                    (mockBundle.projector.switch as jest.Mock).mock.invocationCallOrder[0],
                );
            },
        );

        it.each([
            ['touchstart', 'touchmove', 'touchend'],
            ['touchstart', 'touchmove', 'touchcancel'],
            ['mousedown', 'mousemove', 'mouseup'],
            ['mousedown', 'mousemove', 'mouseleave'],
        ])(
            'issues no other switch on %s, %s and %s, once the threshold has switched slide',
            (start: string, move: string, end: string) => {
                // Setup
                init({ swipeTransitionThreshold: '50' });

                // Execute
                dispatch(start, 100);
                dispatch(move, 80); // Moves the slides before reaching the threshold.
                dispatch(move, 40);
                dispatch(move, 20);
                dispatch(end);

                // Verify
                expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
                expect(mockBundle.projector.switch).toHaveBeenCalledWith('+1');
            },
        );

        it('leaves the slides where they have been dragged to without a threshold', () => {
            // Setup
            init({});

            // Execute
            dispatch('touchstart', 100);
            dispatch('touchmove', 80);
            dispatch('touchend');

            // Verify
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });

        it.each([['10px'], ['abc'], ['Infinity'], ['']])(
            'drags freely, as without a threshold, when the threshold is "%s"',
            (swipeTransitionThreshold: string) => {
                // Setup
                init({ swipeTransitionThreshold });

                // Execute
                dispatch('touchstart', 100);
                dispatch('touchmove', 20);
                dispatch('touchend');

                // Verify
                expect(mockBundle.projector.project).toHaveBeenCalledWith(-80, true);
                expect(mockBundle.projector.switch).not.toHaveBeenCalled();
            },
        );

        it('does not switch after a press without any movement', () => {
            // Setup
            init({ swipeTransitionThreshold: '50' });
            dispatch('mousedown', 100);
            dispatch('mousemove', 80);
            dispatch('mouseup');
            jest.clearAllMocks();

            // Execute
            dispatch('mousedown', 100);
            dispatch('mousemove', 100);
            dispatch('mouseup');

            // Verify
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });
    });

    describe('when initialized with a swipeAccelerationMultiplier value', () => {
        it.each([
            ['left-to-right', 0.5, 'horizontal', 0, 100, 50], // left-to-right gesture
            ['right-to-left', 2, 'horizontal', 100, 0, -200], // right-to-left gesture
            ['top-to-bottom', 0.5, 'vertical', 0, 100, 50], // top-to-bottom gesture
            ['bottom-to-top', 2, 'vertical', 100, 0, -200], // bottom-to-top gesture
        ])(
            'projects a %s touch gesture given a swipeAccelerationMultiplier of %s in %s orientation',
            (
                _movement: string,
                multiplier: number,
                orientation: string,
                sourceClientPos: number,
                targetClientPos: number,
                expectedOffset: number,
            ) => {
                const isHorizontal = orientation === 'horizontal';

                setupRuntime(false, isHorizontal);
                testProjectOnGesture(
                    {
                        swipe: 'true',
                        swipeDistanceMultiplier: `${multiplier}`,
                    },
                    sourceClientPos,
                    targetClientPos,
                    expectedOffset,
                    GestureMode.Touch,
                    isHorizontal,
                );
            },
        );
    });

    describe('when initialized with a swipeDistanceMultiplier value that is not a finite number', () => {
        it.each([['2x'], ['abc'], ['Infinity']])('ignores the value "%s"', (multiplier: string) => {
            setupRuntime(false, true);
            testProjectOnGesture(
                { swipe: 'true', swipeDistanceMultiplier: multiplier },
                0,
                100,
                100,
                GestureMode.Touch,
                true,
            );
        });
    });

    describe('when initialized with a swipeAutoSlidingThreshold value', () => {
        it.each([
            ['Next, Horizontal', '50', 100, 0, '+1', false, true],
            ['Next, Horizontal, RTL', '50', 0, 100, '+1', true, true],
            ['Previous, Horizontal', '0', 0, 10, '-1', false, true],
            ['Previous, Horizontal, RTL', '0', 10, 0, '-1', true, true],
            ['Next, Vertical', '50', 100, 0, '+1', false, false],
            ['Next, Vertical, RTL', '50', 0, 100, '+1', true, false],
            ['Previous, Vertical', '0', 0, 10, '-1', false, false],
            ['Previous, Vertical, RTL', '0', 10, 0, '-1', true, false],
        ])(
            'calls projector to switch slide (%s)',
            (
                _description: string,
                swipeTransitionThreshold: string,
                sourceClientPos: number,
                targetClientPos: number,
                expectedSlideIndex: string,
                isRTL: boolean,
                isHorizontal: boolean,
            ) => {
                setupRuntime(isRTL, isHorizontal);
                testSwitchOnGesture(
                    {
                        swipe: 'true',
                        swipeTransitionThreshold,
                    },
                    sourceClientPos,
                    targetClientPos,
                    expectedSlideIndex,
                    GestureMode.Touch,
                    isHorizontal,
                );
            },
        );
    });

    describe('destruction', () => {
        it('should end any swipe in progress and ignore any further gesture once destroyed', () => {
            // Setup
            setupRuntime(false, true);
            mockConfig({ swipe: 'true' });
            projectorElement.style.touchAction = 'none';
            plugin.init();
            projectorElement.dispatchEvent(new MouseEvent('mousedown', { clientX: 100 }));

            // Execute
            plugin.destroy();
            jest.clearAllMocks();

            ['mousedown', 'mousemove', 'mouseup'].forEach((type) =>
                projectorElement.dispatchEvent(new MouseEvent(type, { clientX: 0 })),
            );

            const dragStart = new Event('dragstart', { cancelable: true });
            projectorElement.dispatchEvent(dragStart);

            // Verify
            expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);
            expect(projectorElement.style.touchAction).toBe('none');
            expect(mockBundle.projector.startTransition).not.toHaveBeenCalled();
            expect(mockBundle.projector.project).not.toHaveBeenCalled();
            expect(dragStart.defaultPrevented).toBe(false);
        });

        it('should not fail when destroyed with swiping disabled', () => {
            // Setup
            mockConfig({});
            plugin.init();

            // Execute & Verify
            expect(() => plugin.destroy()).not.toThrow();
        });
    });

    describe('scheduled changes', () => {
        let runFrame: ManualAnimationFrames['runFrame'];
        let restoreAnimationFrames: ManualAnimationFrames['restore'];

        beforeEach(() => {
            // The test environment runs animation frames immediately, whereas these tests control them.
            ({ runFrame, restore: restoreAnimationFrames } = useManualAnimationFrames());
            setupRuntime(false, true);
            mockConfig({ swipe: 'true' });
        });

        afterEach(() => {
            // Reset
            // Run any frame that is still requested, as the scheduler is shared by the tests and would otherwise wait
            // for it forever.
            runFrame();
            restoreAnimationFrames();
        });

        it('should leave touch gestures along the swipe axis to the slider in the next frame', () => {
            // Execute
            plugin.init();

            // Verify
            expect(projectorElement.style.touchAction).toBeFalsy();

            runFrame();
            expect(projectorElement.style.touchAction).toBe('pan-y pinch-zoom');
        });

        it('should add the swiping class in the frame after a gesture starts, and remove it likewise', () => {
            // Setup
            plugin.init();
            runFrame();

            // Execute & Verify
            projectorElement.dispatchEvent(new MouseEvent('mousedown', { clientX: 100 }));
            expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);

            runFrame();
            expect(sliderElement.classList).toContain(HtmlClass.SWIPING);

            projectorElement.dispatchEvent(new MouseEvent('mouseup'));
            expect(sliderElement.classList).toContain(HtmlClass.SWIPING);

            runFrame();
            expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);
        });

        it('should end up without the swiping class when a gesture starts and ends within a frame', () => {
            // Setup
            plugin.init();
            runFrame();

            // Execute
            projectorElement.dispatchEvent(new MouseEvent('mousedown', { clientX: 100 }));
            projectorElement.dispatchEvent(new MouseEvent('mouseup'));
            runFrame();

            // Verify
            expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);
        });

        it('should restore the touch action in the next frame once destroyed, even if it is still waiting', () => {
            // Setup
            projectorElement.style.touchAction = 'none';
            plugin.init();

            // Execute
            plugin.destroy();

            // Verify
            runFrame();
            expect(projectorElement.style.touchAction).toBe('none');
        });

        it('should remove the swiping class in the next frame once destroyed, even if it is still waiting', () => {
            // Setup
            plugin.init();
            runFrame();
            projectorElement.dispatchEvent(new MouseEvent('mousedown', { clientX: 100 }));

            // Execute
            plugin.destroy();
            runFrame();

            // Verify
            expect(sliderElement.classList).not.toContain(HtmlClass.SWIPING);
        });
    });
});
