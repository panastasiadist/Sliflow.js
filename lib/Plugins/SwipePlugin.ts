import BusEvent from '../Enums/BusEvent';
import HtmlClass from '../Enums/HtmlClass';
import PluginBase from '../Base/PluginBase';

/**
 * The distance in pixels that the mouse may move while pressed for the press to still count as a click, not a drag.
 *
 * @since 0.2.1
 */
const CLICK_TOLERANCE = 5;

/**
 * Plugin that enables users to perform mouse or touch-based sliding.
 * This plugin triggers the necessary actions on the Projector to project the slide strip region that corresponds to the
 * user's navigation gesture's distance.
 *
 * @since 0.1.0
 */
export default class SwipePlugin extends PluginBase {
    /**
     * Indicates whether the latest gesture has moved the slides.
     *
     * @since 0.2.1
     */
    private hasMovedSlides = false;

    /**
     * Indicates whether the latest gesture has dragged the slides, in which case the click that may follow it is
     * suppressed.
     *
     * @since 0.2.1
     */
    private isClickSuppressed = false;

    /**
     * Represents the final position of the navigation gesture in pixels, either horizontally or vertically. It's used
     * in the gesture's covered distance calculation.
     *
     * @since 0.1.0
     */
    private lastPosition: number | null = null;

    /**
     * Represents a number used in gesture direction-related calculations. This number adjusts calculations for varying
     * scenarios of text direction and orientation.
     *
     * @since 0.1.0
     */
    private rtlCoefficient: number = 0;

    /**
     * The slider's primary, top-level HTML element.
     *
     * @since 0.1.0
     */
    private sliderElement: HTMLElement;

    /**
     * Represents the navigation gesture's starting position in pixels, horizontally or vertically. It contributes to
     * the calculation of the distance covered by the navigation gesture.
     *
     * @since 0.1.0
     */
    private startPosition: number | null = null;

    /**
     * The factor by which the actual slide distance in pixels will be multiplied.
     *
     * @since 0.1.0
     */
    private swipeDistanceMultiplier: number;

    /**
     * The threshold value in pixels, which determines when automatic sliding should be triggered on swiping, or null
     * if no threshold applies.
     *
     * @since 0.1.0
     */
    private swipeTransitionThreshold: number | null = null;

    init(): void {
        const isHorizontal = this.projector.getRuntime().getIsHorizontal();
        const swipe: string = this.configuration.getValue('swipe', 'false');

        if (swipe !== 'true') {
            return;
        }

        this.sliderElement = this.runtime.getSliderElement();

        // A threshold that isn't a finite number (e.g. "10px") is ignored, as no gesture could ever reach it. Note that
        // a threshold of 0 is a valid one, which any movement reaches.
        const threshold = this.configuration.getValue<number | string>('swipeTransitionThreshold', '');
        this.swipeTransitionThreshold =
            threshold !== '' && Number.isFinite(Number(threshold)) ? Number(threshold) : null;

        // A multiplier that isn't a finite number (e.g. "2x") is ignored, as it would make the offsets of the slides
        // invalid.
        const multiplier = Number(this.configuration.getValue<number | string>('swipeDistanceMultiplier', 1));
        this.swipeDistanceMultiplier = Number.isFinite(multiplier) ? multiplier : 1;

        const element = this.projector.getProjectorElement();
        const { touchAction } = element.style;

        this.addCleanup(() => {
            // Forget any gesture in progress, as its end will no longer be received.
            this.startPosition = null;
            this.lastPosition = null;

            // Scheduled after any change that is still waiting, so that none of them is applied after the cleanup.
            this.scheduler.scheduleWrite(() => {
                this.sliderElement.classList.remove(HtmlClass.SWIPING);
                element.style.touchAction = touchAction || '';
            });
        });

        // Have the browser leave touch gestures along the swipe axis to the slider, while still handling the ones along
        // the other axis (e.g. scrolling the page) and zooming.
        this.scheduler.scheduleWrite(() => {
            element.style.touchAction = isHorizontal ? 'pan-y pinch-zoom' : 'pan-x pinch-zoom';
        });

        this.registerEventHandler(
            'touchstart',
            (e: TouchEvent) => this.onSwipeStart(isHorizontal ? e.touches[0].clientX : e.touches[0].clientY),
            { passive: true },
        );

        this.registerEventHandler(
            'touchmove',
            (e: TouchEvent) => this.onSwipeProgress(isHorizontal ? e.touches[0].clientX : e.touches[0].clientY),
            { passive: true },
        );

        this.registerEventHandler('touchend', () => this.onSwipeRelease());

        // The browser cancels a touch gesture that it takes over (e.g. in order to scroll), in which case no touchend
        // event follows.
        this.registerEventHandler('touchcancel', () => this.onSwipeRelease());

        this.registerEventHandler('mousedown', (e: MouseEvent) => {
            // Only the primary button swipes. Others open menus and the like, which may swallow the mouseup event.
            if (e.button === 0) {
                this.onSwipeStart(isHorizontal ? e.clientX : e.clientY);
            }
        });

        this.registerEventHandler('mousemove', (e: MouseEvent) =>
            this.onSwipeProgress(isHorizontal ? e.clientX : e.clientY),
        );

        this.registerEventHandler('mouseleave', () => this.onSwipeRelease());

        this.registerEventHandler('mouseup', () => this.onSwipeRelease());

        // Native drag and drop (e.g. of images and links) would take over the mouse, so that no further mouse events,
        // including the one ending the gesture, would be received.
        this.registerEventHandler('dragstart', (e: Event) => e.preventDefault());

        // Handle clicks during the capture phase, so that a suppressed one never reaches the slides' content.
        this.registerEventHandler('click', (e: MouseEvent) => this.onClick(e), true);
    }

