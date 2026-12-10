/**
 * Events used by the slider to inform other components.
 *
 * @since 0.1.0
 */
enum BusEvent {
    /**
     * The slider has been set up.
     *
     * @since 0.1.0
     */
    SLIDER_READY = 'SLIDER_READY',
    /**
     * Elements have been added to or removed from the projector element.
     *
     * @since 0.1.0
     */
    SLIDES_UPDATED = 'SLIDES_UPDATED',
    /**
     * An update of the state classes of the slider's elements has started.
     *
     * @since 0.1.0
     */
    STATE_UPDATE_STARTED = 'STATE_UPDATE_STARTED',
    /**
     * An update of the state classes of the slider's elements has finished.
     *
     * @since 0.1.0
     */
    STATE_UPDATE_FINISHED = 'STATE_UPDATE_FINISHED',
    /**
     * The current slide has been set, even if to the slide that already was the current one.
     *
     * @since 0.1.0
     */
    CURRENT_SLIDE_SET = 'CURRENT_SLIDE_SET',
    /**
     * A transition, such as a slide switch or a swipe gesture, has started while no other one was in progress.
     *
     * @since 0.1.0
     */
    TRANSITIONING_STARTED = 'TRANSITIONING_STARTED',
    /**
     * All transitions in progress have finished.
     *
     * @since 0.1.0
     */
    TRANSITIONING_FINISHED = 'TRANSITIONING_FINISHED',
    /**
     * A swipe gesture has started.
     *
     * @since 0.2.1
     */
    SWIPING_STARTED = 'SWIPING_STARTED',
    /**
     * A swipe gesture has finished.
     *
     * @since 0.2.1
     */
    SWIPING_FINISHED = 'SWIPING_FINISHED',
}

export default BusEvent;
