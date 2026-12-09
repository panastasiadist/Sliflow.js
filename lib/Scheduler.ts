import SchedulerInterface from './Interfaces/SchedulerInterface';

/**
 * A task that waits to be run, along with the key it has been scheduled with, if any.
 *
 * @since 0.2.1
 */
interface ScheduledTask {
    key: unknown;
    task: () => void;
}

/**
 * This class schedules the operations that touch the page, running them together once per animation frame.
 *
 * @since 0.2.1
 */
export default class Scheduler implements SchedulerInterface {
    /**
     * The deferred tasks, which only run in an animation frame, ahead of the tasks that are waiting at that time.
     *
     * @since 0.2.1
     */
    private deferredTasks: ScheduledTask[] = [];

    /**
     * The identifier of the requested animation frame, which is meaningful only if isFrameRequested is true.
     *
     * @since 0.2.1
     */
    private frameRequestId = 0;

    /**
     * Indicates whether the scheduler has been destroyed.
     *
     * @since 0.2.1
     */
    private isDestroyed = false;

    /**
     * Indicates whether an animation frame is requested and has not started yet.
     *
     * @since 0.2.1
     */
    private isFrameRequested = false;

    /**
     * Indicates whether tasks are being run.
     *
     * @since 0.2.1
     */
    private isRunningTasks = false;

    /**
     * The tasks that are waiting to be run, in the order they were scheduled.
     *
     * @since 0.2.1
     */
    private tasks: ScheduledTask[] = [];

    destroy(): void {
        this.isDestroyed = true;

        this.tasks = [];
        this.deferredTasks = [];

        this.cancelFrame();
    }

    flushSync(): void {
        this.runTasks(false);
    }

    scheduleDeferredWrite(task: () => void, key?: unknown): void {
        this.enqueue(this.deferredTasks, task, key);
        this.requestFrame();
    }

    scheduleWrite(task: () => void, key?: unknown): void {
        this.enqueue(this.tasks, task, key);

        // Tasks scheduled while tasks are being run join them, so that no frame is needed for them.
        if (!this.isRunningTasks) {
            this.requestFrame();
        }
    }

    /**
     * Cancels the requested animation frame, if any.
     *
     * @since 0.2.1
     */
    private cancelFrame(): void {
        if (this.isFrameRequested) {
            this.isFrameRequested = false;
            window.cancelAnimationFrame(this.frameRequestId);
        }
    }

    /**
     * Adds a task to a queue, in place of the task that has the same key, if any.
     *
     * @since 0.2.1
     * @param queue - The queue to add the task to.
     * @param task - The function to run.
     * @param key - The key of the task, if any.
     */
    private enqueue(queue: ScheduledTask[], task: () => void, key: unknown): void {
        if (this.isDestroyed) {
            return;
        }

        if (key !== undefined) {
            const index = queue.findIndex((scheduledTask) => scheduledTask.key === key);

            if (index > -1) {
                queue.splice(index, 1);
            }
        }

        queue.push({ key, task });
    }

    /**
     * Requests an animation frame in which to run the tasks, unless one is already requested.
     *
     * @since 0.2.1
     */
    private requestFrame(): void {
        if (this.isFrameRequested || this.isDestroyed) {
            return;
        }

        // The flag is set first, as the frame may start immediately (e.g. in test environments).
        this.isFrameRequested = true;

        this.frameRequestId = window.requestAnimationFrame(() => {
            this.isFrameRequested = false;
            this.runTasks(true);
        });
    }

    /**
     * Runs the waiting tasks, including the ones that they schedule, even if some of them throw an error, and then
     * requests or cancels the animation frame according to the tasks that are left.
     *
     * @since 0.2.1
     * @param includeDeferred - Whether the deferred tasks run as well, ahead of the other ones.
     * @throws The first error thrown by a task, once all the tasks have run.
     */
    private runTasks(includeDeferred: boolean): void {
        // Tasks that call this function while running are not to run other tasks, or the order of the tasks breaks.
        if (this.isRunningTasks || this.isDestroyed) {
            return;
        }

        if (includeDeferred) {
            this.tasks = this.deferredTasks.splice(0).concat(this.tasks);
        }

        // The error is wrapped, as any value may be thrown, including falsy ones.
        let failure: { error: unknown } | null = null;

        this.isRunningTasks = true;

        while (this.tasks.length > 0) {
            const { task } = this.tasks.shift() as ScheduledTask;

            try {
                task();
            } catch (error) {
                // The tasks that follow are still run, as they are independent of it.
                failure = failure || { error };
            }
        }

        this.isRunningTasks = false;

        if (!this.isDestroyed) {
            // Deferred tasks need a frame, while the frame requested for the tasks that have just run is not needed.
            if (this.deferredTasks.length > 0) {
                this.requestFrame();
            } else {
                this.cancelFrame();
            }
        }

        if (failure) {
            throw failure.error;
        }
    }
}
