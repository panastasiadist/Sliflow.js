import PluginBase from '../Base/PluginBase';
import getContentBoxLength from '../Utilities/getContentBoxLength';

/**
 * Plugin that allows the Projector to become informed, should any change in the dimensions of the slider arise.
 *
 * @since 0.1.0
 */
export default class ResizeRefreshPlugin extends PluginBase {
    init(): void {
        // Observe the projector element, as it is the one measured to determine the length of the slides. Its size
        // changes whenever the slider's size does, but also when elements laid out next to it change in size.
        const observer = new ResizeObserver(() => this.onResizeEvent());
        observer.observe(this.projector.getProjectorElement());
        this.addCleanup(() => observer.disconnect());
    }

    /**
     * Handles resize events and prompts the Projector to execute the appropriate actions.
     *
     * @since 0.1.0
     */
    private onResizeEvent(): void {
        const length = getContentBoxLength(this.projector.getProjectorElement(), this.runtime.getIsHorizontal());

        // Act only on an actual change of the slide length. This disregards the callback that is initially invoked due
        // to the observe() function of the ResizeObserver, as long as it reports the dimensions already taken into
        // account, while still handling any change that has occurred before that initial callback. It also disregards
        // changes of the dimension that doesn't affect the slide length (e.g. the height in horizontal mode).
        if (length === this.projector.getSlideLength()) {
            return;
        }

        // Apply the new dimensions and re-project synchronously. Since ResizeObserver callbacks are invoked before the
        // browser repaints, the slides never appear misaligned.
        this.projector.setDimensions();
        this.projector.realign();
    }
}
