import modulo from '../Utilities/modulo';
import SimpleProjectionStrategy from './SimpleProjectionStrategy';

/**
 * Projection strategy that "jumps" back to the first slide after the last one, and to the last slide before the first
 * one, rather than looping. Slide indices beyond the first and last slides wrap around, and only offsets where real
 * slides are present are projected.
 *
 * @since 0.2.1
 */
export default class RewindProjectionStrategy extends SimpleProjectionStrategy {
    protected getInBoundSlideIndex(slideIndex: number): number {
        return modulo(slideIndex, this.projector.getSlides().length);
    }
}
