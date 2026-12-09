import { it, jest, expect } from '@jest/globals';
import ProjectionStrategyTest, {
    ProjectionScenario,
    ResolutionScenario,
    SwitchingScenario,
} from '../__mocks__/ProjectionStrategyTest';
import ProjectionStrategyInterface from '../../lib/Interfaces/ProjectionStrategyInterface';
import LoopProjectionStrategy from '../../lib/Strategies/LoopProjectionStrategy';
import Slide from '../../lib/Slide';
import setupRuntimeMock from '../__mocks__/setupRuntimeMock';
import { PluginMockBundle } from '../__mocks__/createPluginMockBundle';

function createSlides(count: number): Slide[] {
    return [...Array(count).keys()].map(
        () =>
            ({
                setOffset: jest.fn(),
                getIsActive: () => true,
            }) as unknown as Slide,
    );
}

function setupSlides(bundle: PluginMockBundle, slides: Slide[], isRTL = false): void {
    setupRuntimeMock(
        bundle.runtime,
        undefined,
        () => isRTL,
        () => true,
    );

    (bundle.projector.getSlideLength as jest.MockedFunction<() => number>).mockReturnValue(100);
    (bundle.projector.getSlides as jest.MockedFunction<(activeOnly?: boolean) => Slide[]>).mockImplementation(
        () => slides,
    );
}

class LoopProjectionStrategyTest extends ProjectionStrategyTest {
    protected defineCustomProjectionTests(): void {
        it('should reset (set to 0) the offset of inactive slides', () => {
            const { projector } = this.mockBundle;

            const slideLength = 100;

            const slides = new Array(2).fill({
                setOffset: jest.fn(),
                getIsActive: () => false,
            });

            const offsetInterval = (slides.length - 1) * slideLength;

            // Setup
            setupRuntimeMock(
                this.mockBundle.runtime,
                undefined,
                () => false,
                () => true,
            );

            (projector.getSlideLength as jest.MockedFunction<() => number>).mockReturnValue(slideLength);

            (projector.getOffsetInterval as jest.MockedFunction<() => number>).mockReturnValue(offsetInterval);

            (projector.getSlides as jest.MockedFunction<(activeOnly?: boolean) => Slide[]>).mockImplementation(
                (activeOnly = true) => (activeOnly ? [] : slides),
            );

            this.getProjectionStrategy().project(0);

            slides.forEach((slide) => {
                expect(slide.setOffset).toHaveBeenCalledWith(0, true);
                // expect(slide.setOffset).toHaveBeenCalledTimes(1);
            });
        });

        it('should reset the offsets of all active slides when the set of active slides changes', () => {
            // Setup
            const slides = createSlides(3);
            setupSlides(this.mockBundle, slides);
            const strategy = this.getProjectionStrategy();

            // Project past the last slide, so that the first slide is positioned after the last one.
            strategy.project(-300);
            expect(slides[0].setOffset).toHaveBeenLastCalledWith(300, true);

            // A slide is added.
            const newSlides = [...slides, ...createSlides(1)];
            setupSlides(this.mockBundle, newSlides);
            jest.clearAllMocks();

            // Execute
            // Project the 2nd slide (virtual index 5 for 4 slides).
            strategy.project(-500);

            // Verify
            // The first slide should not remain positioned after the last one; the 2nd slide should be positioned.
            newSlides.forEach((slide) => expect(slide.setOffset).toHaveBeenCalledWith(0, true));
            expect(slides[0].setOffset).toHaveBeenLastCalledWith(0, true);
            expect(newSlides[1].setOffset).toHaveBeenLastCalledWith(400, true);
        });

        it('should reset the offsets of all active slides when the text direction changes', () => {
            // Setup
            const slides = createSlides(3);
            setupSlides(this.mockBundle, slides);
            const strategy = this.getProjectionStrategy();

            // Project past the last slide, so that the first slide is positioned after the last one.
            strategy.project(-300);
            expect(slides[0].setOffset).toHaveBeenLastCalledWith(300, true);

            // The text direction changes to RTL.
            setupSlides(this.mockBundle, slides, true);
            jest.clearAllMocks();

            // Execute
            // Project the 2nd slide past the last one, in RTL (virtual index 4).
            strategy.project(400);

            // Verify
            // The first slide should not remain positioned according to the previous direction.
            slides.forEach((slide) => expect(slide.setOffset).toHaveBeenCalledWith(0, true));
            expect(slides[0].setOffset).toHaveBeenLastCalledWith(0, true);
            expect(slides[1].setOffset).toHaveBeenLastCalledWith(-300, true);
        });

        it('should reset the offsets of all active slides when the slide length changes', () => {
            // Setup
            const slides = createSlides(3);
            setupSlides(this.mockBundle, slides);
            const strategy = this.getProjectionStrategy();

            // Project the 2nd slide past the last one and go back, so that it stays positioned after the last one.
            strategy.project(-400);
            strategy.project(-300);

            // The slider is resized.
            (this.mockBundle.projector.getSlideLength as jest.MockedFunction<() => number>).mockReturnValue(110);
            jest.clearAllMocks();

            // Execute
            // Project the same slide (virtual index 3) with the new length.
            strategy.project(-330);

            // Verify
            // The 2nd slide should not remain positioned according to the previous length.
            expect(slides[1].setOffset).toHaveBeenLastCalledWith(0, true);
            expect(slides[0].setOffset).toHaveBeenLastCalledWith(330, true);
        });

        it('should keep the offsets of previously positioned slides while the active slides are unchanged', () => {
            // Setup
            const slides = createSlides(3);
            setupSlides(this.mockBundle, slides);
            const strategy = this.getProjectionStrategy();

            strategy.project(-300);
            jest.clearAllMocks();

            // Execute
            strategy.project(-400);

            // Verify
            // The first slide (positioned after the last one) is the neighbor of the projected 2nd slide.
            expect(slides[0].setOffset).not.toHaveBeenCalled();
            expect(slides[1].setOffset).toHaveBeenLastCalledWith(300, true);
        });
    }

