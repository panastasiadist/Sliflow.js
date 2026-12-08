/**
 * The style of a detached element, used to parse old style attributes. It is created on first use, rather than when the
 * module is loaded, so that the library can be loaded without a DOM.
 *
 * @since 0.3.0
 */
let parsingStyle: CSSStyleDeclaration | undefined;

/**
 * Checks if specific style properties of an element have been modified according to a MutationRecord.
 *
 * @since 0.1.0
 * @param record - The MutationRecord. Contains information about changes to a DOM node.
 * @param properties - An array of longhand CSS property names (in kebab-case format, e.g. `display`) to check for
 * modifications. Shorthand properties (e.g. `border`) are not supported.
 * @returns A boolean indicating whether any of the specified CSS properties have been changed. Returns true if changes
 * were found, otherwise false.
 */
export default function isStyleAttributeChanged(record: MutationRecord, properties: string[]): boolean {
    // Let the browser parse the old style attribute, by applying it to a detached element, so that it is parsed exactly
    // like the current one.
    parsingStyle ??= document.createElement('div').style;
    const oldStyle = parsingStyle;
    oldStyle.cssText = record.oldValue || '';
    const currentStyle = (record.target as HTMLElement).style;

    return properties.some(
        (property) => oldStyle.getPropertyValue(property) !== currentStyle.getPropertyValue(property),
    );
}
