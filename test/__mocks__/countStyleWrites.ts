/**
 * Counts the assignments to a property of an element's inline style, from this call on.
 *
 * @param element - The element whose style to observe.
 * @param property - The name of the style property (e.g. 'transform').
 * @returns A function that returns the number of assignments so far.
 */
export default function countStyleWrites(
    element: HTMLElement,
    property: 'height' | 'transform' | 'width',
): () => number {
    const { style } = element;
    const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(style), property) as PropertyDescriptor;
    let count = 0;

    Object.defineProperty(style, property, {
        configurable: true,
        get: () => descriptor.get?.call(style),
        set: (value: string) => {
            count += 1;
            descriptor.set?.call(style, value);
        },
    });

    return () => count;
}
