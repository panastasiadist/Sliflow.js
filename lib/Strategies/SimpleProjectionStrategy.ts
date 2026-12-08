import StrategyBase from '../Base/StrategyBase';
import ProjectionStrategyInterface from '../Interfaces/ProjectionStrategyInterface';

/**
 * Projection strategy that stops at the first and last slides. Slide indices beyond them are clamped to the first or
 * last slide, and only offsets where real slides are present are projected.
 *
 * @since 0.1.0
 */
export default class SimpleProjectionStrategy extends StrategyBase implements ProjectionStrategyInterface {
    project(offset: number): void {
        const { projector } = this;
        const isRTL = projector.getRuntime().getIsRTL();
        const isHorizontal = projector.getRuntime().getIsHorizontal();
        const maxOffset = isRTL && isHorizontal ? projector.getOffsetInterval() : 0;
        const minOffset = isRTL && isHorizontal ? 0 : projector.getOffsetInterval() * -1;

        if (offset < minOffset || offset > maxOffset) {
            return;
        }

        projector.setOffset(offset);
    }

    // Slide indices of this strategy are always in-bound, i.e. they coincide with the active slide indices.
    // eslint-disable-next-line class-methods-use-this
    resolveSlideIndex(activeSlideIndex: number): number {
        return activeSlideIndex;
    }

    switch(slideIndex: number): void {
        const { projector } = this;
        const finalSlideIndex = this.getInBoundSlideIndex(slideIndex);
        const coefficient = projector.getRuntime().getDirectionCoefficient();

        projector.project(finalSlideIndex * projector.getSlideLength() * coefficient, false);
        projector.setCurrentSlide(finalSlideIndex);
        projector.setCurrentSlideIndex(finalSlideIndex);
    }

    /**
     * Translates a slide index that may be out of bounds into the index of an existing slide, by clamping it to the
     * first or last slide.
     *
     * @since 0.3.0
     * @param slideIndex - The slide index to translate.
     * @returns The index of an existing slide.
     */
    protected getInBoundSlideIndex(slideIndex: number): number {
        const slideCount = this.projector.getSlides().length;

        if (slideIndex < 0) {
            return 0;
        }

        if (slideIndex >= slideCount) {
            return slideCount - 1;
        }

        return slideIndex;
    }
}
