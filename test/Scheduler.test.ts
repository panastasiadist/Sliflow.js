import { describe, expect, it, jest, beforeEach, afterEach } from '@jest/globals';
import Scheduler from '../lib/Scheduler';

describe('Scheduler', () => {
    let scheduler: Scheduler;
    let log: string[];
    let frameCallbacks: Map<number, FrameRequestCallback>;
    let nextFrameId: number;
    let requestAnimationFrameSpy: jest.SpiedFunction<typeof window.requestAnimationFrame>;
    let cancelAnimationFrameSpy: jest.SpiedFunction<typeof window.cancelAnimationFrame>;

    // Runs the animation frame callbacks that have been requested so far, like the browser does when a frame starts.
    function runFrame() {
        const callbacks = Array.from(frameCallbacks.values());
        frameCallbacks.clear();
        callbacks.forEach((callback) => callback(0));
    }

    function logger(entry: string) {
        return () => log.push(entry);
    }

    beforeEach(() => {
        // Setup
        log = [];
        frameCallbacks = new Map();
        nextFrameId = 1;

        // The test environment runs animation frames immediately, whereas these tests control them.
        requestAnimationFrameSpy = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            frameCallbacks.set(nextFrameId, callback);
            return nextFrameId++;
        });

        cancelAnimationFrameSpy = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
            frameCallbacks.delete(id);
        });

        scheduler = new Scheduler();
    });

    afterEach(() => {
        // Reset
        jest.restoreAllMocks();
    });

    describe('scheduleWrite', () => {
        it('should not run the task before the next frame', () => {
            // Execute
            scheduler.scheduleWrite(logger('a'));

            // Verify
            expect(log).toEqual([]);
        });

        it('should run the task in the next frame', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a']);
        });

        it('should run the task only once', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));

            // Execute
            runFrame();
            runFrame();

            // Verify
            expect(log).toEqual(['a']);
        });

        it('should request a single animation frame for all the tasks of a frame', () => {
            // Execute
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleWrite(logger('b'));
            scheduler.scheduleWrite(logger('c'), 'key');

            // Verify
            expect(requestAnimationFrameSpy).toHaveBeenCalledTimes(1);
        });

        it('should request another animation frame for tasks scheduled after a frame', () => {
            // Execute
            scheduler.scheduleWrite(logger('a'));
            runFrame();

            scheduler.scheduleWrite(logger('b'));
            runFrame();

            // Verify
            expect(requestAnimationFrameSpy).toHaveBeenCalledTimes(2);
            expect(log).toEqual(['a', 'b']);
        });

        it('should run the tasks in the order they were scheduled', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleWrite(logger('b'));
            scheduler.scheduleWrite(logger('c'));

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a', 'b', 'c']);
        });

        it('should run only the last of the tasks that share a key', () => {
            // Setup
            scheduler.scheduleWrite(logger('first'), 'offset');
            scheduler.scheduleWrite(logger('second'), 'offset');
            scheduler.scheduleWrite(logger('third'), 'offset');

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['third']);
        });

        it('should treat a task that replaces another as scheduled at that time', () => {
            // Setup
            scheduler.scheduleWrite(logger('a1'), 'a');
            scheduler.scheduleWrite(logger('b'));
            scheduler.scheduleWrite(logger('a2'), 'a');

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['b', 'a2']);
        });

        it('should run tasks with different keys', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'), 'a');
            scheduler.scheduleWrite(logger('b'), 'b');

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a', 'b']);
        });

        it('should run tasks that are the same function when they have no key', () => {
            // Setup
            const task = logger('a');
            scheduler.scheduleWrite(task);
            scheduler.scheduleWrite(task);

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a', 'a']);
        });

        it('should run the tasks that a running task schedules in the same frame, after the pending ones', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                log.push('a');
                scheduler.scheduleWrite(logger('a1'));
            });

            scheduler.scheduleWrite(logger('b'));

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a', 'b', 'a1']);
            expect(requestAnimationFrameSpy).toHaveBeenCalledTimes(1);
            expect(frameCallbacks.size).toBe(0);
        });

        it('should run all the tasks even when many of them keep scheduling tasks', () => {
            // Setup
            let count = 0;

            const schedule = () => {
                count += 1;

                if (count < 5000) {
                    scheduler.scheduleWrite(schedule);
                }
            };

            scheduler.scheduleWrite(schedule);

            // Execute
            runFrame();

            // Verify
            expect(count).toBe(5000);
        });

        it('should run the remaining tasks and throw the first error when tasks throw', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                throw new Error('first');
            });

            scheduler.scheduleWrite(logger('b'));

            scheduler.scheduleWrite(() => {
                throw new Error('second');
            });

            scheduler.scheduleWrite(logger('d'));

            // Execute & Verify
            expect(() => runFrame()).toThrow('first');
            expect(log).toEqual(['b', 'd']);
        });

        it('should throw when a task throws a falsy value', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                throw undefined;
            });
            let hasThrown = false;

            // Execute
            try {
                runFrame();
            } catch {
                hasThrown = true;
            }

            // Verify
            expect(hasThrown).toBe(true);
        });

        it('should keep running tasks in later frames after a task has thrown', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                throw new Error('failure');
            });

            expect(() => runFrame()).toThrow('failure');

            // Execute
            scheduler.scheduleWrite(logger('a'));
            runFrame();

            // Verify
            expect(log).toEqual(['a']);
        });
    });

    describe('scheduleDeferredWrite', () => {
        it('should not run the task before the next frame', () => {
            // Execute
            scheduler.scheduleDeferredWrite(logger('a'));

            // Verify
            expect(log).toEqual([]);
        });

        it('should run the task in the next frame when scheduled outside a frame', () => {
            // Setup
            scheduler.scheduleDeferredWrite(logger('a'));

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a']);
        });

        it('should run deferred tasks ahead of the tasks that are pending', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleDeferredWrite(logger('b'));
            scheduler.scheduleWrite(logger('c'));
            scheduler.scheduleDeferredWrite(logger('d'));

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['b', 'd', 'a', 'c']);
        });

        it('should run a task that a running task defers in the following frame, not in the running one', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                log.push('a');
                scheduler.scheduleDeferredWrite(logger('deferred'));
            });

            // Execute & Verify
            runFrame();
            expect(log).toEqual(['a']);
            expect(frameCallbacks.size).toBe(1);

            runFrame();
            expect(log).toEqual(['a', 'deferred']);
            expect(frameCallbacks.size).toBe(0);
        });

        it('should keep steps one frame apart when each step defers the next one', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                log.push('start');
                scheduler.scheduleDeferredWrite(() => {
                    log.push('move');
                    scheduler.scheduleDeferredWrite(logger('finish'));
                });
            });

            // Execute & Verify
            runFrame();
            expect(log).toEqual(['start']);

            runFrame();
            expect(log).toEqual(['start', 'move']);

            runFrame();
            expect(log).toEqual(['start', 'move', 'finish']);
        });

        it('should run only the last of the deferred tasks that share a key', () => {
            // Setup
            scheduler.scheduleDeferredWrite(logger('first'), 'step');
            scheduler.scheduleDeferredWrite(logger('second'), 'step');

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['second']);
        });

        it('should not replace a pending task that shares its key', () => {
            // Setup
            scheduler.scheduleWrite(logger('pending'), 'key');
            scheduler.scheduleDeferredWrite(logger('deferred'), 'key');

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['deferred', 'pending']);
        });
    });

    describe('flushSync', () => {
        it('should run the pending tasks immediately, in order', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleWrite(logger('b'));

            // Execute
            scheduler.flushSync();

            // Verify
            expect(log).toEqual(['a', 'b']);
        });

        it('should run the tasks that the flushed tasks schedule', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                log.push('a');
                scheduler.scheduleWrite(logger('a1'));
            });

            // Execute
            scheduler.flushSync();

            // Verify
            expect(log).toEqual(['a', 'a1']);
        });

        it('should not run a task again in the frame it has been flushed from', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.flushSync();

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a']);
        });

        it('should cancel the requested animation frame when no task is left', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));

            // Execute
            scheduler.flushSync();

            // Verify
            expect(cancelAnimationFrameSpy).toHaveBeenCalledTimes(1);
            expect(frameCallbacks.size).toBe(0);
        });

        it('should request a new animation frame for tasks scheduled after it', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.flushSync();

            // Execute
            scheduler.scheduleWrite(logger('b'));
            runFrame();

            // Verify
            expect(log).toEqual(['a', 'b']);
        });

        it('should leave the deferred tasks to the next frame', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleDeferredWrite(logger('deferred'));

            // Execute
            scheduler.flushSync();

            // Verify
            expect(log).toEqual(['a']);

            runFrame();
            expect(log).toEqual(['a', 'deferred']);
        });

        it('should keep the animation frame requested while deferred tasks are left', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleDeferredWrite(logger('deferred'));

            // Execute
            scheduler.flushSync();

            // Verify
            expect(frameCallbacks.size).toBe(1);
        });

        it('should not run the other pending tasks from within a running task', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                log.push('a start');
                scheduler.flushSync();
                log.push('a end');
            });
            scheduler.scheduleWrite(logger('b'));

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a start', 'a end', 'b']);
        });

        it('should do nothing when no task is pending', () => {
            // Execute & Verify
            expect(() => scheduler.flushSync()).not.toThrow();
            expect(requestAnimationFrameSpy).not.toHaveBeenCalled();
        });

        it('should run the remaining tasks and throw the first error when tasks throw', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                throw new Error('first');
            });
            scheduler.scheduleWrite(logger('b'));

            // Execute & Verify
            expect(() => scheduler.flushSync()).toThrow('first');
            expect(log).toEqual(['b']);
        });
    });

    describe('destroy', () => {
        it('should drop the pending tasks', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleDeferredWrite(logger('b'));

            // Execute
            scheduler.destroy();
            runFrame();
            scheduler.flushSync();

            // Verify
            expect(log).toEqual([]);
        });

        it('should cancel the requested animation frame', () => {
            // Setup
            scheduler.scheduleWrite(logger('a'));

            // Execute
            scheduler.destroy();

            // Verify
            expect(frameCallbacks.size).toBe(0);
        });

        it('should ignore the tasks scheduled afterwards', () => {
            // Setup
            scheduler.destroy();

            // Execute
            scheduler.scheduleWrite(logger('a'));
            scheduler.scheduleDeferredWrite(logger('b'));
            scheduler.flushSync();
            runFrame();

            // Verify
            expect(log).toEqual([]);
            expect(requestAnimationFrameSpy).not.toHaveBeenCalled();
        });

        it('should drop the tasks that a running task schedules once it has destroyed the scheduler', () => {
            // Setup
            scheduler.scheduleWrite(() => {
                log.push('a');
                scheduler.destroy();
                scheduler.scheduleWrite(logger('a1'));
            });
            scheduler.scheduleWrite(logger('b'));

            // Execute
            runFrame();

            // Verify
            expect(log).toEqual(['a']);
        });

        it('should have no further effect when called more than once', () => {
            // Execute & Verify
            expect(() => {
                scheduler.destroy();
                scheduler.destroy();
            }).not.toThrow();
        });
    });
});
