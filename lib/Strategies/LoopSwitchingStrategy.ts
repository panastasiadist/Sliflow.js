import modulo from '../Utilities/modulo';
import StrategyBase from '../Base/StrategyBase';
import SwitchingStrategyInterface from '../Interfaces/SwitchingStrategyInterface';

/**
 * A slide-switching strategy that accommodates continuous loop-based transitions between slides.
 *
 * @since 0.1.0
 */
export default class LoopSwitchingStrategy extends StrategyBase implements SwitchingStrategyInterface {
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

    switch(targetIndex: number): void {
        const { projector } = this;
        const coefficient = projector.getRuntime().getDirectionCoefficient();

        // Ensure there are enough slides to enable a projection.
        if (projector.getSlides().length > 1) {
            projector.project(targetIndex * projector.getSlideLength() * coefficient, false);
        }

        // Always invoke the projector to set the targetIndex in order for it to perform any necessary updates.
        // These updates become crucial when the active slides have altered since the last invocation of this function.
        projector.setCurrentSlide(targetIndex);
        projector.setCurrentSlideIndex(targetIndex);
    }
}
