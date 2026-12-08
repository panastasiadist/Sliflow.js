/**
 * Calculates the modulo of a given number and a divisor. This specific implementation also works correctly with
 * negative numbers, unlike JavaScript's standard modulus operator (%).
 *
 * @since 0.1.0
 * @param dividend - The dividend (the number to be divided).
 * @param divisor - The divisor (the number by which the dividend will be divided).
 * @returns The modulo (remainder of the division) of the dividend by the divisor.
 * Returns a positive value in all cases.
 */
export default function modulo(dividend: number, divisor: number): number {
    // The remainder of % has the sign of the dividend; adding the divisor and taking the remainder again makes it
    // non-negative.
    return ((dividend % divisor) + divisor) % divisor;
}