    protected defineCustomSwitchingTests(): void {
        const SLIDE_LENGTH = 100;

        // slideCount, currentIndex, targetIndex, isRTL
        it.each([
            [5, 0, 1, false],
            [5, 0, 1, true],
            [5, 0, 3, false],
            [5, 3, 6, false],
            [5, 3, 6, true],
            [5, 1, -1, false],
            [5, 1, -1, true],
            [5, 6, 3, false],
            [5, -2, 2, false],
            [3, 2, 2, false],
        ])(
            'should place a slide at every virtual position of a switch (slide count: %s, from: %s, to: %s, RTL: %s)',
            (slideCount: number, currentIndex: number, targetIndex: number, isRTL: boolean) => {
                // Setup
                const { projector } = this.mockBundle;
                const slides = createSlides(slideCount);
                const coefficient = isRTL ? 1 : -1;

                setupSlides(this.mockBundle, slides, isRTL);
                (projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockReturnValue(currentIndex);

                // Execute
                this.getProjectionStrategy().switch(targetIndex);

                // Verify
                for (
                    let index = Math.min(currentIndex, targetIndex);
                    index <= Math.max(currentIndex, targetIndex);
                    index += 1
                ) {
                    const slideIndex = ((index % slideCount) + slideCount) % slideCount;

                    expect(slides[slideIndex].setOffset).toHaveBeenLastCalledWith(
                        (slideIndex - index) * SLIDE_LENGTH * coefficient,
                        true,
                    );
                }
            },
        );

        it('should not let the projection that follows a switch undo the placement of the slides', () => {
            // Setup
            const { projector } = this.mockBundle;
            const slides = createSlides(5);
            const strategy = this.getProjectionStrategy();

            setupSlides(this.mockBundle, slides);
            (projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockReturnValue(3);
            (projector.project as jest.MockedFunction<(offset: number) => void>).mockImplementationOnce((offset) =>
                strategy.project(offset),
            );

            // Execute
            // The strategy has not projected anything yet, so that its projection (called by the switch through the
            // projector) considers all offsets stale and would reset them, unless the placement has taken care of it.
            strategy.switch(6);

            // Verify
            // The first slide, which is not the target one, stays placed at the virtual position 5.
            expect(slides[0].setOffset).toHaveBeenLastCalledWith(500, true);
        });

        it('should place the slides before projecting', () => {
            // Setup
            const { projector } = this.mockBundle;
            const slides = createSlides(5);

            setupSlides(this.mockBundle, slides);
            (projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockReturnValue(3);

            // Execute
            this.getProjectionStrategy().switch(6);

            // Verify
            const lastPlacementOrder = Math.max(
                ...slides.flatMap((slide) => (slide.setOffset as jest.Mock).mock.invocationCallOrder),
            );

            expect(lastPlacementOrder).toBeLessThan((projector.project as jest.Mock).mock.invocationCallOrder[0]);
        });

        it('should place only as many slides as there are, ending with the target, when the switch is longer', () => {
            // Setup
            const { projector } = this.mockBundle;
            const slides = createSlides(3);

            setupSlides(this.mockBundle, slides);
            (projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockReturnValue(0);

            // Execute
            this.getProjectionStrategy().switch(7);

            // Verify
            // The slides of the virtual positions 5, 6 and 7 (the last three before the target).
            expect(slides[2].setOffset).toHaveBeenLastCalledWith(300, true);
            expect(slides[0].setOffset).toHaveBeenLastCalledWith(600, true);
            expect(slides[1].setOffset).toHaveBeenLastCalledWith(600, true);
        });

        it('should place no slide when there is a single slide', () => {
            // Setup
            const { projector } = this.mockBundle;
            const slides = createSlides(1);

            setupSlides(this.mockBundle, slides);
            (projector.getCurrentSlideIndex as jest.MockedFunction<() => number>).mockReturnValue(0);

            // Execute
            this.getProjectionStrategy().switch(3);

            // Verify
            expect(slides[0].setOffset).not.toHaveBeenCalled();
            expect(projector.project).not.toHaveBeenCalled();
        });
    }

    protected getProjectionScenarios(): ProjectionScenario[] {
        // Cases:
        // - shouldProject = whether the case should lead to a projection
        // - slideWidth = the width of the slider / every slide
        // - slideCount = the number of slides to use while testing\
        // - isRTL = whether the slider should operate in right-to-left mode
        // - requestedOffset = the offset to be requested for projection
        // - expectedOffset = the actual offset expected to be used for projection
        // - array of tuples [index, expected offset] of slides whose projection should be checked
        return [
            {
                description: 'when projecting with no slides',
                cases: [
                    [false, 100, 0, false, 0, 0, []], // In-bound projection: 1st (100%)
                ],
            },
            {
                description: 'when projecting with no slides (RTL)',
                cases: [
                    [false, 100, 0, true, 0, 0, []], // In-bound projection: 1st (100%)
                ],
            },
            {
                description: 'when projecting with slides of zero length',
                cases: [
                    [false, 0, 3, false, 0, 0, []], // In-bound projection: 1st (100%)
                ],
            },
            {
                description: 'when projecting with slides of zero length (RTL)',
                cases: [
                    [false, 0, 3, true, 0, 0, []], // In-bound projection: 1st (100%)
                ],
            },
            {
                description: 'when projecting in-bound offsets',
                cases: [
                    [true, 100, 3, false, -200, -200, []], // In-bound projection: 3rd (100%)
                    [true, 100, 3, false, -150, -150, []], // In-bound projection: 2nd (50%), 3rd (50%)
                    [true, 100, 3, false, -100, -100, []], // In-bound projection: 2nd (100%)
                    [true, 100, 3, false, -50, -50, []], // In-bound projection: 1st (50%), 2nd (50%)
                    [true, 100, 3, false, 0, 0, []], // In-bound projection: 1st (100%)
                ],
            },
            {
                description: 'when projecting in-bound offsets (RTL)',
                cases: [
                    [true, 100, 3, true, 200, 200, []], // In-bound projection: 3rd (100%)
                    [true, 100, 3, true, 150, 150, []], // In-bound projection: 2nd (50%), 3rd (50%)
                    [true, 100, 3, true, 100, 100, []], // In-bound projection: 2nd (100%)
                    [true, 100, 3, true, 50, 50, []], // In-bound projection: 1st (50%), 2nd (50%)
                    [true, 100, 3, true, 0, 0, []], // In-bound projection: 1st (100%)
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when projecting out-of-bound offsets (< 0) that should lead to slide looping starting from the last one, continuing backward',
                cases: [
                    [true, 100, 3, false, -800, -800, [[2, 600]]], // 2nd loop cycle projection: 3rd (100%)
                    [true, 100, 3, false, -750, -750, [[2, 600]]], // 2nd loop cycle projection: 2nd (50%), 3rd (50%)
                    [true, 100, 3, false, -700, -700, [[1, 600]]], // 2nd loop cycle projection: 2nd (100%)
                    [true, 100, 3, false, -650, -650, [[1, 600]]], // 2nd loop cycle projection: 1st (50%), 2nd (50%)
                    [true, 100, 3, false, -600, -600, [[0, 600]]], // 2nd loop cycle projection: 1st (100%)
                    [true, 100, 3, false, -550, -550, [[0, 600]]], // 2nd loop cycle projection: 3rd (50%), 1st (50%)
                    [true, 100, 3, false, -500, -500, [[2, 300]]], // 1st loop cycle projection: 3rd (100%)
                    [true, 100, 3, false, -450, -450, [[2, 300]]], // 1st loop cycle projection: 2nd (50%), 3rd (50%)
                    [true, 100, 3, false, -400, -400, [[1, 300]]], // 1st loop cycle projection: 2nd (100%)
                    [true, 100, 3, false, -350, -350, [[1, 300]]], // 1st loop cycle projection: 1st (50%), 2nd (50%)
                    [true, 100, 3, false, -300, -300, [[0, 300]]], // 1st loop cycle projection: 1st (100%)
                    [true, 100, 3, false, -250, -250, [[0, 300]]], // 1st loop cycle projection: 3rd (50%), 1st (50%)
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when projecting out-of-bound offsets (> max in-bound offset) that should lead to slide looping starting from the last one, continuing backward (RTL)',
                cases: [
                    [true, 100, 3, true, 800, 800, [[2, -600]]], // 2nd loop cycle projection: 3rd (100%)
                    [true, 100, 3, true, 750, 750, [[2, -600]]], // 2nd loop cycle projection: 2nd (50%), 3rd (50%)
                    [true, 100, 3, true, 700, 700, [[1, -600]]], // 2nd loop cycle projection: 2nd (100%)
                    [true, 100, 3, true, 650, 650, [[1, -600]]], // 2nd loop cycle projection: 1st (50%), 2nd (50%)
                    [true, 100, 3, true, 600, 600, [[0, -600]]], // 2nd loop cycle projection: 1st (100%)
                    [true, 100, 3, true, 550, 550, [[0, -600]]], // 2nd loop cycle projection: 3rd (50%), 1st (50%)
                    [true, 100, 3, true, 500, 500, [[2, -300]]], // 1st loop cycle projection: 3rd (100%)
                    [true, 100, 3, true, 450, 450, [[2, -300]]], // 1st loop cycle projection: 2nd (50%), 3rd (50%)
                    [true, 100, 3, true, 400, 400, [[1, -300]]], // 1st loop cycle projection: 2nd (100%)
                    [true, 100, 3, true, 350, 350, [[1, -300]]], // 1st loop cycle projection: 1st (50%), 2nd (50%)
                    [true, 100, 3, true, 300, 300, [[0, -300]]], // 1st loop cycle projection: 1st (100%)
                    [true, 100, 3, true, 250, 250, [[0, -300]]], // 1st loop cycle projection: 3rd (50%), 1st (50%)
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when projecting out-of-bound offsets (> max in-bound offset) that should lead to slide looping starting from the first one, continuing forward',
                cases: [
                    [true, 100, 3, false, 50, 50, [[2, -300]]], // 1st loop cycle projection: 1st (50%), 3rd (50%)
                    [true, 100, 3, false, 100, 100, [[2, -300]]], // 1st loop cycle projection: 3rd (100%)
                    [true, 100, 3, false, 150, 150, [[1, -300]]], // 1st loop cycle projection: 3rd (50%), 2nd (50%)
                    [true, 100, 3, false, 200, 200, [[1, -300]]], // 1st loop cycle projection: 2nd (100%)
                    [true, 100, 3, false, 250, 250, [[0, -300]]], // 1st loop cycle projection: 2nd (50%), 1st (50%)
                    [true, 100, 3, false, 300, 300, [[0, -300]]], // 1st loop cycle projection: 1st (100%)
                    [true, 100, 3, false, 350, 350, [[2, -600]]], // 2nd loop cycle projection: 1st (50%), 3rd (50%)
                    [true, 100, 3, false, 400, 400, [[2, -600]]], // 2nd loop cycle projection: 3rd (100%)
                    [true, 100, 3, false, 450, 450, [[1, -600]]], // 2nd loop cycle projection: 3rd (50%), 2nd (50%)
                    [true, 100, 3, false, 500, 500, [[1, -600]]], // 2nd loop cycle projection: 2nd (100%)
                    [true, 100, 3, false, 550, 550, [[0, -600]]], // 2nd loop cycle projection: 2nd (50%), 1st (50%)
                    [true, 100, 3, false, 600, 600, [[0, -600]]], // 2nd loop cycle projection: 1st (100%)
                ],
            },
            {
                description:
                    // eslint-disable-next-line max-len
                    'when projecting out-of-bound offsets (< 0>) that should lead to slide looping starting from the first one, continuing forward (RTL)',
                cases: [
                    [true, 100, 3, true, -50, -50, [[2, 300]]], // 1st loop cycle projection: 1st (50%), 3rd (50%)
                    [true, 100, 3, true, -100, -100, [[2, 300]]], // 1st loop cycle projection: 3rd (100%)
                    [true, 100, 3, true, -150, -150, [[1, 300]]], // 1st loop cycle projection: 3rd (50%), 2nd (50%)
                    [true, 100, 3, true, -200, -200, [[1, 300]]], // 1st loop cycle projection: 2nd (100%)
                    [true, 100, 3, true, -250, -250, [[0, 300]]], // 1st loop cycle projection: 2nd (50%), 1st (50%)
                    [true, 100, 3, true, -300, -300, [[0, 300]]], // 1st loop cycle projection: 1st (100%)
                    [true, 100, 3, true, -350, -350, [[2, 600]]], // 2nd loop cycle projection: 1st (50%), 3rd (50%)
                    [true, 100, 3, true, -400, -400, [[2, 600]]], // 2nd loop cycle projection: 3rd (100%)
                    [true, 100, 3, true, -450, -450, [[1, 600]]], // 2nd loop cycle projection: 3rd (50%), 2nd (50%)
                    [true, 100, 3, true, -500, -500, [[1, 600]]], // 2nd loop cycle projection: 2nd (100%)
                    [true, 100, 3, true, -550, -550, [[0, 600]]], // 2nd loop cycle projection: 2nd (50%), 1st (50%)
                    [true, 100, 3, true, -600, -600, [[0, 600]]], // 2nd loop cycle projection: 1st (100%)
                ],
            },
        ];
    }

    protected getProjectionStrategy(): ProjectionStrategyInterface {
        return new LoopProjectionStrategy(this.mockBundle.projector);
    }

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
}

new LoopProjectionStrategyTest();
