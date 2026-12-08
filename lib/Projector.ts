import Slide from './Slide';
import BusEvent from './Enums/BusEvent';
import modulo from './Utilities/modulo';
import getContentBoxLength from './Utilities/getContentBoxLength';
import BusInterface from './Interfaces/BusInterface';
import RuntimeInterface from './Interfaces/RuntimeInterface';
import executeUIFunctions from './Utilities/executeUIFunctions';
import ProjectorInterface from './Interfaces/ProjectorInterface';
import SwitchingStrategyInterface from './Interfaces/SwitchingStrategyInterface';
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
    private sliderElement: HTMLElement;

    /**
     * @since 0.1.0
     */
    private slides: Slide[] = [];

    /**
     * @since 0.1.0
     */
    private readonly stageElement: HTMLElement;

    /**
     * @since 0.1.0
     */
    private switchingStrategy: SwitchingStrategyInterface;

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
     * @throws Error if a projector element is not found in the provided slider element.
     */
    constructor(
        private readonly runtime: RuntimeInterface,
        private readonly bus: BusInterface,
    ) {
        this.sliderElement = runtime.getSliderElement();

        const projectorElement = this.sliderElement.querySelector('.sliflow-projector') as HTMLElement | null;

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
        const { style } = this.projectorElement;
        const transition = style.getPropertyValue('transition');
        const transitionPriority = style.getPropertyPriority('transition');

        // Realigning isn't a slide transition, hence it must not be animated by any CSS transition of the projector
        // element (e.g. one set by a transition utility class), which would otherwise slide the current slide back into
        // place from its misaligned position. The inline declaration with the "important" priority prevails over any
        // other declaration.
        style.setProperty('transition', 'none', 'important');

        this.project(this.currentSlideIndex * this.slideLength * coefficient, false);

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

    setCurrentSlide(slideIndex: number): void {
        const targetSlideIndex = modulo(slideIndex, this.getSlides().length);
        const activeSlides = this.getSlides();

        [...new Array(activeSlides.length).keys()].forEach((index) => {
            activeSlides[index].setCurrentPosition(index - targetSlideIndex);
        });

        this.bus.notify(BusEvent.CURRENT_SLIDE_SET);
    }

    setCurrentSlideIndex(slideIndex: number): void {
        this.currentSlideIndex = slideIndex;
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
        this.currentOffset = offset;
        this.projectorElement.style.transform = this.getRuntime().getIsHorizontal()
            ? `translateX(${offset}px)`
            : `translateY(${offset}px)`;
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
            slides.push(slide || new Slide(element as HTMLElement));
        });

        this.slides = slides;

        this.slides.forEach((slide) => {
            slide.setIsActive();
        });
    }

    setSwitchingStrategy(switchingStrategy: SwitchingStrategyInterface): void {
        this.switchingStrategy = switchingStrategy;
    }

    startTransition(): void {
        this.transitionCount += 1;

        // Overlapping transitions are reported as one, which starts along with the first of them.
        if (this.transitionCount === 1) {
            this.bus.notify(BusEvent.TRANSITIONING_STARTED);
        }
    }

    switch(targetSlide: number | string): void {
        const matches = targetSlide.toString().match(/^([-+]?)(\d+)$/) as RegExpMatchArray | null;

        if (matches === null) {
            return;
        }

        const sign = matches[1];
        const index = parseInt(matches[2], 10);
        let targetIndex = this.getCurrentSlideIndex();

        if (sign === '+') {
            targetIndex += index;
        } else if (sign === '-') {
            targetIndex -= index;
        } else {
            // An absolute target denotes an active slide. Let the switching strategy determine the slide index that
            // displays it (e.g. a looping slider shouldn't rewind to the in-bound index of the slide).
            targetIndex = this.switchingStrategy.resolveSlideIndex(index);
        }

        executeUIFunctions([
            () => this.startTransition(),
            () => this.switchingStrategy.switch(targetIndex),
            () => this.finishTransition(),
        ]);
    }
}
