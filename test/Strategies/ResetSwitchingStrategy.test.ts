import SwitchingStrategyTest, { ResolutionScenario, SwitchingScenario } from '../__mocks__/SwitchingStrategyTest';
import SwitchingStrategyInterface from '../../lib/Interfaces/SwitchingStrategyInterface';
import ResetSwitchingStrategy from '../../lib/Strategies/ResetSwitchingStrategy';

class ResetSwitchingStrategyTest extends SwitchingStrategyTest {
    // eslint-disable-next-line class-methods-use-this
    protected getResolutionScenarios(): ResolutionScenario[] {
        // Cases:
        // - activeSlideIndex = the active slide index to resolve
        // - currentSlideIndex = the current slide index of the projector
        // - slideCount = the number of slides to use while testing
        // - expectedSlideIndex = the slide index the active slide index is expected to be resolved to
        return [
            {
                description: 'when using in-bound indices that should be resolved to themselves',
                cases: [
                    [0, 0, 3, 0],
                    [1, 0, 3, 1],
                    [2, 1, 3, 2],
                ],
            },
            {
                description: 'when using out-of-bound indices that should be resolved to themselves (left to switch())',
                cases: [
                    [3, 0, 3, 3],
                    [5, 2, 3, 5],
                ],
            },
        ];
    }

    // eslint-disable-next-line class-methods-use-this
    protected getSwitchingScenarios(): SwitchingScenario[] {
        return [
            {
                description: 'when using in-bound indices',
                cases: [
                    [0, -0, 0, 3, 100, false],
                    [1, -100, 1, 3, 100, false],
                    [2, -200, 2, 3, 100, false],
                ],
            },
            {
                description: 'when using out-of-bound indices (< 0)',
                cases: [
                    [-1, -200, 2, 3, 100, false],
                    [-2, -100, 1, 3, 100, false],
                    [-3, -0, 0, 3, 100, false],
                ],
            },
            {
                description: 'when using out-of-bound indices (> max in-bound index)',
                cases: [
                    [3, -0, 0, 3, 100, false],
                    [4, -100, 1, 3, 100, false],
                    [5, -200, 2, 3, 100, false],
                ],
            },
        ];
    }

    protected getSwitchingStrategy(): SwitchingStrategyInterface {
        return new ResetSwitchingStrategy(this.mockBundle.projector);
    }
}

// eslint-disable-next-line no-new
new ResetSwitchingStrategyTest();
