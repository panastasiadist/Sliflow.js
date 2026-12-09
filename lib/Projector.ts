import Slide from './Slide';
import BusEvent from './Enums/BusEvent';
import modulo from './Utilities/modulo';
import getContentBoxLength from './Utilities/getContentBoxLength';
import BusInterface from './Interfaces/BusInterface';
import RuntimeInterface from './Interfaces/RuntimeInterface';
import ProjectorInterface from './Interfaces/ProjectorInterface';
import SchedulerInterface from './Interfaces/SchedulerInterface';
import ProjectionStrategyInterface from './Interfaces/ProjectionStrategyInterface';

/**
 * This class provides functionality for managing a collection of slides and directing slide transitions.
 *
 * @since 0.1.0
 */
export default class Projector implements ProjectorInterface {
    /**
     * @since 0.1.0
     */
    private currentOffset: number = 0;

    /**
     * @since 0.1.0
     */
    private currentSlideIndex: number = 0;

    /**
     * Indicates whether the projector has been destroyed.
     *
     * @since 0.2.1
     */
    private isDestroyed: boolean = false;

    /**
     * @since 0.1.0
     */
    private offsetIntervalInPixels: number = 0;

    /**
     * @since 0.1.0
     */
    private projectionStrategy: ProjectionStrategyInterface;

    /**
     * @since 0.1.0
     */
    private readonly projectorElement: HTMLElement;

    /**
     * @since 0.1.0
     */
    private slideLength: number = 0;

    /**
     * @since 0.1.0
     */
    private slides: Slide[] = [];

    /**
     * @since 0.1.0
     */
    private readonly stageElement: HTMLElement;

    /**
     * The number of transitions (e.g. slide switches or swipe gestures) that are currently in progress.
     *
     * @since 0.2.1
     */
    private transitionCount: number = 0;

    /**
     * Constructor for this class.
     * It populates the instance with slides, sets their dimensions, and initializes necessary elements.
     *
     * @param runtime - An instance of RuntimeInterface.
     * @param bus - An instance of BusInterface.
     * @param scheduler - An instance of SchedulerInterface, which applies the changes to the HTML elements (since
     * 0.2.1).
     * @throws Error if a projector element is not found in the provided slider element.
     */
    constructor(
        private readonly runtime: RuntimeInterface,
        private readonly bus: BusInterface,
        private readonly scheduler: SchedulerInterface,
    ) {
        const projectorElement = runtime.getSliderElement().querySelector('.sliflow-projector') as HTMLElement | null;

        if (!projectorElement) {
            throw new Error('A projector element is required');
        }

        this.projectorElement = projectorElement;

        let stageElement = this.projectorElement.querySelector('.sliflow-stage') as HTMLElement | null;

        if (!stageElement) {
            stageElement = projectorElement;
        }

        this.stageElement = stageElement;

        this.setSlides();
        this.setDimensions();
    }

    destroy(): void {
        const { style } = this.projectorElement;

        this.isDestroyed = true;

        // Take the place of any offset that waits to be applied, so that none is applied once the projector is
        // destroyed.
        this.scheduler.scheduleWrite(() => {
            style.transform = '';
        }, this.projectorElement);

        this.slides.forEach((slide) => slide.reset());
    }

    finishTransition(): void {
        // A transition that was never started can't be finished, so the count never goes below zero.
        if (this.transitionCount === 0) {
            return;
        }

        this.transitionCount -= 1;

        // Overlapping transitions are reported as one, which finishes once all of them have finished.
        if (this.transitionCount === 0) {
            this.bus.notify(BusEvent.TRANSITIONING_FINISHED);
        }
    }

    getCurrentOffset(): number {
        return this.currentOffset;
    }

    getCurrentSlideIndex(): number {
        return this.currentSlideIndex;
    }

    getOffsetInterval(): number {
        return this.offsetIntervalInPixels;
    }

    getProjectorElement(): HTMLElement {
        return this.projectorElement;
    }

    getRuntime(): RuntimeInterface {
        return this.runtime;
    }

    getSlideLength(): number {
        return this.slideLength;
    }

    getSlides(activeOnly = true): Slide[] {
        return activeOnly ? this.slides.filter((slide) => slide.getIsActive()) : this.slides;
    }

    getStageElement(): HTMLElement {
        return this.stageElement;
    }

    project(offset: number, shift: boolean): void {
        const targetOffset = offset + (shift ? this.currentOffset : 0);
        this.projectionStrategy.project(targetOffset);
    }

    realign(): void {
        const coefficient = this.getRuntime().getDirectionCoefficient();

        // Realigning isn't a slide transition, hence it must not be animated, which would otherwise slide the current
        // slide back into place from its misaligned position.
        this.withoutTransition(() => this.project(this.currentSlideIndex * this.slideLength * coefficient, false));
    }

    setCurrentSlide(slideIndex: number): void {
        const activeSlides = this.getSlides();
        const activeSlideIndex = modulo(slideIndex, activeSlides.length);

        this.currentSlideIndex = slideIndex;

        activeSlides.forEach((slide, index) => {
            slide.setCurrentPosition(index - activeSlideIndex);
        });

        this.bus.notify(BusEvent.CURRENT_SLIDE_SET);
    }

