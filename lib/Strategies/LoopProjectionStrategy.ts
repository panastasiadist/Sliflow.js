import Slide from '../Slide';
import modulo from '../Utilities/modulo';
import StrategyBase from '../Base/StrategyBase';
import ProjectionStrategyInterface from '../Interfaces/ProjectionStrategyInterface';

/**
 * Projection strategy that loops continuously through the slides, with the first slide following the last one. Slide
 * indices are unbounded (virtual), and offsets where no real slides exist are projected by emulating the presence of
 * real slide HTML elements at them, dynamically adjusting their presentation position using CSS transforms without
 * duplicating their DOM elements.
 *
 * @since 0.1.0
 */
export default class LoopProjectionStrategy extends StrategyBase implements ProjectionStrategyInterface {
    /**
     * Represents the direction coefficient at the time of the last projection, used for record-keeping purposes.
     *
     * @since 0.2.1
     */
    private lastCoefficient: number | null = null;

    /**
     * Represents the last offset projected by this strategy, used for record-keeping purposes.
     *
     * @since 0.1.0
     */
    private lastOffset: number = 0;

    /**
     * Represents the slide length at the time of the last projection, used for record-keeping purposes.
     *
     * @since 0.2.1
     */
    private lastSlideLength: number = 0;

    /**
     * Represents the active slides at the time of the last projection, used for record-keeping purposes.
     *
     * @since 0.2.1
     */
    private lastSlides: Slide[] = [];

    project(offset: number): void {
        const { projector } = this;
        const isHorizontal = this.projector.getRuntime().getIsHorizontal();

        // Make sure that all non-active slides are reset to an offset of 0, in order to have them prepared in case they
        // become active again.
        projector
            .getSlides(false)
            .filter((slide) => !slide.getIsActive())
            .forEach((slide) => slide.setOffset(0, isHorizontal));

        const slides = projector.getSlides();

        if (slides.length === 0) {
            return;
        }

        const coefficient = this.projector.getRuntime().getDirectionCoefficient();

        this.resetStaleOffsets();

        const isForward = offset * coefficient > this.lastOffset * coefficient;
        const targetIndex = this.getIndex(offset, isForward, true);

        if (Number.isNaN(targetIndex)) {
            // This can happen only when (unexpectedly) slides' length is 0.
            // In this case, avoid doing any further processing and early exit.
            return;
        }

        const virtualTargetIndex = this.getIndex(offset, isForward, false);
        const realOffset = targetIndex * projector.getSlideLength();
        const virtualOffset = virtualTargetIndex * projector.getSlideLength();
        const finalOffset = (realOffset - virtualOffset) * coefficient;

        slides[targetIndex].setOffset(finalOffset, this.projector.getRuntime().getIsHorizontal());
        projector.setOffset(offset);

        this.lastOffset = offset;
    }

    resolveSlideIndex(activeSlideIndex: number): number {
        const slideCount = this.projector.getSlides().length;

        if (slideCount === 0) {
            return activeSlideIndex;
        }

        // Slide indices of this strategy are unbounded (virtual), as every slide recurs every slideCount indices. Of
        // all the indices that display the requested slide, pick the one closest to the current slide index, so as to
        // avoid traversing more slides than necessary (e.g. rewinding to the in-bound index after having looped).
        const currentIndex = this.projector.getCurrentSlideIndex();
        const candidate = currentIndex - modulo(currentIndex, slideCount) + modulo(activeSlideIndex, slideCount);

        return [candidate, candidate - slideCount, candidate + slideCount].reduce((closest, index) =>
            Math.abs(index - currentIndex) < Math.abs(closest - currentIndex) ? index : closest,
        );
    }

    switch(slideIndex: number): void {
        const { projector } = this;
        const coefficient = projector.getRuntime().getDirectionCoefficient();

        // Ensure there are enough slides to enable a projection.
        if (projector.getSlides().length > 1) {
            this.placeSlidesAlongSwitch(slideIndex);
            projector.project(slideIndex * projector.getSlideLength() * coefficient, false);
        }

        // Always invoke the projector to set the current slide in order for it to perform any necessary updates.
        // These updates become crucial when the active slides have altered since the last invocation of this function.
        projector.setCurrentSlide(slideIndex);
    }

