import ConfigurationInterface from './Interfaces/ConfigurationInterface';

/**
 * The prefix of the slider element's attributes that hold configuration values.
 *
 * @since 0.3.0
 */
const ATTRIBUTE_PREFIX = 'data-sliflow-';

/**
 * This class provides a unified interface to interact with various configuration values.
 *
 * @since 0.1.0
 */
export default class Configuration implements ConfigurationInterface {
    /**
     * A  map that stores configuration values in key-value pairs.
     *
     * @since 0.1.0
     */
    private readonly configuration: Record<string, unknown>;

    /**
     * Constructor for this class.
     * It reads the configuration values from the "data-sliflow-*" attributes of the slider element, and overrides them
     * with the values of the given configuration object, if any.
     *
     * @since 0.1.0
     * @param element - The slider element, whose "data-sliflow-*" attributes hold configuration values. The name of
     * each attribute, without the "data-sliflow-" prefix and in camelCase, is the key of its value (e.g.
     * "data-sliflow-replay-strategy" holds the value of "replayStrategy"). Attributes with empty values are ignored.
     * @param overrides - Configuration values that override the ones of the attributes, keyed in the same way. Values
     * are converted to strings, like the attribute values, while undefined or null values are ignored.
     */
    constructor(element: HTMLElement, overrides: Record<string, unknown> = {}) {
        this.configuration = {};

        element
            .getAttributeNames()
            .filter((name) => name.startsWith(ATTRIBUTE_PREFIX))
            .forEach((name) => {
                const key = name
                    .substring(ATTRIBUTE_PREFIX.length)
                    .replace(/-[a-z]/g, (match) => match.charAt(1).toUpperCase());
                const value = element.getAttribute(name);

                if (value) {
                    this.configuration[key] = value;
                }
            });

        Object.keys(overrides).forEach((key) => {
            const value = overrides[key];

            if (value !== undefined && value !== null) {
                this.configuration[key] = String(value);
            }
        });
    }

    getValue<T>(key: string, defaultValue: T): T {
        const value = this.configuration[key];
        return typeof value !== 'undefined' ? (value as T) : defaultValue;
    }
}
