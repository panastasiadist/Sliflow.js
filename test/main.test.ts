import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('main.css', () => {
    beforeAll(() => {
        const style = document.createElement('style');
        style.textContent = readFileSync(resolve(__dirname, '../lib/main.css'), 'utf8');
        document.head.appendChild(style);
    });

    it.each([
        ['sliflow-utility-transition-linear', 'linear'],
        ['sliflow-utility-transition-ease-in-out', 'ease-in-out'],
    ])('should apply the timing function of %s to the projector', (className, timingFunction) => {
        document.body.innerHTML = `
            <div class="sliflow sliflow-utility-transition ${className}">
                <div class="sliflow-projector"></div>
            </div>
        `;

        const projector = document.querySelector('.sliflow-projector')!;

        expect(getComputedStyle(projector).transitionTimingFunction).toBe(timingFunction);
    });
});
