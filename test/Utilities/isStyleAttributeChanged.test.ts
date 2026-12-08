import { describe, expect, it } from '@jest/globals';
import { createMutationRecord } from '../__mocks__/MutationObserver';
import isStyleAttributeChanged from '../../lib/Utilities/isStyleAttributeChanged';

describe('isStyleAttributeChanged', () => {
    it.each([
        [false, 'display:none', 'display:none', []],
        [false, 'display:none', 'display:none', ['display']],
        [false, 'display:none', 'display:none', ['color']],
        [false, 'display:none', 'display:block', ['color']],
        [true, 'display:none', 'display:block', ['display']],
        [false, 'display:none', 'display:none; color:red', []],
        [false, 'display:none; color:red', 'display:none', ['display']],
        [true, 'display:none', 'display:none; color:black', ['color']],
        [true, 'display:none; color:red', 'display:block', ['color']],
        [true, 'display:none; color:red', 'display:none: color: blue', ['display', 'color']],
        [false, 'background:url("a;display:none")', 'background:url("a;display:block")', ['display']],
        [false, 'display:none', 'display: none ;', ['display']],
        [true, 'display:none', '', ['display']],
    ])(
        "should return %s when style is changed from '%s' to '%s'",
        (isChanged: boolean, sourceStyle: string, targetStyle: string, properties: string[]) => {
            const element = document.createElement('div');
            element.setAttribute('style', targetStyle);
            const record = createMutationRecord('attributes', element, 'style', null, null, sourceStyle);
            expect(isStyleAttributeChanged(record, properties)).toEqual(isChanged);
        },
    );

    it('should not carry the old style of a record over to the next one', () => {
        const element = document.createElement('div');
        element.setAttribute('style', 'display:block');

        expect(
            isStyleAttributeChanged(createMutationRecord('attributes', element, 'style', null, null, 'display:none'), [
                'display',
            ]),
        ).toEqual(true);
        expect(
            isStyleAttributeChanged(createMutationRecord('attributes', element, 'style', null, null, null), [
                'display',
            ]),
        ).toEqual(true);
        expect(
            isStyleAttributeChanged(createMutationRecord('attributes', element, 'style', null, null, 'display:block'), [
                'display',
            ]),
        ).toEqual(false);
    });
});
