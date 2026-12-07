/**
 * Calculates the width or height of an element's content box in pixels, as laid out by the browser. Unlike
 * getBoundingClientRect(), the result excludes padding and border, and is not affected by CSS transforms applied to the
 * element or any of its ancestors.
 *
 * @since 0.2.1
 * @param element - The element to measure.
 * @param isWidth - If true, the width of the content box is calculated; otherwise, its height.
 * @returns The width or height of the element's content box in pixels, or 0 if it cannot be determined (e.g. when the
 * element is not rendered).
 */
export default function getContentBoxLength(element: HTMLElement, isWidth: boolean): number {
    const style = window.getComputedStyle(element);
    const length = parseFloat(isWidth ? style.width : style.height);

    if (!Number.isFinite(length)) {
        return 0;
    }

    if (style.boxSizing !== 'border-box') {
        return length;
    }

    // With box-sizing set to border-box, the reported width/height also contains the padding and border.
    const sides = isWidth ? ['left', 'right'] : ['top', 'bottom'];

    const nonContentLength = sides.reduce(
        (sum, side) =>
            sum +
            (parseFloat(style.getPropertyValue(`padding-${side}`)) || 0) +
            (parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0),
        0,
    );

    return Math.max(0, length - nonContentLength);
}
