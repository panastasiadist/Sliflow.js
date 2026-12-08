import ProjectionStrategyTest, {
    ProjectionScenario,
    ResolutionScenario,
    SwitchingScenario,
} from '../__mocks__/ProjectionStrategyTest';
import ProjectionStrategyInterface from '../../lib/Interfaces/ProjectionStrategyInterface';
import SimpleProjectionStrategy from '../../lib/Strategies/SimpleProjectionStrategy';

class SimpleProjectionStrategyTest extends ProjectionStrategyTest {
    // eslint-disable-next-line class-methods-use-this
    protected getProjectionScenarios(): ProjectionScenario[] {
        // Cases:
        // - shouldProject = whether the case should lead to a projection
        // - slideWidth = the width of the slider / every slide
        // - slideCount = the number of slides to use while testing
        // - isRTL = whether the slider should operate in right-to-left mode
        // - requestedOffset = the offset to be requested for projection
        // - expectedOffset = the actual offset expected to be used for projection
        // - array of tuples [index, expected offset] of slides whose projection should be checked
        return [
            {
                // In-bound when isRTL = false:
                // Min Offset: (slideCount-1) * slideWidth * -1
                // Max Offset: 0
                description: 'when projecting in-bound offsets',
                cases: [
                    [true, 100, 2, false, -100, -100, []], // 2nd (100%)
                    [true, 100, 2, false, -50, -50, []], // 1st (50%), 2nd (50%)
                    [true, 100, 2, false, 0, 0, []], // 1st (100%)
                ],
            },
            {
                // In-bound when isRTL = true:
                // Min Offset: 0
                // Max Offset: (slideCount-1) * slideWidth * -1
                description: 'when projecting in-bound offsets (RTL)',
                cases: [
                    [true, 100, 2, true, 100, 100, []], // 2nd (100%)
                    [true, 100, 2, true, 50, 50, []], // 1st (50%), 2nd (50%)
                    [true, 100, 2, true, 0, 0, []], // 1st (100%)
                ],
            },
            {
                // Out-of-bound when isRTL = false: every offset not within the in-bound offset interval
                description: 'when projecting out-of-bound offsets',
                cases: [
                    [false, 100, 2, false, -200, -200, []],
                    [false, 100, 2, false, 200, 200, []],
                ],
            },
            {
                // Out-of-bound when isRTL = true: every offset not within the in-bound offset interval
                description: 'when projecting out-of-bound offsets (RTL)',
                cases: [
                    [false, 100, 2, true, -200, -200, []],
                    [false, 100, 2, true, 200, 200, []],
                ],
            },
        ];
    }

    protected getProjectionStrategy(): ProjectionStrategyInterface {
        return new SimpleProjectionStrategy(this.mockBundle.projector);
    }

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
                description: 'when using out-of-bound (< 0) that should lead to the first slide',
                cases: [
                    [-100, -0, 0, 3, 100, false],
                    [-10, -0, 0, 3, 100, false],
                    [-1, -0, 0, 3, 100, false],
                ],
            },
            {
                description: 'when using out-of-bound (< 0) that should lead to the first slide (RTL)',
                cases: [
                    [-100, 0, 0, 3, 100, true],
                    [-10, 0, 0, 3, 100, true],
                    [-1, 0, 0, 3, 100, true],
                ],
            },
            {
                description:
                    'when using out-of-bound indices (> max in-bound index) that should lead to the last slide',
                cases: [
                    [3, -200, 2, 3, 100, false],
                    [10, -200, 2, 3, 100, false],
                    [100, -200, 2, 3, 100, false],
                ],
            },
            {
                description:
                    'when using out-of-bound indices (> max in-bound index) that should lead to the last slide (RTL)',
                cases: [
                    [3, 200, 2, 3, 100, true],
                    [10, 200, 2, 3, 100, true],
                    [100, 200, 2, 3, 100, true],
                ],
            },
        ];
    }
}

// eslint-disable-next-line no-new
new SimpleProjectionStrategyTest();