    /**
     * Computes the index of a slide corresponding to a given offset. The offset could be 'virtual', signifying it
     * doesn't exist due to the space occupied by the real HTML slide elements in their natural position. Nonetheless,
     * it represents an offset where the slide indicated by the index will be visible once appropriately projected.
     *
     * @since 0.1.0
     * @param offset - The offset value to calculate the index for.
     * @param isForwardMovement - A flag indicating if the movement or projection is in the forward direction.
     * @param isReal - A flag indicating if the returned index represents a real or virtual index.
     * @returns The computed index value.
     */
    private getIndex(offset: number, isForwardMovement: boolean, isReal: boolean): number {
        const coveredOffset = offset * this.projector.getRuntime().getDirectionCoefficient();
        const coveredSlideCount = coveredOffset / this.projector.getSlideLength();
        const slideCount = this.projector.getSlides().length;
        const virtualIndex = isForwardMovement ? Math.ceil(coveredSlideCount) : Math.floor(coveredSlideCount);

        return isReal ? modulo(virtualIndex, slideCount) : virtualIndex;
    }

    /**
     * Places a slide at every virtual position that a switch to the given slide index passes, from the current slide
     * index to the target one, so that no position of the transition is left empty. Only the slide that the projection
     * ends at is placed otherwise, which suffices for a switch to a neighboring slide. At most as many positions as
     * there are slides are placed, ending at the target, as every slide can occupy one position at a time.
     *
     * @since 0.2.1
     * @param targetIndex - The virtual index of the slide to switch to.
     */
    private placeSlidesAlongSwitch(targetIndex: number): void {
        const { projector } = this;
        const slides = projector.getSlides();
        const isHorizontal = projector.getRuntime().getIsHorizontal();
        const coefficient = projector.getRuntime().getDirectionCoefficient();
        const slideLength = projector.getSlideLength();
        const currentIndex = projector.getCurrentSlideIndex();
        const step = currentIndex > targetIndex ? 1 : -1;
        const count = Math.min(Math.abs(currentIndex - targetIndex) + 1, slides.length);

        // Place the offsets only after the stale ones have been reset, so that the reset cannot undo them.
        this.resetStaleOffsets();

        for (let position = 0, index = targetIndex; position < count; position += 1, index += step) {
            const realIndex = modulo(index, slides.length);

            slides[realIndex].setOffset((realIndex - index) * slideLength * coefficient, isHorizontal);
        }
    }

    /**
     * Resets the offsets of all active slides if they are no longer valid, i.e. if the active slides, the text
     * direction or the slide length have changed since the offsets were last set.
     *
     * The offsets of slides positioned by previous projections are only valid for the same active slides, text
     * direction and slide length, as the slide displayed at each virtual position (and its offset's sign and size)
     * depends on them. If any has changed (e.g. a slide has been added, removed, shown or hidden, the direction has
     * flipped, or the slider has been resized), all offsets are reset, so that no slide remains at a stale virtual
     * position (e.g. overlapping the slide about to be projected).
     *
     * @since 0.2.1
     */
    private resetStaleOffsets(): void {
        const { projector } = this;
        const slides = projector.getSlides();
        const isHorizontal = projector.getRuntime().getIsHorizontal();
        const coefficient = projector.getRuntime().getDirectionCoefficient();
        const slideLength = projector.getSlideLength();

        if (
            coefficient !== this.lastCoefficient ||
            slideLength !== this.lastSlideLength ||
            slides.length !== this.lastSlides.length ||
            slides.some((slide, index) => slide !== this.lastSlides[index])
        ) {
            slides.forEach((slide) => slide.setOffset(0, isHorizontal));
            this.lastCoefficient = coefficient;
            this.lastSlideLength = slideLength;
            this.lastSlides = slides;
        }
    }
}
