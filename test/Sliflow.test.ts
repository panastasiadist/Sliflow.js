import { describe, expect, it, jest, afterEach } from '@jest/globals';
import Sliflow from '../lib/Sliflow';
import Slider from '../lib/Slider';

jest.mock('../lib/Slider');

describe('Sliflow', () => {
    afterEach(() => {
        // Reset
        jest.clearAllMocks();
    });

    describe('createSlider', () => {
        it.each([
            ['no configuration object', undefined, {}],
            [
                'a configuration object',
                { replayStrategy: 'loop', swipe: true },
                { replayStrategy: 'loop', swipe: true },
            ],
        ])(
            'should create and return a slider for the element, given %s',
            (
                _description: string,
                config: Record<string, unknown> | undefined,
                expectedConfig: Record<string, unknown>,
            ) => {
                // Setup
                const element = document.createElement('div');

                // Execute
                const slider = Sliflow.createSlider(element, config);

                // Verify
                expect(Slider).toHaveBeenCalledTimes(1);
                expect(Slider).toHaveBeenCalledWith(element, expectedConfig);
                expect(slider).toBe((Slider as jest.Mock).mock.instances[0]);
            },
        );
    });
});
