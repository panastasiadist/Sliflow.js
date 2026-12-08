/**
 * This interface should be implemented by slide-switching-related strategy classes.
 * The subclasses will provide ways of translating the requested slide index to an actual slide to project
 *
 * @since 0.1.0
 */
export default interface SwitchingStrategyInterface {
    /**
     * Translates the index of an active slide (from 0 to the number of active slides minus 1) into the slide index this
     * strategy should switch to in order to display that slide, taking into account the current slide index.
     *
     * @since 0.2.1
     * @param activeSlideIndex - The index of the slide among the active slides.
     * @returns The slide index to switch to, which switch() may still adjust (e.g. clamp or wrap around).
     */
    resolveSlideIndex(activeSlideIndex: number): number;

    /**
     * Coordinates the Projector to project a particular slide that corresponds to the given offset.
     *
     * @since 0.1.0
     * @param slideIndex - The index of the slide to project.
     */
    switch(slideIndex: number): void;
}
