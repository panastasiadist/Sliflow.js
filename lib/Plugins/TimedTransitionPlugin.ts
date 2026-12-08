import PluginBase from '../Base/PluginBase';
import BusEvent from '../Enums/BusEvent';

/**
 * Plugin that facilitates automatic sliding transitions at regular intervals.
 *
 * @since 0.1.0
 */
export default class TimedTransitionPlugin extends PluginBase {
    init(): void {
        const element = this.runtime.getSliderElement();
        // Configuration values may be strings, so convert the interval before checking it.
        const interval = Number(this.configuration.getValue<number | string>('timedTransitionInterval', 0));

        // Only a positive, finite number enables automatic slide transitions, which the default value doesn't. The
        // browser would treat an invalid delay (e.g. that of "5s") as no delay at all, switching slides continuously.
        if (!Number.isFinite(interval) || interval <= 0) {
            return;
        }

        // If set, a user-hover check on the slider is executed before proceeding with the transition,each time a slide
        // transition is to occur.
        const pauseOnHover = this.configuration.getValue<string>('timedTransitionHoverStrategy', '') === 'pause';

        // The slide index that the last timed transition led to, if any. Slide indices may be negative (e.g. in looping
        // sliders), hence no number can denote the absence of one.
        let lastSetSlideIndex: number | null = null;
        let isTimedSwitchPending = false;

        // The projector performs a switch over subsequent browser repaints, so the slide index it leads to is only
        // known once the current slide is set.
        this.bus.subscribe(BusEvent.CURRENT_SLIDE_SET, () => {
            if (isTimedSwitchPending) {
                isTimedSwitchPending = false;
                lastSetSlideIndex = this.projector.getCurrentSlideIndex();
            }
        });

        const onIntervalElapsed = () => {
            if (pauseOnHover && element.matches(':hover')) {
                return;
            }

            // If the last slider index set by this function differs from the active slide index, the active slide has
            // changed since the last function execution. Cancel the switch to grant some display time to the slide,
            // avoiding potential early switches to the next slide.
            if (lastSetSlideIndex !== null && lastSetSlideIndex !== this.projector.getCurrentSlideIndex()) {
                lastSetSlideIndex = this.projector.getCurrentSlideIndex();
                return;
            }

            isTimedSwitchPending = true;
            this.projector.switch('+1');
        };

        let timer = setInterval(onIntervalElapsed, interval * 1000);
        this.addCleanup(() => clearInterval(timer));

        // Never move the slides from under a swipe in progress.
        this.bus.subscribe(BusEvent.SWIPING_STARTED, () => clearInterval(timer));

        // Start over once the swipe has finished, so that a whole interval passes before the next timed transition.
        // That also grants display time to any slide the swipe has switched to, hence forget the last timed switch.
        this.bus.subscribe(BusEvent.SWIPING_FINISHED, () => {
            isTimedSwitchPending = false;
            lastSetSlideIndex = null;
            timer = setInterval(onIntervalElapsed, interval * 1000);
        });
    }
}
