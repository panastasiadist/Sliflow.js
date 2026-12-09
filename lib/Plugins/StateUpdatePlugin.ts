import BusEvent from '../Enums/BusEvent';
import HtmlClass from '../Enums/HtmlClass';
import PluginBase from '../Base/PluginBase';
import Slide from '../Slide';

/**
 * Generates a CSS class name based on the position of a slide relative to the current slide.
 *
 * @since 0.1.0
 *
 * @param position - The position to generate a class name for. A positive number signifies a slide positioned after the
 * current one, while a negative number indicates a slide before the current one. The position value denotes the
 * distance (in terms of slides) between the slide occupying the position and the current slide, hence the current slide
 * always has a position of 0.
 *
 * @returns The class name for the given position. The class name is generated from the position's absolute value,
 * prefixed with "current" and suffixed with "-p" for negative positions (backward) or "-n" for positive positions
 * (forward).
 */
function generatePositionClass(position: number): string {
    const absIndex = Math.abs(position);
    let relativeClass = HtmlClass.CURRENT.toString();

    if (position < 0) {
        relativeClass += `-p${absIndex}`;
    } else if (position > 0) {
        relativeClass += `-n${absIndex}`;
    }

    return relativeClass;
}

interface Indicator {
    element: HTMLElement;
    slideIndex: number;
}

/**
 * Plugin that refreshes the classes in the slider's DOM to match various states.
 *
 * @since 0.1.0
 */
export default class StateUpdatePlugin extends PluginBase {
    /**
     * Holds the index of the last current slide, relatively to the active slides.
     *
     * @since 0.1.0
     */
    private lastCurrentSlideIndex = -1;

    /**
     * Holds the active slides, in their order, as of the last update of their classes.
     *
     * @since 0.2.1
     */
    private lastSlides: Slide[] = [];

    init(): void {
        const element = this.runtime.getSliderElement();

        const listeners: [BusEvent, () => void][] = [
            [
                BusEvent.TRANSITIONING_STARTED,
                () => this.scheduler.scheduleWrite(() => element.classList.add(HtmlClass.TRANSITIONING)),
            ],
            [
                BusEvent.TRANSITIONING_FINISHED,
                () => this.scheduler.scheduleWrite(() => element.classList.remove(HtmlClass.TRANSITIONING)),
            ],
            [BusEvent.SLIDER_READY, () => this.scheduler.scheduleWrite(() => element.classList.add(HtmlClass.READY))],
            [BusEvent.CURRENT_SLIDE_SET, () => this.handleCurrentSlideSetEvent()],
        ];

        this.addCleanup(() => {
            const positionedElements = this.getElementsWithPossiblePositionClasses(this.getIndicators());

            // Scheduled after any update that is still waiting, so that the update cannot add classes back.
            this.scheduler.scheduleWrite(() => {
                element.classList.remove(HtmlClass.READY, HtmlClass.START, HtmlClass.END, HtmlClass.TRANSITIONING);
                this.removePositionClasses(positionedElements);
            });
        });

        listeners.forEach((item) => {
            this.bus.subscribe(item[0], () => {
                this.performStateUpdate(item[1]);
            });
        });
    }

    /**
     * Retrieves the elements that may have position classes: all slides, active and inactive, and the given indicators.
     *
     * @since 0.2.1
     * @param indicators - The indicators whose elements to include.
     * @returns The elements of the slides and of the indicators.
     */
    private getElementsWithPossiblePositionClasses(indicators: Indicator[]): HTMLElement[] {
        return [
            ...this.projector.getSlides(false).map((slide) => slide.getElement()),
            ...indicators.map((indicator) => indicator.element),
        ];
    }

    /**
     * Retrieves an array of objects that contain details about the indicator elements found within the Slider's DOM.
     * Indicators without a valid slide index are disregarded.
     *
     * @since 0.1.0
     * @returns - An array of Indicator objects representing the indicator HTML elements, active and inactive.
     */
    private getIndicators(): Indicator[] {
        const elements: HTMLElement[] = Array.from(
            this.runtime.getSliderElement().querySelectorAll('[data-sliflow-slide-indicator]'),
        );

        return elements
            .map((element) => ({
                element,
                slideIndex: Number.parseInt(element.getAttribute('data-sliflow-slide-indicator') || '-1', 10),
            }))
            .filter((indicator) => indicator.slideIndex > -1);
    }

    /**
     * Updates the slider's HTML elements with state classes.
     * Called when an attempt to change the current slide is made or when there are slide changes in general.
     *
     * @since 0.1.0
     */
    private handleCurrentSlideSetEvent(): void {
        const slides = this.projector.getSlides();
        const index = slides.findIndex((slide) => slide.getIsCurrent());

        // Consider the following essential cases:
        // - A current slide is set for the initial time (index < 0)
        // - A new current slide is set (based on index)
        // - A change of the active slides or of their order. The slide count alone doesn't reveal all of these, e.g.
        //   slides replaced by as many new ones.
        // Exit early unless at least one of the mentioned conditions is met.
        const areSameSlides =
            slides.length === this.lastSlides.length &&
            slides.every((slide, slideIndex) => slide === this.lastSlides[slideIndex]);

        if (index < 0 || (this.lastCurrentSlideIndex === index && areSameSlides)) {
            return;
        }

        // Store for later reference.
        this.lastCurrentSlideIndex = index;
        this.lastSlides = slides;

        const indicators = this.getIndicators();
        const lastIndex = slides.length - 1;
        const sliderElement = this.runtime.getSliderElement();

        // Do all the reading first, so that the browser computes the styles once, as the changes below are applied
        // together in the next frame. Reading after changing classes would make it compute them on the spot.
        const candidateElements = this.getElementsWithPossiblePositionClasses(indicators);
        const markedItems = [
            ...slides.map((slide, slideIndex) => ({ element: slide.getElement(), slideIndex })),
            ...indicators.filter((indicator) => window.getComputedStyle(indicator.element).display !== 'none'),
        ];

        this.scheduler.scheduleWrite(() => {
            // Reset the position classes of all slides and indicators, active and inactive, as they are re-set below.
            this.removePositionClasses(candidateElements);

            // Mark the active slides and indicators with classes reflecting their relation to the current slide.
            markedItems.forEach(({ element, slideIndex }) => {
                element.classList.add(generatePositionClass(slideIndex - index));
                element.classList.toggle(HtmlClass.FIRST, slideIndex === 0);
                element.classList.toggle(HtmlClass.LAST, slideIndex === lastIndex);
            });

            sliderElement.classList.toggle(HtmlClass.START, index === 0);
            sliderElement.classList.toggle(HtmlClass.END, index === lastIndex);
        });
    }

    /**
     * Performs a state update by executing the given function and notifying the bus events.
     *
     * @since 0.1.0
     * @param fn - The function to be executed during the state update.
     */
    private performStateUpdate(fn: () => void): void {
        this.bus.notify(BusEvent.STATE_UPDATE_STARTED);
        fn();
        this.bus.notify(BusEvent.STATE_UPDATE_FINISHED);
    }

    /**
     * Removes the position classes (current, first and last) of the given elements.
     *
     * @since 0.2.1
     * @param elements - The elements whose position classes to remove.
     */
    private removePositionClasses(elements: HTMLElement[]): void {
        elements.forEach((element) => {
            Array.from(element.classList)
                .filter(
                    (className) =>
                        className.startsWith(HtmlClass.CURRENT) ||
                        className === HtmlClass.FIRST ||
                        className === HtmlClass.LAST,
                )
                .forEach((className) => element.classList.remove(className));
        });
    }
}
