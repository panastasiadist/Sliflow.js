/**
 * This interface should be implemented by a service that schedules the operations that touch the page (e.g. changes of
 * offsets, styles, classes and attributes), so that they are performed together, once per animation frame.
 *
 * @since 0.2.1
 */
export default interface SchedulerInterface {
    /**
     * Stops the scheduler, dropping all the tasks that are waiting to run. Tasks scheduled afterward are ignored.
     *
     * @since 0.2.1
     */
    destroy(): void;

    /**
     * Runs the tasks that are waiting to be run in the next animation frame (see scheduleWrite()) immediately, in the
     * order they were scheduled, along with the tasks that they schedule. It's meant for changes that must be applied
     * before the browser paints (e.g. in a ResizeObserver callback) or before the code that follows depends on them.
     * Deferred tasks (see scheduleDeferredWrite()) are not run. Calling it while tasks are running has no effect.
     *
     * @since 0.2.1
     * @throws The first error thrown by a task, once all the tasks have run.
     */
    flushSync(): void;

    /**
     * Schedules a task that is held back from the timing of scheduleWrite(): it runs in a later animation frame, never
     * in the frame that is running when it's scheduled and never when flushSync() is called. A task that has to follow
     * another one across frames schedules its successor from within itself. The tasks that share a key replace each
     * other in the same way as the ones of scheduleWrite(), but only among the deferred tasks.
     *
     * @since 0.2.1
     * @param task - The function to run.
     * @param key - An optional key. Of the deferred tasks that share a key, only the last scheduled one runs.
     */
    scheduleDeferredWrite(task: () => void, key?: unknown): void;

    /**
     * Schedules a task to run in the next animation frame, or in the one that is running, after the tasks that are
     * already waiting. All tasks of a frame are run together before the browser paints. A task scheduled with the key
     * of another waiting task replaces it, and is considered scheduled at that time.
     *
     * @since 0.2.1
     * @param task - The function to run.
     * @param key - An optional key. Of the tasks that share a key, only the last scheduled one runs.
     */
    scheduleWrite(task: () => void, key?: unknown): void;
}
