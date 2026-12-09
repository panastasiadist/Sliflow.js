import { describe, expect, it, jest, beforeEach, beforeAll, afterEach } from '@jest/globals';
import DirectionRefreshPlugin from '../../lib/Plugins/DirectionRefreshPlugin';
import setupRuntimeMock from '../__mocks__/setupRuntimeMock';
import { createPluginMockBundle, PluginMockBundle } from '../__mocks__/createPluginMockBundle';
import {
    createMutationRecord,
    fireMutationObserverCallbacks,
    resetMutationObserverCallbacks,
} from '../__mocks__/MutationObserver';

describe('DirectionRefreshPlugin', () => {
    let plugin: DirectionRefreshPlugin;
    let mockBundle: PluginMockBundle;
    let sliderElement: HTMLElement;
    let wrapperElement: HTMLElement;

    function getElement(tag: string): HTMLElement {
        if (tag === 'html') {
            return document.documentElement;
        }

        return tag === 'wrapper' ? wrapperElement : sliderElement;
    }

    function expectDirectionChange(isRTL: boolean): void {
        expect(mockBundle.runtime.setIsRTL).toHaveBeenCalledTimes(1);
        expect(mockBundle.runtime.setIsRTL).toHaveBeenCalledWith(isRTL);
        expect(mockBundle.projector.realign).toHaveBeenCalledTimes(1);
        // Changing the direction should never cause a slide transition.
        expect(mockBundle.projector.switch).not.toHaveBeenCalled();
    }

    function expectNoDirectionChange(): void {
        expect(mockBundle.runtime.setIsRTL).not.toHaveBeenCalled();
        expect(mockBundle.projector.realign).not.toHaveBeenCalled();
        expect(mockBundle.projector.switch).not.toHaveBeenCalled();
    }

    /**
     * Initializes the plugin for a slider operating in the given direction, which then changes to the other direction.
     */
    function setupDirectionChange(oldDir: string, newDir: string): void {
        setupRuntimeMock(mockBundle.runtime, undefined, () => oldDir === 'rtl');
        sliderElement.style.direction = oldDir;
        plugin.init();
        sliderElement.style.direction = newDir;
    }

    beforeAll(() => {
        mockBundle = createPluginMockBundle();
        setupRuntimeMock(mockBundle.runtime, () => sliderElement);
    });

    beforeEach(() => {
        // The slider is placed within a wrapper element in the document, so that it has ancestors to be observed.
        wrapperElement = document.createElement('div');
        sliderElement = document.createElement('div');
        wrapperElement.appendChild(sliderElement);
        document.body.appendChild(wrapperElement);

        plugin = new DirectionRefreshPlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
        resetMutationObserverCallbacks();
        wrapperElement.remove();
        ['dir', 'style', 'class'].forEach((attribute) => document.documentElement.removeAttribute(attribute));
    });

    it.each([
        // When a previous dir attribute hasn't been set (or empty string).
        ['change', 'dir', 'html', '', 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'wrapper', '', 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'html', null, 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'wrapper', null, 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'slider', '', 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'slider', null, 'rtl', 'ltr', 'rtl'],
        // When the previous and the new dir values differ.
        ['change', 'dir', 'html', 'ltr', 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'wrapper', 'ltr', 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'html', 'rtl', 'ltr', 'rtl', 'ltr'],
        ['change', 'dir', 'wrapper', 'rtl', 'ltr', 'rtl', 'ltr'],
        ['change', 'dir', 'slider', 'ltr', 'rtl', 'ltr', 'rtl'],
        ['change', 'dir', 'slider', 'rtl', 'ltr', 'rtl', 'ltr'],
        // When the previous and the new dir values are the same.
        ['not change', 'dir', 'html', 'ltr', 'ltr', 'ltr', 'rtl'],
        ['not change', 'dir', 'wrapper', 'ltr', 'ltr', 'ltr', 'rtl'],
        ['not change', 'dir', 'html', 'rtl', 'rtl', 'rtl', 'ltr'],
        ['not change', 'dir', 'wrapper', 'rtl', 'rtl', 'rtl', 'ltr'],
        ['not change', 'dir', 'slider', 'ltr', 'ltr', 'ltr', 'rtl'],
        ['not change', 'dir', 'slider', 'rtl', 'rtl', 'rtl', 'ltr'],
        // When a previous style attribute hasn't been set (or empty string).
        ['change', 'style', 'html', '', 'direction: rtl', 'ltr', 'rtl'],
        ['change', 'style', 'wrapper', '', 'direction: rtl', 'ltr', 'rtl'],
        ['change', 'style', 'html', null, 'direction: ltr', 'rtl', 'ltr'],
        ['change', 'style', 'wrapper', null, 'direction: ltr', 'rtl', 'ltr'],
        ['change', 'style', 'slider', '', 'direction: rtl', 'ltr', 'rtl'],
        ['change', 'style', 'slider', null, 'direction: ltr', 'rtl', 'ltr'],
        // When the previous and the new style values differ.
        ['change', 'style', 'html', 'direction: ltr', 'direction: rtl', 'ltr', 'rtl'],
        ['change', 'style', 'wrapper', 'direction: ltr', 'direction: rtl', 'ltr', 'rtl'],
        ['change', 'style', 'html', 'direction: rtl', 'direction: ltr', 'rtl', 'ltr'],
        ['change', 'style', 'wrapper', 'direction: rtl', 'direction: ltr', 'rtl', 'ltr'],
        ['change', 'style', 'slider', 'direction: ltr', 'direction: rtl', 'ltr', 'rtl'],
        ['change', 'style', 'slider', 'direction: rtl', 'direction: ltr', 'rtl', 'ltr'],
        // When the previous and the new style values are the same.
        ['not change', 'style', 'html', 'direction: ltr', 'direction: ltr', 'ltr', 'ltr'],
        ['not change', 'style', 'wrapper', 'direction: ltr', 'direction: ltr', 'ltr', 'ltr'],
        ['not change', 'style', 'html', 'direction: rtl', 'direction: rtl', 'rtl', 'rtl'],
        ['not change', 'style', 'wrapper', 'direction: rtl', 'direction: rtl', 'rtl', 'rtl'],
        ['not change', 'style', 'slider', 'direction: ltr', 'direction: ltr', 'ltr', 'ltr'],
        ['not change', 'style', 'slider', 'direction: rtl', 'direction: rtl', 'rtl', 'rtl'],
        // When a previous class attribute hasn't been set (or empty string).
        ['change', 'class', 'html', '', 'class2', 'ltr', 'rtl'],
        ['change', 'class', 'wrapper', '', 'class2', 'ltr', 'rtl'],
        ['change', 'class', 'html', null, 'class2', 'rtl', 'ltr'],
        ['change', 'class', 'wrapper', null, 'class2', 'rtl', 'ltr'],
        ['change', 'class', 'slider', '', 'class2', 'ltr', 'rtl'],
        ['change', 'class', 'slider', null, 'class2', 'rtl', 'ltr'],
        // When the previous and the new class values differ.
        ['change', 'class', 'html', 'class1', 'class2', 'ltr', 'rtl'],
        ['change', 'class', 'wrapper', 'class1', 'class2', 'ltr', 'rtl'],
        ['change', 'class', 'html', 'class1', 'class2', 'rtl', 'ltr'],
        ['change', 'class', 'wrapper', 'class1', 'class2', 'rtl', 'ltr'],
        ['change', 'class', 'slider', 'class1', 'class2', 'ltr', 'rtl'],
        ['change', 'class', 'slider', 'class1', 'class2', 'rtl', 'ltr'],
        // // When the previous and the new class values are the same.
        ['not change', 'class', 'html', 'class1', 'class1', 'ltr', 'ltr'],
        ['not change', 'class', 'wrapper', 'class1', 'class1', 'ltr', 'ltr'],
        ['not change', 'class', 'html', 'class1', 'class1', 'rtl', 'rtl'],
        ['not change', 'class', 'wrapper', 'class1', 'class1', 'rtl', 'rtl'],
        ['not change', 'class', 'slider', 'class1', 'class1', 'ltr', 'ltr'],
        ['not change', 'class', 'slider', 'class1', 'class1', 'rtl', 'rtl'],
    ])(
        "should %s the projector's direction when the '%s' attribute of the %s element changes from '%s' to '%s'",
        (
            change: string,
            property: string,
            tag: string,
            oldPropertyValue: string | null | undefined,
            newPropertyValue: string,
            oldDir: string,
            newDir: string,
        ) => {
            // Setup
            const element = getElement(tag);
            element.setAttribute(property, newPropertyValue);

            // Execute
            setupDirectionChange(oldDir, newDir);

            fireMutationObserverCallbacks(element, [
                createMutationRecord('attributes', element, property, null, null, oldPropertyValue),
            ]);

            // Verify
            if (change === 'change') {
                expectDirectionChange(newDir === 'rtl');
            } else {
                expectNoDirectionChange();
            }
        },
    );

    it("should disregard changes of the slider's reserved classes", () => {
        // Setup
        sliderElement.setAttribute('class', 'sliflow sliflow-ready sliflow-transitioning');

        // Execute
        setupDirectionChange('ltr', 'rtl');

        fireMutationObserverCallbacks(sliderElement, [
            createMutationRecord('attributes', sliderElement, 'class', null, null, 'sliflow sliflow-ready'),
        ]);

        // Verify
        expectNoDirectionChange();
    });

    it('should detect a direction change following a disregarded change', () => {
        // Setup
        sliderElement.setAttribute('class', 'sliflow sliflow-ready sliflow-transitioning');
        setupDirectionChange('ltr', 'ltr');

        // Execute
        // A change of the slider's reserved classes, as it happens during every slide transition.
        fireMutationObserverCallbacks(sliderElement, [
            createMutationRecord('attributes', sliderElement, 'class', null, null, 'sliflow sliflow-ready'),
        ]);

        sliderElement.style.direction = 'rtl';
        wrapperElement.setAttribute('dir', 'rtl');

        fireMutationObserverCallbacks(wrapperElement, [
            createMutationRecord('attributes', wrapperElement, 'dir', null, null, null),
        ]);

        // Verify
        expectDirectionChange(true);
    });

    it('should detect a direction change reported along with disregarded changes', () => {
        // Setup
        sliderElement.setAttribute('class', 'sliflow sliflow-ready sliflow-transitioning');
        wrapperElement.setAttribute('dir', 'rtl');

        // Execute
        setupDirectionChange('ltr', 'rtl');

        fireMutationObserverCallbacks(sliderElement, [
            createMutationRecord('attributes', sliderElement, 'class', null, null, 'sliflow sliflow-ready'),
            createMutationRecord('attributes', wrapperElement, 'dir', null, null, null),
        ]);

        // Verify
        expectDirectionChange(true);
    });

    it.each([['html'], ['body'], ['wrapper'], ['slider']])(
        'should observe the %s element for direction changes',
        (tag: string) => {
            // Setup
            const element = tag === 'body' ? document.body : getElement(tag);
            element.setAttribute('dir', 'rtl');

            // Execute
            setupDirectionChange('ltr', 'rtl');

            fireMutationObserverCallbacks(element, [
                createMutationRecord('attributes', element, 'dir', null, null, null),
            ]);

            // Verify
            expectDirectionChange(true);

            element.removeAttribute('dir');
        },
    );

    it('should not respond to direction changes once destroyed', () => {
        // Setup
        setupDirectionChange('ltr', 'rtl');

        // Execute
        plugin.destroy();

        fireMutationObserverCallbacks(sliderElement, [
            createMutationRecord('attributes', sliderElement, 'style', null, null, 'direction: ltr'),
        ]);

        // Verify
        expectNoDirectionChange();
    });
});
