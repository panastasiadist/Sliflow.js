import PluginBase from '../Base/PluginBase';

/**
 * Plugin that provides functionality to transition between different slides.
 *
 * @since 0.1.0
 */
export default class NavigationPlugin extends PluginBase {
    init(): void {
        // Listen to clicks on the slider element, rather than on each control, so that clicks on elements nested within
        // a control (e.g. an icon) and on controls added at any time are handled as well.
        const element = this.runtime.getSliderElement();
        element.addEventListener('click', this.handleClick);
        this.addCleanup(() => element.removeEventListener('click', this.handleClick));
    }

    /**
     * The click listener of the slider element, kept so that it can be removed.
     *
     * @since 0.2.1
     */
    private readonly handleClick = (event: Event) => this.handleNavigationRequest(event);

    /**
     * Switches to the slide indicated by the navigation control that has been clicked, if any.
     *
     * @since 0.1.0
     * @param event - The click event.
     */
    private handleNavigationRequest(event: Event): void {
        const control =
            event.target instanceof Element ? event.target.closest('[data-sliflow-navigation-target]') : null;

        if (!control) {
            return;
        }

        const targetSlide = control.getAttribute('data-sliflow-navigation-target');

        if (targetSlide) {
            this.projector.switch(targetSlide);
        }
    }
}
