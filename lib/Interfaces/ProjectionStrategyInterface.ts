/**
 * This interface should be implemented by projection-related strategy classes, which determine both the slide to switch
 * to when a slide index is requested, and the way the region of the slide strip that corresponds to an offset is
 * projected, including the slider's behavior beyond its first and last slides (see the replayStrategy configuration
 * option).
 *
 * @since 0.1.0
 */
export default interface ProjectionStrategyInterface {
    /**
     * Coordinates the Projector to project the region of the slide strip that corresponds to the given offset.
     *
     * @since 0.1.0
     * @param offset - The offset to be projected.
     */
    project(offset: number): void;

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
     * Coordinates the Projector to project the slide that corresponds to the given slide index, and to set it as the
     * current one.
     *
     * @since 0.1.0
     * @param slideIndex - The index of the slide to switch to.
     */
    switch(slideIndex: number): void;
}