    setDimensions(): void {
        const isHorizontal = this.getRuntime().getIsHorizontal();

        // The projector element is the viewing area of the slider, hence each slide should be exactly as long as the
        // projector's content box. Measuring it (rather than the slider element's bounding rectangle) excludes the
        // slider's padding and border and any other elements laid out next to the projector, and is not affected by
        // CSS transforms applied to the slider or its ancestors.
        this.slideLength = getContentBoxLength(this.projectorElement, isHorizontal);
        this.offsetIntervalInPixels = this.slideLength * (this.getSlides().length - 1);
        this.slides.forEach((slide) => slide.setLength(this.slideLength, isHorizontal));
    }

    setOffset(offset: number): void {
        const { style } = this.projectorElement;
        const isHorizontal = this.getRuntime().getIsHorizontal();

        this.currentOffset = offset;

        // Of the offsets that are set within a frame, only the last one needs to be applied.
        this.scheduler.scheduleWrite(() => {
            style.transform = isHorizontal ? `translateX(${offset}px)` : `translateY(${offset}px)`;
        }, this.projectorElement);
    }

    setProjectionStrategy(projectionStrategy: ProjectionStrategyInterface): void {
        this.projectionStrategy = projectionStrategy;
    }

    setSlides(): void {
        const map = new Map<HTMLElement, Slide>();

        this.slides.forEach((slide) => {
            map.set(slide.getElement(), slide);
        });

        const slides: Slide[] = [];

        this.stageElement.querySelectorAll('.sliflow-slide').forEach((element) => {
            const slide = map.get(element as HTMLElement);
            slides.push(slide || new Slide(element as HTMLElement, this.scheduler));
        });

        this.slides = slides;

        this.slides.forEach((slide) => {
            slide.setIsActive();
        });
    }

    startTransition(): void {
        this.transitionCount += 1;

        // Overlapping transitions are reported as one, which starts along with the first of them.
        if (this.transitionCount === 1) {
            this.bus.notify(BusEvent.TRANSITIONING_STARTED);
        }
    }

    switch(targetSlide: number | string): void {
        const targetIndex = this.resolveTargetIndex(targetSlide);

        if (targetIndex === null) {
            return;
        }

        // The steps are performed in subsequent frames, by which time the projector may be destroyed. A step that
        // is requested during a frame (e.g. by a bus event listener) starts in that frame.
        const performStep = (step: () => void) => () => {
            if (!this.isDestroyed) {
                step();
            }
        };

        this.scheduler.scheduleWrite(
            performStep(() => {
                this.startTransition();

                this.scheduler.scheduleDeferredWrite(
                    performStep(() => {
                        this.projectionStrategy.switch(targetIndex);

                        this.scheduler.scheduleDeferredWrite(performStep(() => this.finishTransition()));
                    }),
                );
            }),
        );
    }

    switchInstantly(targetSlide: number | string): void {
        const targetIndex = this.resolveTargetIndex(targetSlide);

        if (targetIndex === null) {
            return;
        }

        this.withoutTransition(() => this.projectionStrategy.switch(targetIndex));
    }

    /**
     * Determines the slide index that a switch target leads to.
     *
     * @since 0.2.1
     * @param targetSlide - The target slide, either absolute or relative to the current one (e.g. '+1').
     * @returns The slide index, or null if the target is invalid.
     */
    private resolveTargetIndex(targetSlide: number | string): number | null {
        if (this.isDestroyed) {
            return null;
        }

        const matches = targetSlide.toString().match(/^([-+]?)(\d+)$/) as RegExpMatchArray | null;

        if (matches === null) {
            return null;
        }

        const sign = matches[1];
        const index = parseInt(matches[2], 10);

        if (sign === '+') {
            return this.getCurrentSlideIndex() + index;
        }

        if (sign === '-') {
            return this.getCurrentSlideIndex() - index;
        }

        // An absolute target denotes an active slide. Let the projection strategy determine the slide index that
        // displays it (e.g. a looping slider shouldn't rewind to the in-bound index of the slide).
        return this.projectionStrategy.resolveSlideIndex(index);
    }

    /**
     * Performs a change of the projector element's offset without it being animated by any CSS transition of the
     * element (e.g. one set by a transition utility class).
     *
     * @since 0.2.1
     * @param change - The function that changes the offset.
     */
    private withoutTransition(change: () => void): void {
        const { style } = this.projectorElement;
        const transition = style.getPropertyValue('transition');
        const transitionPriority = style.getPropertyPriority('transition');

        // The inline declaration with the "important" priority prevails over any other declaration.
        style.setProperty('transition', 'none', 'important');

        change();

        // Apply the changes that the scheduler holds back (e.g. the offset that the change has set), so that they take
        // place while transitions are disabled.
        this.scheduler.flushSync();

        // Have the browser compute the projector element's style, so that the new transform is applied while
        // transitions are disabled. Otherwise, the style change would only be evaluated after the original transition
        // is restored, and would be animated after all.
        window.getComputedStyle(this.projectorElement).getPropertyValue('transform');

        // Restore the inline transition the projector element had before, if any.
        if (transition) {
            style.setProperty('transition', transition, transitionPriority);
        } else {
            style.removeProperty('transition');
        }
    }
}
