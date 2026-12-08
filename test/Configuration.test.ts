import { describe, expect, it, beforeEach } from '@jest/globals';
import Configuration from '../lib/Configuration';

describe('Configuration', () => {
    let element: HTMLElement;

    function setAttributes(attributes: Record<string, string>) {
        Object.keys(attributes).forEach((attribute) => element.setAttribute(attribute, attributes[attribute]));
    }

    function expectValues(configuration: Configuration, expectedValues: Record<string, unknown>) {
        Object.keys(expectedValues).forEach((key) => {
            expect(configuration.getValue(key, 'default')).toBe(expectedValues[key]);
        });
    }

    beforeEach(() => {
        element = document.createElement('div');
    });

    describe('when reading the attributes of the slider element', () => {
        it.each([
            ['should use the value of an attribute', { 'data-sliflow-width': '1000' }, { width: '1000' }],
            [
                'should map hyphenated attribute names to camelCase keys',
                { 'data-sliflow-image-height': '200', 'data-sliflow-replay-strategy': 'loop' },
                { imageHeight: '200', replayStrategy: 'loop' },
            ],
            ['should ignore attributes with empty values', { 'data-sliflow-width': '' }, { width: 'default' }],
            [
                'should ignore attributes that do not start with the "data-sliflow-" prefix',
                { 'data-random-width': '200', width: '300' },
                { randomWidth: 'default', width: 'default' },
            ],
        ])('%s', (_description: string, attributes: Record<string, string>, expectedValues: Record<string, string>) => {
            // Setup
            setAttributes(attributes);

            // Execute
            const configuration = new Configuration(element);

            // Verify
            expectValues(configuration, expectedValues);
        });
    });

    describe('when given a configuration object', () => {
        it.each([
            [
                'should use the values of the object',
                {},
                { replayStrategy: 'loop', width: '1000' },
                { replayStrategy: 'loop', width: '1000' },
            ],
            [
                'should override the values of the attributes, keeping the rest of them',
                { 'data-sliflow-replay-strategy': 'rewind', 'data-sliflow-swipe': 'true' },
                { replayStrategy: 'loop' },
                { replayStrategy: 'loop', swipe: 'true' },
            ],
            [
                'should convert values to strings, like the values of the attributes',
                {},
                { swipe: true, timedTransitionInterval: 3, swipeDistanceMultiplier: 0.5 },
                { swipe: 'true', timedTransitionInterval: '3', swipeDistanceMultiplier: '0.5' },
            ],
            [
                'should ignore undefined or null values, keeping the values of the attributes',
                { 'data-sliflow-replay-strategy': 'rewind' },
                { replayStrategy: undefined, swipe: null },
                { replayStrategy: 'rewind', swipe: 'default' },
            ],
        ])(
            '%s',
            (
                _description: string,
                attributes: Record<string, string>,
                overrides: Record<string, unknown>,
                expectedValues: Record<string, string>,
            ) => {
                // Setup
                setAttributes(attributes);

                // Execute
                const configuration = new Configuration(element, overrides);

                // Verify
                expectValues(configuration, expectedValues);
            },
        );
    });

    it('should use the default value when a key has no value', () => {
        // Execute
        const configuration = new Configuration(element);

        // Verify
        expect(configuration.getValue('replayStrategy', 'none')).toBe('none');
        expect(configuration.getValue('timedTransitionInterval', 0)).toBe(0);
    });
});
