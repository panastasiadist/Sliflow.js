import { describe, expect, it, beforeEach, afterEach, jest } from '@jest/globals';
import Slide from '../lib/Slide';
import Scheduler from '../lib/Scheduler';
import countStyleWrites from './__mocks__/countStyleWrites';
import useManualAnimationFrames from './__mocks__/manualAnimationFrames';

describe('Slide', () => {
    let slide: Slide;
    let element: HTMLElement;

    beforeEach(() => {
        // Reset
        jest.resetAllMocks();

        // Setup
        element = document.createElement('div');
        slide = new Slide(element, new Scheduler());
    });

    it('getElement returns the HTML element of the slide', () => {
        expect(slide.getElement()).toBe(element);
    });

    describe('change slide current position', () => {
        it.each([
            [-1, 'non current'],
            [0, 'current'],
            [1, 'non current'],
        ])('set current position to %s and make the slide %s', (position: number, currentStatus: string) => {
            // Execute
            slide.setIsActive();
            slide.setCurrentPosition(position);

            // Verify
            expect(slide.getIsCurrent()).toBe(currentStatus === 'current');
        });
    });

    it.each([
        ['width' as keyof CSSStyleDeclaration, 300, '300px'],
        ['height' as keyof CSSStyleDeclaration, 300, '300px'],
    ])(
        'setLength changes the %s of the HTML element',
        (dimension: keyof CSSStyleDeclaration, length: number, expectedLength: string) => {
            const isWidth = dimension === 'width';

            // Execute
            slide.setLength(length, isWidth);

            // Verify
            expect(element.style[dimension]).toBe(expectedLength);
        },
    );

    it.each([
        ['width', 'height', true],
        ['height', 'width', false],
    ])(
        'setLength sets the %s and clears the %s of the HTML element',
        (dimension: string, otherDimension: string, isWidth: boolean) => {
            // Setup
            slide.setLength(200, !isWidth);

            // Execute
            slide.setLength(300, isWidth);

            // Verify
            expect(element.style.getPropertyValue(dimension)).toBe('300px');
            expect(element.style.getPropertyValue(otherDimension)).toBe('');
        },
    );

    it.each([
        ['width', true],
        ['height', false],
    ])('setLength clears the %s of the HTML element given a length of 0', (dimension: string, isWidth: boolean) => {
        // Setup
        slide.setLength(300, isWidth);

        // Execute
        slide.setLength(0, isWidth);

        // Verify
        expect(element.style.getPropertyValue(dimension)).toBe('');
    });

    it.each([
        ['X', 300, 'translateX(300px)'],
        ['Y', 300, 'translateY(300px)'],
    ])(
        'setOffset changes the %s offset of the HTML element',
        (orientation: string, offset: number, expectedTransform: string) => {
            // Execute
            slide.setOffset(offset, orientation === 'X');

            // Verify
            expect(element.style.transform).toBe(expectedTransform);
        },
    );

    it.each([
        ['Slide element is visible (default)', '', true],
        ['Slide element is visible (block)', 'block', true],
        ['Slide element is visible (inline)', 'inline', true],
        ['Slide element is hidden', 'none', false],
    ])(
        'setIsActive sets the slide as active depending on the visibility of its HTML element - %s',
        (_description: string, display: string, expectedIsActive: boolean) => {
            // Execute
            element.style.display = display;
            slide.setIsActive();

            // Verify
            expect(slide.getIsActive()).toBe(expectedIsActive);
        },
    );

    it('reset removes the styles set on the element, which can then be offset anew', () => {
        // Setup
        element.style.color = 'red';
        slide.setLength(100, true);
        slide.setOffset(300, true);

        // Execute
        slide.reset();

        // Verify
        expect(element.getAttribute('style')).toBe('color: red;');

        slide.setOffset(300, true);
        expect(element.style.transform).toBe('translateX(300px)');
    });

    describe('scheduled changes', () => {
        let runFrame: () => void;

        beforeEach(() => {
            // The test environment runs animation frames immediately, whereas these tests control them.
            ({ runFrame } = useManualAnimationFrames());
        });

        afterEach(() => {
            // Reset
            jest.restoreAllMocks();
        });

        it('setLength changes the dimension of the HTML element in the next frame', () => {
            // Execute
            slide.setLength(300, true);

            // Verify
            expect(element.style.width).toBe('');

            runFrame();
            expect(element.style.width).toBe('300px');
        });

        it('setLength changes the dimension of the HTML element once per frame, to the last length', () => {
            // Setup
            const getWriteCount = countStyleWrites(element, 'width');

            // Execute
            slide.setLength(100, true);
            slide.setLength(200, true);
            slide.setLength(300, true);
            runFrame();

            // Verify
            expect(element.style.width).toBe('300px');
            expect(getWriteCount()).toBe(1);
        });

        it('setOffset changes the offset of the HTML element in the next frame', () => {
            // Execute
            slide.setOffset(300, true);

            // Verify
            expect(element.style.transform).toBe('');

            runFrame();
            expect(element.style.transform).toBe('translateX(300px)');
        });

        it('setOffset changes the offset of the HTML element once per frame, to the last offset', () => {
            // Setup
            const getWriteCount = countStyleWrites(element, 'transform');

            // Execute
            slide.setOffset(100, true);
            slide.setOffset(200, true);
            slide.setOffset(300, false);
            runFrame();

            // Verify
            expect(element.style.transform).toBe('translateY(300px)');
            expect(getWriteCount()).toBe(1);
        });

        it('setOffset changes nothing when the slide is already offset by the given amount', () => {
            // Setup
            const getWriteCount = countStyleWrites(element, 'transform');
            slide.setOffset(300, true);
            runFrame();

            // Execute
            slide.setOffset(300, true);
            runFrame();

            // Verify
            expect(getWriteCount()).toBe(1);
        });

        it('setLength and setOffset both take effect when called within the same frame', () => {
            // Execute
            slide.setLength(300, true);
            slide.setOffset(600, true);
            runFrame();

            // Verify
            expect(element.style.width).toBe('300px');
            expect(element.style.transform).toBe('translateX(600px)');
        });

        it('reset removes the styles from the HTML element in the next frame', () => {
            // Setup
            slide.setLength(100, true);
            slide.setOffset(300, true);
            runFrame();

            // Execute
            slide.reset();

            // Verify
            expect(element.style.transform).toBe('translateX(300px)');

            runFrame();
            expect(element.getAttribute('style')).toBe('');
        });

        it('reset takes the place of the changes that are still waiting for the next frame', () => {
            // Setup
            const getWriteCount = countStyleWrites(element, 'transform');
            slide.setLength(100, true);
            slide.setOffset(300, true);

            // Execute
            slide.reset();
            runFrame();

            // Verify
            expect(element.style.cssText).toBe('');
            expect(getWriteCount()).toBe(1);
        });

        it('reset allows the same offset to be set again, in the next frame', () => {
            // Setup
            slide.setOffset(300, true);
            runFrame();
            slide.reset();
            runFrame();

            // Execute
            slide.setOffset(300, true);
            runFrame();

            // Verify
            expect(element.style.transform).toBe('translateX(300px)');
        });
    });
});
