import { jest } from '@jest/globals';

export interface ManualAnimationFrames {
    cancelAnimationFrameSpy: jest.SpiedFunction<typeof window.cancelAnimationFrame>;
    getRequestedFrameCount: () => number;
    requestAnimationFrameSpy: jest.SpiedFunction<typeof window.requestAnimationFrame>;
    restore: () => void;
    runFrame: () => void;
}

/**
 * Replaces the animation frames of the test environment, which run immediately, with frames that start only when the
 * test says so. Restore them with jest.restoreAllMocks().
 *
 * @returns The functions to control the frames and the spies of the frame functions.
 */
export default function useManualAnimationFrames(): ManualAnimationFrames {
    const frameCallbacks = new Map<number, FrameRequestCallback>();
    let nextFrameId = 1;

    const requestAnimationFrameSpy = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        frameCallbacks.set(nextFrameId, callback);
        return nextFrameId++;
    });

    const cancelAnimationFrameSpy = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
        frameCallbacks.delete(id);
    });

    return {
        cancelAnimationFrameSpy,
        requestAnimationFrameSpy,
        getRequestedFrameCount: () => frameCallbacks.size,

        // Restores the animation frames of the test environment, without resetting any other mock.
        restore: () => {
            requestAnimationFrameSpy.mockRestore();
            cancelAnimationFrameSpy.mockRestore();
        },

        // Runs the animation frame callbacks requested so far, like the browser does when a frame starts.
        runFrame: () => {
            const callbacks = Array.from(frameCallbacks.values());
            frameCallbacks.clear();
            callbacks.forEach((callback) => callback(0));
        },
    };
}
