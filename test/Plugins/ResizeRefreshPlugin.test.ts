import { describe, expect, it, jest, afterEach } from '@jest/globals';
import ResizeRefreshPlugin from '../../lib/Plugins/ResizeRefreshPlugin';
import { fireResizeObserverCallbacks, resetResizeObserverCallbacks } from '../__mocks__/ResizeObserver';
import { createPluginMockBundle, PluginMockBundle } from '../__mocks__/createPluginMockBundle';

describe('ResizeRefreshPlugin', () => {
    const SLIDE_LENGTH = 600;

    let mockBundle: PluginMockBundle;
    let projectorElement: HTMLElement;

    function resize(width: number, height: number): void {
        projectorElement.setAttribute('style', `width: ${width}px; height: ${height}px`);
    }

    /**
     * Initializes the plugin for a projector element with the given size, while the Projector reports a slide length of
     * SLIDE_LENGTH. Note that the (mock) ResizeObserver invokes its callback upon observe(), like the real one does.
     */
    function setup(isHorizontal: boolean, width: number, height: number): void {
        mockBundle = createPluginMockBundle(document.createElement('div'), false, isHorizontal);
        projectorElement = document.createElement('div');
        // Attach the element, as styles are only computed (and kept up to date) for elements within the document.
        document.body.appendChild(projectorElement);
        resize(width, height);

        (mockBundle.projector.getProjectorElement as jest.Mock).mockReturnValue(projectorElement);
        (mockBundle.projector.getSlideLength as jest.Mock).mockReturnValue(SLIDE_LENGTH);

        new ResizeRefreshPlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        ).init();
    }

    function expectRealigned(times: number): void {
        expect(mockBundle.projector.setDimensions).toHaveBeenCalledTimes(times);
        expect(mockBundle.projector.realign).toHaveBeenCalledTimes(times);

        if (times > 0) {
            // The dimensions must be set before re-projecting.
            const setDimensionsOrder = (mockBundle.projector.setDimensions as jest.Mock).mock.invocationCallOrder[0];
            const realignOrder = (mockBundle.projector.realign as jest.Mock).mock.invocationCallOrder[0];
            expect(setDimensionsOrder).toBeLessThan(realignOrder);
        }

        // Resizing should never cause a slide transition.
        expect(mockBundle.projector.switch).not.toHaveBeenCalled();
    }

    afterEach(() => {
        // Reset
        resetResizeObserverCallbacks();
        jest.clearAllMocks();
        document.body.innerHTML = '';
    });

    it('should disregard the initial callback if it reports the slide length already taken into account', () => {
        // Execute
        setup(true, SLIDE_LENGTH, 300);

        // Verify
        expectRealigned(0);
    });

    it('should handle the initial callback if the slide length has changed before it was invoked', () => {
        // Execute
        setup(true, 400, 300);

        // Verify
        expectRealigned(1);
    });

    it.each([
        ['Horizontal', true, 400, 300],
        ['Vertical', false, SLIDE_LENGTH, 400],
    ])(
        'should set the dimensions and realign the projector when the slide length changes - %s',
        (_mode: string, isHorizontal: boolean, width: number, height: number) => {
            // Setup
            setup(isHorizontal, isHorizontal ? SLIDE_LENGTH : 300, isHorizontal ? 300 : SLIDE_LENGTH);

            // Execute
            resize(width, height);
            fireResizeObserverCallbacks(projectorElement, width, height);

            // Verify
            expectRealigned(1);
        },
    );

    it.each([
        ['Horizontal', true, SLIDE_LENGTH, 500],
        ['Vertical', false, 500, SLIDE_LENGTH],
    ])(
        'should disregard changes of the dimension that does not affect the slide length - %s',
        (_mode: string, isHorizontal: boolean, width: number, height: number) => {
            // Setup
            setup(isHorizontal, isHorizontal ? SLIDE_LENGTH : 300, isHorizontal ? 300 : SLIDE_LENGTH);

            // Execute
            resize(width, height);
            fireResizeObserverCallbacks(projectorElement, width, height);

            // Verify
            expectRealigned(0);
        },
    );

    it('should observe the projector element rather than the slider element', () => {
        // Setup
        setup(true, SLIDE_LENGTH, 300);
        resize(400, 300);

        // Execute
        fireResizeObserverCallbacks(mockBundle.runtime.getSliderElement(), 400, 300);

        // Verify
        expectRealigned(0);

        // Execute
        fireResizeObserverCallbacks(projectorElement, 400, 300);

        // Verify
        expectRealigned(1);
    });

    it('should not respond to resizing once destroyed', () => {
        // Setup
        mockBundle = createPluginMockBundle();
        projectorElement = document.createElement('div');

        document.body.appendChild(projectorElement);

        resize(SLIDE_LENGTH, 100);

        (mockBundle.projector.getProjectorElement as jest.Mock).mockReturnValue(projectorElement);
        (mockBundle.projector.getSlideLength as jest.Mock).mockReturnValue(SLIDE_LENGTH);

        const plugin = new ResizeRefreshPlugin(
            mockBundle.runtime,
            mockBundle.configuration,
            mockBundle.projector,
            mockBundle.bus,
            mockBundle.scheduler,
        );

        plugin.init();

        // Execute
        plugin.destroy();
        resize(SLIDE_LENGTH + 100, 100);
        fireResizeObserverCallbacks(projectorElement, SLIDE_LENGTH + 100, 100);

        // Verify
        expectRealigned(0);
    });
});
