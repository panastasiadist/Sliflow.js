import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('main.css', () => {
    beforeAll(() => {
        const style = document.createElement('style');
        style.textContent = readFileSync(resolve(__dirname, '../lib/main.css'), 'utf8');
        document.head.appendChild(style);
    });

    // jsdom doesn't resolve CSS variables, so the declaration applied to the projector is asserted as written.
    it.each([
        [
            'should apply a transition, configurable through CSS variables, to the projector',
            'sliflow sliflow-utility-transition',
            'transform var(--sliflow-transition-duration, 250ms) var(--sliflow-transition-easing, linear)',
        ],
        ['should not apply the transition while swiping', 'sliflow sliflow-utility-transition sliflow-swiping', ''],
        ['should not apply a transition without the transition utility class', 'sliflow', ''],
    ])('%s', (_, className, transition) => {
        document.body.innerHTML = `
            <div class="${className}">
                <div class="sliflow-projector"></div>
            </div>
        `;

        const projector = document.querySelector('.sliflow-projector')!;

        expect(getComputedStyle(projector).transition).toBe(transition);
    });

    it('should make the viewport element a window that clips the slides and takes up the available space', () => {
        document.body.innerHTML = `
            <div class="sliflow">
                <div class="sliflow-viewport">
                    <div class="sliflow-projector"></div>
                </div>
            </div>
        `;

        const style = getComputedStyle(document.querySelector('.sliflow-viewport')!);

        expect(style.overflow).toBe('hidden');
        expect(style.display).toBe('flex');
        expect(style.flexGrow).toBe('1');
        expect(style.minWidth).toBe('0');
        expect(style.minHeight).toBe('0');
    });
});
