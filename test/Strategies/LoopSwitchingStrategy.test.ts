import SwitchingStrategyTest, { ResolutionScenario, SwitchingScenario } from '../__mocks__/SwitchingStrategyTest';
import SwitchingStrategyInterface from '../../lib/Interfaces/SwitchingStrategyInterface';
import LoopSwitchingStrategy from '../../lib/Strategies/LoopSwitchingStrategy';

class LoopSwitchingStrategyTest extends SwitchingStrategyTest {
    // eslint-disable-next-line class-methods-use-this
    protected getResolutionScenarios(): ResolutionScenario[] {
        // Cases:
        // - activeSlideIndex = the active slide index to resolve
        // - currentSlideIndex = the current slide index of the projector
        // - slideCount = the number of slides to use while testing
        // - expectedSlideIndex = the slide index the active slide index is expected to be resolved to
        return [
            {
                description: 'when resolving the current slide that should be resolved to the current slide index',
                cases: [
                    [1, 1, 3, 1],
                    [1, 16, 5, 16],
                    [2, -3, 5, -3],
                ],
            },
            {
                description: 'when resolving another slide that should be resolved to the closest slide index',
                cases: [
                    [2, 16, 5, 17],
                    [0, 16, 5, 15],
                    [4, 16, 5, 14],
                    [0, 2, 3, 3],
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when the slide count has changed that should be resolved to the closest slide index, preferring forward on ties',
                cases: [[5, 14, 6, 17]],
            },
            {
                description: 'when there are no slides that should be resolved to the active slide index as is',
                cases: [[0, 7, 0, 0]],
            },
        ];
    }

    // eslint-disable-next-line class-methods-use-this
    protected getSwitchingScenarios(): SwitchingScenario[] {
        // Cases:
        // - targetIndex = the slide index to request during testing
        // - expectedOffset = the offset that should be projected because of the requested target slide index
        // - expectedSlideIndex = the index of the resulted slide because of the requested target slide index
        // - slideCount = the number of slides to use while testing
        // - slideWidth = the width of the slider / every slide
        // - isRTL = whether the slider should operate in right-to-left mode
        return [
            {
                description: 'when using in-bound indices that should lead to the associated slide',
                cases: [
                    [0, -0, 0, 3, 100, false],
                    [1, -100, 1, 3, 100, false],
                    [2, -200, 2, 3, 100, false],
                ],
            },
            {
                description: 'when using in-bound indices that should lead to the associated slide (RTL)',
                cases: [
                    [0, 0, 0, 3, 100, true],
                    [1, 100, 1, 3, 100, true],
                    [2, 200, 2, 3, 100, true],
                ],
            },
            {
                description:
                    'when using out-of-bound indices (< 0) that should lead to loop slides starting from the last one',
                cases: [
                    [-1, 100, -1, 3, 100, false],
                    [-2, 200, -2, 3, 100, false],
                    [-3, 300, -3, 3, 100, false],
                    [-4, 400, -4, 3, 100, false],
                    [-5, 500, -5, 3, 100, false],
                    [-6, 600, -6, 3, 100, false],
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when using out-of-bound indices (< 0) that should lead to loop slides starting from the last one (RTL)',
                cases: [
                    [-1, -100, -1, 3, 100, true],
                    [-2, -200, -2, 3, 100, true],
                    [-3, -300, -3, 3, 100, true],
                    [-4, -400, -4, 3, 100, true],
                    [-5, -500, -5, 3, 100, true],
                    [-6, -600, -6, 3, 100, true],
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when using out-of-bound indices (> max in-bound index) that should lead to loop slides starting from the first one',
                cases: [
                    [3, -300, 3, 3, 100, false],
                    [4, -400, 4, 3, 100, false],
                    [5, -500, 5, 3, 100, false],
                    [6, -600, 6, 3, 100, false],
                    [7, -700, 7, 3, 100, false],
                    [8, -800, 8, 3, 100, false],
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when using out-of-bound indices (> max in-bound index) that should lead to loop slides starting from the first one (RTL)',
                cases: [
                    [3, 300, 3, 3, 100, true],
                    [4, 400, 4, 3, 100, true],
                    [5, 500, 5, 3, 100, true],
                    [6, 600, 6, 3, 100, true],
                    [7, 700, 7, 3, 100, true],
                    [8, 800, 8, 3, 100, true],
                ],
            },
        ];
    }

    protected getSwitchingStrategy(): SwitchingStrategyInterface {
        return new LoopSwitchingStrategy(this.mockBundle.projector);
    }
}

// eslint-disable-next-line no-new
new LoopSwitchingStrategyTest();
