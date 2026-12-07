import { describe, expect, it } from '@jest/globals';
import getContentBoxLength from '../../lib/Utilities/getContentBoxLength';

type Scenario = [string, string, boolean, number];

const BOX_STYLE =
    'width: 600px; height: 300px; ' +
    'padding-left: 10px; padding-right: 20px; padding-top: 30px; padding-bottom: 40px; ' +
    'border-style: solid; ' +
    'border-left-width: 1px; border-right-width: 2px; border-top-width: 3px; border-bottom-width: 4px;';

describe('getContentBoxLength', () => {
    const scenarios: Scenario[] = [
        ['the content-box width, excluding padding and border', `${BOX_STYLE} box-sizing: content-box;`, true, 600],
        ['the content-box height, excluding padding and border', `${BOX_STYLE} box-sizing: content-box;`, false, 300],
        ['the border-box width, minus padding and border', `${BOX_STYLE} box-sizing: border-box;`, true, 567],
        ['the border-box height, minus padding and border', `${BOX_STYLE} box-sizing: border-box;`, false, 223],
        ['a fractional width', 'width: 629.6px;', true, 629.6],
        [
            'a border-box width that is never negative',
            'width: 10px; padding-left: 20px; box-sizing: border-box;',
            true,
            0,
        ],
        ['0 for an undeterminable width', 'display: none;', true, 0],
        ['0 for an undeterminable height', 'display: none;', false, 0],
    ];

    it.each(scenarios)('should return %s', (_description: string, style: string, isWidth: boolean, expected) => {
        // Setup
        const element = document.createElement('div');
        element.setAttribute('style', style);
        document.body.appendChild(element);

        // Execute & Verify
        expect(getContentBoxLength(element, isWidth)).toBeCloseTo(expected, 5);

        element.remove();
    });
});
