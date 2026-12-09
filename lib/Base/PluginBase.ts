import BusInterface from '../Interfaces/BusInterface';
import ConfigurationInterface from '../Interfaces/ConfigurationInterface';
import RuntimeInterface from '../Interfaces/RuntimeInterface';
import ProjectorInterface from '../Interfaces/ProjectorInterface';
import SchedulerInterface from '../Interfaces/SchedulerInterface';

/**
 * This class should be inherited by plugin classes.
 *
 * @since 0.1.0
 */
export default abstract class PluginBase {
    /**
     * The functions that undo what the plugin has set up.
     *
     * @since 0.2.1
     */
    private cleanups: (() => void)[] = [];

    /**
     * Constructor for this class.
     *
     * @since 0.1.0
     * @param runtime - The runtime service to be used by subclasses.
     * @param configuration - The configuration service to be used by subclasses.
     * @param projector - The projector service to be used by subclasses.
     * @param bus - The bus service to be used by subclasses.
     * @param scheduler - The scheduler service to be used by subclasses (since 0.2.1).
     */
    constructor(
        protected readonly runtime: RuntimeInterface,
        protected readonly configuration: ConfigurationInterface,
        protected readonly projector: ProjectorInterface,
        protected readonly bus: BusInterface,
        protected readonly scheduler: SchedulerInterface,
    ) {}

    /**
     * Undoes everything that the plugin has set up (e.g. event listeners, observers and timers), as registered by
     * addCleanup().
     *
     * @since 0.2.1
     */
    destroy(): void {
        this.cleanups.splice(0).forEach((cleanup) => cleanup());
    }

    /**
     * Registers a function that undoes something the plugin has set up, to be called once the plugin is destroyed.
     *
     * @since 0.2.1
     * @param cleanup - The function to call.
     */
    protected addCleanup(cleanup: () => void): void {
        this.cleanups.push(cleanup);
    }

    /**
     * This method should be implemented by subclasses.
     * It acts as a means for a plugin to carry out initialization tasks.
     *
     * @since 0.1.0
     */
    abstract init(): void;
}
