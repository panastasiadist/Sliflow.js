import Slider from './Slider';

/**
 * Creates a new Slider instance for the specified HTML element and returns it.
 *
 * @since 0.1.0
 * @param element - The HTML element for which the new slider will be created.
 * @param config - An optional set of configuration options (since 0.2.1), which override the corresponding
 * "data-sliflow-*" attributes of the slider element. Each option is keyed by the name of its attribute, without the
 * "data-sliflow-" prefix and in camelCase (e.g. "replayStrategy" for "data-sliflow-replay-strategy").
 * @returns The new Slider instance.
 * @throws Error - If unable to create a Slider instance, for example, when not running in a browser environment or due
 * to the provided element not being properly structured or missing required child elements.
 */
function createSlider(element: HTMLElement, config: Record<string, unknown> = {}): Slider {
    return new Slider(element, config);
}

export default {
    createSlider,
};
