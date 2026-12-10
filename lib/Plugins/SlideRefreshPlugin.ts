import BusEvent from '../Enums/BusEvent';
import PluginBase from '../Base/PluginBase';
import isClassAttributeChanged from '../Utilities/isClassAttributeChanged';
import isStyleAttributeChanged from '../Utilities/isStyleAttributeChanged';

/**
 * Plugin that observes the slider's HTML for any slide modifications and prompts the Projector to consider them.
 *
 * @since 0.1.0
 */
export default class SlideRefreshPlugin extends PluginBase {
    /**
     * Stores mappings of HTMLElement to MutationObserver objects used for bookkeeping purposes.
     *
     * @since 0.1.0
     */
    private elementToMutationObserver = new Map<HTMLElement, MutationObserver>();

    /**
     * Indicates whether a projection operation is currently happening.
     *
     * @since 0.1.0
     */
    private projecting = false;

    /**
     * Indicates whether a refresh has been requested while a projection operation was happening, in which case it is
     * carried out once the projection operation finishes.
     *
     * @since 0.2.1
     */
    private refreshPending = false;

    init(): void {
        this.bus.subscribe(BusEvent.TRANSITIONING_STARTED, () => {
            this.projecting = true;
        });

        this.bus.subscribe(BusEvent.TRANSITIONING_FINISHED, () => {
            this.projecting = false;

            // Carry out any refresh that was deferred while projecting.
            if (this.refreshPending) {
                this.refresh();
            }
        });

        // Set up attribute mutation observation for all slides.
        this.projector.getSlides(false).forEach((slide) => {
            this.setSlideObservation(slide.getElement(), true);
        });

        // Respond to document / viewport resize events (like CSS adjustments, e.g. media queries showing or hiding
        // slides). The initial callback, invoked due to the observe() function of the ResizeObserver, is handled as
        // well, in order to take into account any such changes that have occurred since the slides were determined.
        const observer1 = new ResizeObserver(() => this.refresh());
        observer1.observe(document.documentElement);

        // Observe the projector element for any additions or removals of slides.
        const observer2 = new MutationObserver((records) => this.handleProjectorMutations(records));
        observer2.observe(this.projector.getProjectorElement(), { childList: true });

        this.addCleanup(() => {
            observer1.disconnect();
            observer2.disconnect();
            this.elementToMutationObserver.forEach((observer) => observer.disconnect());
            this.elementToMutationObserver.clear();
        });
    }

    /**
     * Deals with any additions or removals of slides, automatically enabling or disabling their attribute observation.
     * Calls the Projector to consider the new or removed slides.
     *
     * @since 0.1.0
     * @param records - The array of mutation records.
     */
    private handleProjectorMutations(records: MutationRecord[]): void {
        const childListRecords = records.filter((record) => record.type === 'childList');

        // The observation of the added or removed elements is always kept up to date, even while projecting, so that
        // no element remains unobserved (or observed after its removal). Only the refresh itself may be deferred.
        childListRecords.forEach((record) => {
            Array.from(record.addedNodes).forEach((node) => this.setSlideObservation(node, true));
            Array.from(record.removedNodes).forEach((node) => this.setSlideObservation(node, false));
        });

        this.refresh();

        this.bus.notify(BusEvent.SLIDES_UPDATED);
    }

    /**
     * Processes a slide's attribute mutation event, reviews the event data, and determines whether the Projector should
     * refresh its state for the slides.
     *
     * @since 0.1.0
     * @param records - The array of mutation records.
     */
    private handleSlideMutations(records: MutationRecord[]): void {
        const attributeRecords = records.filter((record) => record.type === 'attributes');
        const classRecord = attributeRecords.find((record) => record.attributeName === 'class');
        const styleRecord = attributeRecords.find((record) => record.attributeName === 'style');

        // Any change of the hidden attribute may show or hide the slide. Refreshing has no further effect if it hasn't.
        const hasHiddenRecord = attributeRecords.some((record) => record.attributeName === 'hidden');

        if (
            hasHiddenRecord ||
            (classRecord && isClassAttributeChanged(classRecord)) ||
            (styleRecord && isStyleAttributeChanged(styleRecord, ['display']))
        ) {
            this.refresh();
        }
    }

    /**
     * Invoked when a slide is added, removed, or updated, and prompts the Projector to perform the necessary operations
     * to incorporate these changes, as long as they have changed the set of active slides.
     *
     * @since 0.1.0
     */
    private refresh(): void {
        // Don't request the Projector to carry out slide-related operations (which may impact performance or lead to
        // infinite function call recursion) while it's in the middle of a projection procedure. Instead, defer the
        // refresh until the projection procedure finishes, so that no change is lost.
        if (this.projecting) {
            this.refreshPending = true;
            return;
        }

        this.refreshPending = false;

        const previousSlides = [...this.projector.getSlides()];

        this.projector.setSlides();

        const slides = this.projector.getSlides();

        // Proceed only if the set of active slides has actually changed. Otherwise, there is nothing to take into
        // account, and switching would be redundant at best (e.g. on every document resize). At worst, it would
        // override a pending switch.
        if (
            slides.length === previousSlides.length &&
            slides.every((slide, index) => slide === previousSlides[index])
        ) {
            return;
        }

        if (slides.length === 0) {
            return;
        }

        this.projector.setDimensions();

        // Apply the new dimensions before the browser repaints, as this may take place in a callback of an observer,
        // after the animation frame callbacks of the frame have run. The switch below still takes place in a frame.
        this.scheduler.flushSync();

        let index = this.projector.getSlides().findIndex((slide) => slide.getIsCurrent());

        // It's possible that index equals -1 when no "current" slide is found among the active slides. For instance,
        // this can happen when all slides are non-active upon initial slider load, before at least one of them becoming
        // active. If so, default to the first available active slide (index = 0).
        if (index < 0 || index >= this.projector.getSlides().length) {
            index = 0;
        }

        this.projector.switch(index);
    }

    /**
     * Enables or disables the observation of slide HTML elements for attribute changes that could necessitate a refresh
     * of the Projector's slide information. Nodes other than elements (e.g. text nodes) are ignored.
     *
     * @since 0.1.0
     * @param node - The node to observe.
     * @param shouldBeObserved - Indicates whether observation should be enabled or disabled.
     */
    private setSlideObservation(node: Node, shouldBeObserved: boolean): void {
        if (node.nodeType !== Node.ELEMENT_NODE) {
            return;
        }

        const element = node as HTMLElement;

        // Stop any existing observation first, so that an element is never observed more than once (e.g. when it is
        // reported as added again). Elements that have never been observed are disregarded.
        this.elementToMutationObserver.get(element)?.disconnect();
        this.elementToMutationObserver.delete(element);

        if (!shouldBeObserved) {
            return;
        }

        const observer = new MutationObserver((records) => this.handleSlideMutations(records));

        observer.observe(element, {
            attributes: true,
            attributeOldValue: true,
            attributeFilter: ['class', 'hidden', 'style'],
        });

        this.elementToMutationObserver.set(element, observer);
    }
}