    /**
     * Suppresses the click that the browser produces after a mouse drag, so that dragging a slide doesn't activate the
     * link or control under the pointer.
     *
     * @since 0.2.1
     * @param event - The click event.
     */
    private onClick(event: MouseEvent): void {
        // A detail of 0 denotes a click that doesn't result from pressing the mouse (e.g. a keyboard one), which is
        // never part of a drag.
        if (!this.isClickSuppressed || event.detail === 0) {
            return;
        }

        this.isClickSuppressed = false;
        event.preventDefault();
        event.stopPropagation();
    }

    /**
     * Handles the conclusion of a mouse or touch navigation gesture event.
     *
     * @since 0.1.0
     */
    private onSwipeEnd(): void {
        // Ignore events that don't end a gesture in progress, e.g. the mouse leaving the projector without a button
        // having been pressed, so that no transition is reported as finished without having been started.
        if (this.startPosition === null) {
            return;
        }

        this.startPosition = null;
        this.lastPosition = null;
        this.scheduler.scheduleWrite(() => this.sliderElement.classList.remove(HtmlClass.SWIPING));
        this.projector.finishTransition();
        this.bus.notify(BusEvent.SWIPING_FINISHED);
    }

    /**
     * Invoked multiple times during a navigation gesture to perform essential record-keeping and coordinate
     * the slider's response accordingly.
     *
     * @since 0.1.0
     * @param position - The current mouse or finger position in pixels.
     */
    private onSwipeProgress(position: number): void {
        if (this.startPosition === null || this.lastPosition === null) {
            return;
        }

        const movement = position - this.lastPosition;
        const distance = position - this.startPosition;

        if (Math.abs(distance) > CLICK_TOLERANCE) {
            this.isClickSuppressed = true;
        }

        if (this.swipeTransitionThreshold !== null && Math.abs(distance) > this.swipeTransitionThreshold) {
            this.onSwipeEnd();
            const isNextSlide = distance * this.rtlCoefficient < 0;
            this.projector.switch(isNextSlide ? '+1' : '-1');
            return;
        }

        this.hasMovedSlides = this.hasMovedSlides || movement !== 0;
        this.lastPosition = position;
        this.projector.project(movement * this.swipeDistanceMultiplier, true);
    }

    /**
     * Handles the user letting go of a mouse or touch navigation gesture.
     *
     * @since 0.2.1
     */
    private onSwipeRelease(): void {
        // A gesture that has reached the threshold has already ended, having switched slide, so letting go of it must
        // not issue any other switch.
        if (this.startPosition === null) {
            return;
        }

        this.onSwipeEnd();

        // With a threshold, swiping is a means of switching slides, so a gesture falling short of it is undone, rather
        // than leaving the slides wherever they have been dragged to.
        if (this.swipeTransitionThreshold !== null && this.hasMovedSlides) {
            this.projector.switch('+0');
        }
    }

    /**
     * Handles the initiation of a mouse or touch-based gesture event.
     *
     * @since 0.1.0
     * @param position The starting position of the gesture in pixels.
     */
    private onSwipeStart(position: number): void {
        // A gesture that is already in progress (e.g. when another finger touches the screen) is restarted from the
        // given position, without starting another transition, so that every started transition is finished once.
        const isGestureInProgress = this.startPosition !== null;

        this.isClickSuppressed = false;
        this.startPosition = position;
        this.lastPosition = position;
        this.rtlCoefficient = this.runtime.getDirectionCoefficient() * -1;
        this.scheduler.scheduleWrite(() => this.sliderElement.classList.add(HtmlClass.SWIPING));

        if (!isGestureInProgress) {
            this.hasMovedSlides = false;
            this.projector.startTransition();
            this.bus.notify(BusEvent.SWIPING_STARTED);
        }
    }

    /**
     * Adds an event handler to the projector element, which is removed once the plugin is destroyed.
     *
     * @since 0.2.1
     * @param type - The type of the event to handle.
     * @param handler - The function that handles the event.
     * @param options - The options of the event listener, if any.
     */
    private registerEventHandler<E extends Event>(
        type: string,
        handler: (event: E) => void,
        options?: boolean | AddEventListenerOptions,
    ): void {
        const element = this.projector.getProjectorElement();

        element.addEventListener(type, handler as EventListener, options);
        this.addCleanup(() => element.removeEventListener(type, handler as EventListener, options));
    }
}
