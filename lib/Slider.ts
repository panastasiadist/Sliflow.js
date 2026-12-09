import './main.css';
import Bus from './Bus';
import Runtime from './Runtime';
import Scheduler from './Scheduler';
import BusEvent from './Enums/BusEvent';
import Projector from './Projector';
import Configuration from './Configuration';
import ProjectorInterface from './Interfaces/ProjectorInterface';
import ProjectionStrategyInterface from './Interfaces/ProjectionStrategyInterface';
import SwipePlugin from './Plugins/SwipePlugin';
import NavigationPlugin from './Plugins/NavigationPlugin';
import StateUpdatePlugin from './Plugins/StateUpdatePlugin';
import SlideRefreshPlugin from './Plugins/SlideRefreshPlugin';
import ResizeRefreshPlugin from './Plugins/ResizeRefreshPlugin';
import TimedTransitionPlugin from './Plugins/TimedTransitionPlugin';
import DirectionRefreshPlugin from './Plugins/DirectionRefreshPlugin';
import LoopProjectionStrategy from './Strategies/LoopProjectionStrategy';
import SimpleProjectionStrategy from './Strategies/SimpleProjectionStrategy';
import RewindProjectionStrategy from './Strategies/RewindProjectionStrategy';

/**
 * The projection strategies, mapped to the values of the replayStrategy configuration option that select them.
 *
 * @since 0.2.1
 */
const projectionStrategies = new Map<string, new (projector: ProjectorInterface) => ProjectionStrategyInterface>([
    ['none', SimpleProjectionStrategy],
    ['rewind', RewindProjectionStrategy],
    ['loop', LoopProjectionStrategy],
]);

/**
 * The plugins that provide necessary or optional functionality, in the order of their initialization.
 *
 * @since 0.2.1
 */
const plugins = [
    DirectionRefreshPlugin,
    NavigationPlugin,
    ResizeRefreshPlugin,
    SlideRefreshPlugin,
    StateUpdatePlugin,
    SwipePlugin,
    TimedTransitionPlugin,
];

/**
 * The configuration options that the stylesheet depends on, mapped to the attributes of the slider element through
 * which it selects their values.
 *
 * @since 0.2.1
 */
const styledAttributes = new Map<string, string>([
    ['orientationMode', 'data-sliflow-orientation-mode'],
    ['replayStrategy', 'data-sliflow-replay-strategy'],
]);

/**
 * The Slider class encapsulate logic and controls for a single slider instance.
 * It ties together various aspects of the slider functionality.
 *
 * @since 0.1.0
 */
export default class Slider {
    /**
     * The functions that undo the setup of the slider.
     *
     * @since 0.2.1
     */
    private teardownFunctions: (() => void)[] = [];

    /**
     * Constructor for this class.
     *
     * @since 0.1.0
     * @param element - The HTML element on which this instance will operate.
     * @param config - An optional set of configuration options that will override any attributes present on the
     * slider's HTML element. The "orientationMode" and "replayStrategy" options are also set as the corresponding
     * attributes of the element (since 0.2.1), as its layout depends on them.
     * @throws Error - If unable to create a Slider instance, for example, when not running in a browser environment or
     * due to the provided element not being properly structured or missing required child elements.
     */
    constructor(element: HTMLElement, config: Record<string, unknown> = {}) {
        if (typeof window === 'undefined') {
            throw new Error('No browser environment');
        }

        const bus = new Bus();

        const scheduler = new Scheduler();

        const configuration = new Configuration(element, config);

        const runtime = new Runtime(
            element,
            window.getComputedStyle(element).direction === 'rtl',
            configuration.getValue<string>('orientationMode', 'horizontal') === 'horizontal',
        );

        // Determine the projection strategy that corresponds to the configured replay strategy.
        const ProjectionStrategy = projectionStrategies.get(configuration.getValue<string>('replayStrategy', 'none'));

        if (!ProjectionStrategy) {
            throw new Error('Invalid configuration');
        }

        // Reflect the options the stylesheet depends on to the slider element, so that options of the configuration
        // object affect the layout as well. This precedes the creation of the projector, which measures the layout.
        styledAttributes.forEach((attribute, key) => {
            const value = configuration.getValue<string | null>(key, null);

            if (value !== null) {
                const previousValue = element.getAttribute(attribute);
                scheduler.scheduleWrite(() => element.setAttribute(attribute, value));

                this.teardownFunctions.push(() => {
                    scheduler.scheduleWrite(() => {
                        if (previousValue === null) {
                            element.removeAttribute(attribute);
                        } else {
                            element.setAttribute(attribute, previousValue);
                        }
                    });
                });
            }
        });

        // Apply the attributes before the creation of the projector, which measures the layout.
        scheduler.flushSync();

        const projector = new Projector(runtime, bus, scheduler);

        projector.setProjectionStrategy(new ProjectionStrategy(projector));

        const initializedPlugins = plugins.map((Plugin) => {
            const plugin = new Plugin(runtime, configuration, projector, bus, scheduler);
            plugin.init();

            return plugin;
        });

        // The plugins are destroyed first, as they may still need the projector in order to clean up.
        this.teardownFunctions.unshift(() => {
            initializedPlugins.forEach((plugin) => plugin.destroy());
            projector.destroy();
        });

        // The scheduler is stopped last, once the teardown functions have scheduled the changes that restore the HTML
        // elements. These are applied right away, rather than in the next animation frame, and nothing waiting for a
        // later frame (e.g. a step of a switch) runs.
        this.teardownFunctions.push(() => {
            scheduler.flushSync();
            scheduler.destroy();
        });

        // Switch to the slide defined by the initialSlideIndex configuration option, once the plugins are listening and
        // before the slider is shown as ready, so that no other slide is seen first.
        projector.switchInstantly(configuration.getValue('initialSlideIndex', 0));

        // Apply the changes of the setup (e.g. the sizes of the slides) before the slider is shown as ready.
        scheduler.flushSync();

        // Notify the bus that setup is complete and the slider is ready.
        bus.notify(BusEvent.SLIDER_READY);

        // Apply the changes of the plugins that follow from it (e.g. the ready class) before returning.
        scheduler.flushSync();
    }

    /**
     * Destroys the slider, stopping all of its activity and returning its HTML elements to the state they were in
     * before it was created. Note that the stylesheet hides the slides of a slider that isn't ready. Calling this more
     * than once has no further effect.
     *
     * @since 0.2.1
     */
    destroy(): void {
        this.teardownFunctions.splice(0).forEach((teardown) => teardown());
    }
}
