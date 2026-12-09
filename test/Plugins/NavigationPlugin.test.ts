import { describe, beforeEach, it, jest, expect, beforeAll, afterEach } from '@jest/globals';
import NavigationPlugin from '../../lib/Plugins/NavigationPlugin';
import { createPluginMockBundle, PluginMockBundle } from '../__mocks__/createPluginMockBundle';
import setupRuntimeMock from '../__mocks__/setupRuntimeMock';

describe('NavigationPlugin', () => {
    let plugin: NavigationPlugin;
    let previousButton: HTMLElement;
    let nextButton: HTMLElement;
    let mockBundle: PluginMockBundle;

    function clickButtons(buttons: HTMLElement[]) {
        buttons.forEach((button) => {
            // Clicks bubble up through the DOM, like the ones of users.
            button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        });
    }

    beforeAll(() => {
        mockBundle = createPluginMockBundle();
    });

    beforeEach(() => {
        // Setup
        previousButton = document.createElement('button');
        previousButton.setAttribute('data-sliflow-navigation-target', '-1');

        nextButton = document.createElement('button');
        nextButton.setAttribute('data-sliflow-navigation-target', '+1');

        plugin = new NavigationPlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        );
    });

    afterEach(() => {
        // Reset
        jest.resetAllMocks();
    });

    describe('when control buttons are present', () => {
        it('should set up event listeners and perform projector switching', () => {
            // Setup
            const element = document.createElement('div');
            element.appendChild(previousButton);
            element.appendChild(nextButton);
            setupRuntimeMock(mockBundle.runtime, () => element);

            // Execute
            plugin.init();
            clickButtons([previousButton, nextButton, previousButton, nextButton]);

            // Verify
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(4);
            expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(1, '-1');
            expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(2, '+1');
            expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(3, '-1');
            expect(mockBundle.projector.switch).toHaveBeenNthCalledWith(4, '+1');
        });
    });

    describe('when clicking within control buttons', () => {
        let element: HTMLElement;

        beforeEach(() => {
            // Setup
            element = document.createElement('div');
            setupRuntimeMock(mockBundle.runtime, () => element);
        });

        it('should switch when clicking an element nested within a control button', () => {
            // Setup
            const icon = document.createElement('span');
            nextButton.appendChild(icon);
            element.appendChild(nextButton);

            // Execute
            plugin.init();
            icon.dispatchEvent(new MouseEvent('click', { bubbles: true }));

            // Verify
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledWith('+1');
        });

        it('should switch when clicking a control button added after initialization', () => {
            // Setup
            plugin.init();
            element.appendChild(nextButton);

            // Execute
            nextButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));

            // Verify
            expect(mockBundle.projector.switch).toHaveBeenCalledTimes(1);
            expect(mockBundle.projector.switch).toHaveBeenCalledWith('+1');
        });

        it('should not switch when clicking an element that is not within a control button', () => {
            // Setup
            const other = document.createElement('div');
            element.appendChild(nextButton);
            element.appendChild(other);

            // Execute
            plugin.init();
            other.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            element.dispatchEvent(new MouseEvent('click', { bubbles: true }));

            // Verify
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });

        it('should not switch when clicking a control button with an empty navigation target', () => {
            // Setup
            nextButton.setAttribute('data-sliflow-navigation-target', '');
            element.appendChild(nextButton);

            // Execute
            plugin.init();
            nextButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));

            // Verify
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });
    });

    describe('when no control buttons are present', () => {
        it('should not perform projector switching', () => {
            // Setup
            const element = document.createElement('div');
            setupRuntimeMock(mockBundle.runtime, () => element);

            // Execute
            plugin.init();
            clickButtons([previousButton, nextButton]);

            // Verify
            expect(mockBundle.projector.switch).not.toHaveBeenCalled();
        });
    });

    it('should not navigate once destroyed', () => {
        // Setup
        const element = document.createElement('div');
        element.appendChild(nextButton);
        setupRuntimeMock(mockBundle.runtime, () => element);
        plugin.init();

        // Execute
        plugin.destroy();
        clickButtons([nextButton]);

        // Verify
        expect(mockBundle.projector.switch).not.toHaveBeenCalled();
    });
});
