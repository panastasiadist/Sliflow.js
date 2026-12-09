import { it, jest, expect, describe, afterEach, beforeAll } from '@jest/globals';
import { createPluginMockBundle, PluginMockBundle } from './createPluginMockBundle';
import Slide from '../../lib/Slide';
import ProjectionStrategyInterface from '../../lib/Interfaces/ProjectionStrategyInterface';
import setupRuntimeMock from './setupRuntimeMock';

// slideIndex, slideOffset
type ProjectionCaseSlide = [number, number];

// shouldProject, slideWidth, slideCount, isRTL, requestedOffset, expectedOffset, slides
type ProjectionCase = [boolean, number, number, boolean, number, number, ProjectionCaseSlide[]];

export type ProjectionScenario = {
    cases: ProjectionCase[];
    description: string;
};

// activeSlideIndex, currentSlideIndex, slideCount, expectedSlideIndex
type ResolutionCase = [number, number, number, number];

export type ResolutionScenario = {
    cases: ResolutionCase[];
    description: string;
};

// targetIndex, expectedOffset, expectedSlideIndex, slideCount, slideWidth, isRTL
type SwitchingCase = [number, number, number, number, number, boolean];

export type SwitchingScenario = {
    cases: SwitchingCase[];
    description: string;
};

export default abstract class ProjectionStrategyTest {
    protected mockBundle: PluginMockBundle;

    constructor() {
        beforeAll(() => {
            this.mockBundle = createPluginMockBundle();
        });

        afterEach(() => {
            jest.clearAllMocks();
        });

        describe(this.constructor.name, () => {
            describe('project', () => {
                this.getProjectionScenarios().forEach((scenario: ProjectionScenario) => {
                    describe(scenario.description, () => {
                        scenario.cases.forEach((item: ProjectionCase) => this.testProjection(...item));
                    });
                });

                this.defineCustomProjectionTests();
            });

            describe('resolveSlideIndex', () => {
                this.getResolutionScenarios().forEach((scenario: ResolutionScenario) => {
                    describe(scenario.description, () => {
                        scenario.cases.forEach((item: ResolutionCase) => this.testSlideIndexResolution(...item));
                    });
                });
            });

            describe('switch', () => {
                this.getSwitchingScenarios().forEach((scenario: SwitchingScenario) => {
                    describe(scenario.description, () => {
                        scenario.cases.forEach((item: SwitchingCase) => this.testSwitching(...item));
                    });
                });

                this.defineCustomSwitchingTests();
            });
        });
    }

    /**
     * Defines custom tests of project(), i.e. tests that don't fit the format of the projection scenarios. It's invoked
     * within the describe block of project(), and defines no tests by default.
     */

    protected defineCustomProjectionTests(): void {}

    /**
     * Defines custom tests of switch(), i.e. tests that don't fit the format of the switching scenarios. It's invoked
     * within the describe block of switch(), and defines no tests by default.
     */

    protected defineCustomSwitchingTests(): void {}

    private testProjection(
        shouldProject: boolean,
        slideWidth: number,
        slideCount: number,
        isRTL: boolean,
        requestedOffset: number,
        expectedOffset: number,
        slides: ProjectionCaseSlide[],
    ) {
        it(`should ${shouldProject ? '' : 'not '}project offset ${requestedOffset} to ${expectedOffset} offset`, () => {
            const bundle = this.mockBundle;

            // Setup
            setupRuntimeMock(bundle.runtime, undefined, () => isRTL, undefined);

            (bundle.projector.getSlideLength as jest.MockedFunction<() => number>).mockReturnValue(slideWidth);

            (bundle.projector.getOffsetInterval as jest.MockedFunction<() => number>).mockReturnValue(
                (slideCount - 1) * slideWidth,
            );

            (bundle.projector.getSlides as jest.MockedFunction<(activeOnly?: boolean) => Slide[]>).mockReturnValue(
                new Array(slideCount).fill({
                    setOffset: jest.fn(),
                    getIsActive: () => true,
                }),
            );

            // Execute
            this.getProjectionStrategy().project(requestedOffset);

            // Verify
            if (shouldProject) {
                expect(bundle.projector.setOffset).toHaveBeenCalledWith(expectedOffset);
            } else {
                expect(bundle.projector.setOffset).not.toHaveBeenCalled();
            }

            slides.forEach((slide) => {
                const [slideIndex, slideOffset] = slide;
                expect(this.mockBundle.projector.getSlides()[slideIndex].setOffset).toHaveBeenCalledWith(
                    slideOffset,
                    true,
                );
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
            expect(this.getProjectionStrategy().resolveSlideIndex(activeSlideIndex)).toBe(expectedSlideIndex);
        });
    }

    private testSwitching(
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
                () => new Array(slideCount).fill({ setOffset: jest.fn(), getIsActive: () => true }),
            );

            (bundle.projector.getSlideLength as jest.MockedFunction<() => number>).mockImplementation(() => slideWidth);

            // Execute
            this.getProjectionStrategy().switch(targetIndex);

            // Verify
            expect(bundle.projector.getSlideLength).toHaveBeenCalled();
            expect(bundle.projector.project).toHaveBeenCalledWith(expectedOffset, false);
            expect(bundle.projector.setCurrentSlide).toHaveBeenCalledWith(expectedSlideIndex);
        });
    }

    protected abstract getProjectionScenarios(): ProjectionScenario[];

    protected abstract getProjectionStrategy(): ProjectionStrategyInterface;

    protected abstract getResolutionScenarios(): ResolutionScenario[];

    protected abstract getSwitchingScenarios(): SwitchingScenario[];
}
