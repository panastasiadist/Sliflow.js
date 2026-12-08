import { it, jest, expect, describe, afterEach, beforeAll } from '@jest/globals';
import { createPluginMockBundle, PluginMockBundle } from './createPluginMockBundle';
import Slide from '../../lib/Slide';
import SwitchingStrategyInterface from '../../lib/Interfaces/SwitchingStrategyInterface';
import setupRuntimeMock from './setupRuntimeMock';

// targetIndex, expectedOffset, expectedSlideIndex, slideCount, slideWidth, isRTL
type SwitchingCase = [number, number, number, number, number, boolean];

export type SwitchingScenario = {
    cases: SwitchingCase[];
    description: string;
};

// activeSlideIndex, currentSlideIndex, slideCount, expectedSlideIndex
type ResolutionCase = [number, number, number, number];

export type ResolutionScenario = {
    cases: ResolutionCase[];
    description: string;
};

export default abstract class SwitchingStrategyTest {
    protected mockBundle: PluginMockBundle;

    constructor() {
        beforeAll(() => {
            this.mockBundle = createPluginMockBundle();
        });

        afterEach(() => {
            jest.clearAllMocks();
        });

        describe(this.constructor.name, () => {
            describe('switch', () => {
                this.getSwitchingScenarios().forEach((scenario: SwitchingScenario) => {
                    describe(scenario.description, () => {
                        scenario.cases.forEach((item: SwitchingCase) => this.testSwitchingStrategy(...item));
                    });
                });
            });

            describe('resolveSlideIndex', () => {
                this.getResolutionScenarios().forEach((scenario: ResolutionScenario) => {
                    describe(scenario.description, () => {
                        scenario.cases.forEach((item: ResolutionCase) => this.testSlideIndexResolution(...item));
                    });
                });
            });
        });
    }

    private testSlideIndexResolution(
        activeSlideIndex: number,
        currentSlideIndex: number,
        slideCount: number,
        expectedSlideIndex: number,
    ) {
        const title =
            `should resolve active slide index ${activeSlideIndex} to slide index ${expectedSlideIndex} ` +
            `(current slide index: ${currentSlideIndex}, slide count: ${slideCount})`;

        it(title, () => {
            // Setup
            const { projector } = this.mockBundle;

            (projector.getSlides as jest.MockedFunction<(activeOnly?: boolean) => Slide[]>).mockImplementation(() =>
                new Array(slideCount).fill(null),
            );

            (projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockImplementation(
                () => currentSlideIndex,
            );

            // Execute & Verify
            expect(this.getSwitchingStrategy().resolveSlideIndex(activeSlideIndex)).toBe(expectedSlideIndex);
        });
    }

    private testSwitchingStrategy(
        targetIndex: number,
        expectedOffset: number,
        expectedSlideIndex: number,
        slideCount: number,
        slideWidth: number,
        isRTL: boolean,
    ) {
        it(`should project to ${expectedOffset} and set active slide to ${expectedSlideIndex}`, () => {
            // Setup
            const bundle = this.mockBundle;

            setupRuntimeMock(
                bundle.runtime,
                undefined,
                () => isRTL,
                () => true,
            );

            (bundle.projector.getSlides as jest.MockedFunction<(activeOnly?: boolean) => Slide[]>).mockImplementation(
                () => new Array(slideCount).fill(null),
            );

            (bundle.projector.getSlideLength as jest.MockedFunction<() => number>).mockImplementation(() => slideWidth);

            // Execute
            this.getSwitchingStrategy().switch(targetIndex);

            // Verify
            expect(bundle.projector.getSlideLength).toHaveBeenCalled();
            expect(bundle.projector.project).toHaveBeenCalledWith(expectedOffset, false);
            expect(bundle.projector.setCurrentSlide).toHaveBeenCalledWith(expectedSlideIndex);
            expect(bundle.projector.setCurrentSlideIndex).toHaveBeenCalledWith(expectedSlideIndex);
        });
    }

    protected abstract getResolutionScenarios(): ResolutionScenario[];

    protected abstract getSwitchingScenarios(): SwitchingScenario[];

    protected abstract getSwitchingStrategy(): SwitchingStrategyInterface;
}
