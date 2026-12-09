import { jest } from '@jest/globals';
import Bus from './Bus';
import Runtime from './Runtime';
import Projector from './Projector';
import Configuration from './Configuration';
import Scheduler from '../../lib/Scheduler';
import BusInterface from '../../lib/Interfaces/BusInterface';
import RuntimeInterface from '../../lib/Interfaces/RuntimeInterface';
import ProjectorInterface from '../../lib/Interfaces/ProjectorInterface';
import SchedulerInterface from '../../lib/Interfaces/SchedulerInterface';
import ConfigurationInterface from '../../lib/Interfaces/ConfigurationInterface';

export interface PluginMockBundle {
    bus: BusInterface;
    configuration: ConfigurationInterface;
    projector: ProjectorInterface;
    runtime: RuntimeInterface;
    scheduler: SchedulerInterface;
}

export function createPluginMockBundle(
    element: HTMLElement = document.createElement('div'),
    isRTL = false,
    isHorizontal = true,
): PluginMockBundle {
    const bus = new Bus();
    const runtime = new Runtime(element, isRTL, isHorizontal);
    const scheduler = new Scheduler();
    const projector = new Projector(runtime, bus, scheduler);

    (projector.getRuntime as jest.MockedFunction<() => RuntimeInterface>).mockReturnValue(runtime);

    return {
        bus,
        runtime,
        projector,
        configuration: new Configuration(element),
        scheduler,
    };
}
