# Changelog

## 0.2.1 - December 10, 2026

### Added

- `Sliflow.createSlider()` accepts an optional configuration object, whose options override the corresponding
  `data-sliflow-*` attributes of the slider element.
- Sliders can be destroyed through their `destroy()` method, stopping their activity and undoing the changes they have
  made to their HTML elements.
- An optional `sliflow-viewport` element can wrap the projector, restricting the window that shows the slides to a part
  of the slider, so that other elements of the slider, such as navigation controls, can be laid out around it.

### Changed

- Slides are now sized from the inner area of the projector element, instead of the outer box of the slider element.
  Padding and borders on the slider, CSS transforms on the slider or its ancestors, and other elements laid out next
  to the projector no longer affect the slide size.
- The stylesheet now sets `box-sizing: border-box`, `flex-shrink: 0` and `margin: 0` on slides, and `min-width: 0` on
  the projector, so that slides always span exactly the projector's width or height.
- Changes to the page, such as the state classes of the slider and its slides and the positions of the slides, are now
  applied together once per animation frame, instead of immediately. While a tab is hidden, they wait until it is
  visible again.
- The `sliflow-utility-transition-500`, `-1000`, `-2000`, `-linear` and `-ease-in-out` classes are replaced by the
  `--sliflow-transition-duration` and `--sliflow-transition-easing` CSS variables, which accept any duration and easing.
- The undocumented `sliflow-stage` element, which could wrap the slides inside the projector, is no longer supported.
  Slides are now direct content of the projector.

See [Upgrading from 0.1.1](https://panastasiadist.github.io/Sliflow.js/guide/upgrading) for what the changes of this
release mean for existing sliders.

### Fixed

- Slides drifting out of alignment when they had padding, borders or margins, or when the slide strip didn't fit the
  projector.
- Resizes being missed or applied late, including size changes that happen right after the slider is created. The
  current slide is now realigned before the next repaint, without being animated by transition utility classes.
- Slides added, removed, shown or hidden during a transition being ignored. Such changes are now applied once the
  transition finishes.
- Slides shown or hidden (e.g. by a media query) right after the slider is created being ignored.
- Page resizes triggering a slide switch even when the visible slides hadn't changed, which could override the initial
  slide.
- Loop sliders rewinding across all slides when slides were added, removed, shown or hidden, or when navigating to a
  slide by its number (e.g. through an indicator). They now take the shortest way to the slide.
- Loop sliders showing blank space during a transition across the end of the strip, when switching more than one slide
  at a time.
- Loop slides overlapping after the slider was resized, or after the number of visible slides or the text direction
  changed.
- Text direction changes being missed when made through a `dir` attribute on any ancestor of the slider, a class, or
  an inline `direction` style.
- Overlapping slide switches and swipes ending the "transitioning" state early, and mouse or touch events without a
  swipe (e.g. the mouse leaving the slider) ending it while a transition was still running.
- Clicking an element nested within a navigation control (e.g. an icon within a button) not navigating.
- Navigation controls added after the slider was created, outside its slides, not navigating.
- Changes to the `display` style of a slide or the `direction` style of the slider being misdetected when its `style`
  attribute contains values with semicolons or colons, such as `url()` values.
- A slider with a single active slide not getting the `sliflow-end` class, along with `sliflow-start`.
- TypeScript types being broken for consumers of the package, due to most of the declaration files not being published
  and their relative imports lacking file extensions.
- Timed transitions occurring every other interval, i.e. slides switching half as often as configured.
- A non-numeric timed transition interval (e.g. `5s`) switching slides continuously, instead of disabling timed
  transitions.
- Dragging an image or link of a slide with the mouse leaving the slider stuck in a swipe, following the mouse without
  a button being pressed.
- Touch gestures cancelled by the browser leaving the slider stuck in a swipe, and the browser handling touch gestures
  along the swipe axis itself, e.g. scrolling the page instead of swiping a vertical slider.
- Non-primary mouse buttons starting a swipe.
- A non-numeric swipe distance multiplier (e.g. `2x`) breaking swiping, instead of being ignored.
- Swipes falling short of the swipe transition threshold leaving the slider between two slides, instead of moving back
  to the current one.
- Dragging a slide with the mouse activating the link or control under the pointer.
- Slides not getting their state classes, when the active slides are replaced or reordered without their number or the
  current index changing.
- Showing or hiding a slide through its `hidden` attribute going unnoticed.
- Timed transitions switching slides while they are being swiped, or shortly after. The interval now starts over once a
  swipe ends.
- Sliders with an initial slide other than the first one showing the first one on load, and then visibly moving to the
  initial one.
- TypeScript projects failing to type-check `import 'sliflow/styles'` (error TS2882), as the stylesheet had no type
  declarations.
- The `types` condition of the package's main export being listed after `import` and `require`, so that TypeScript
  reached the type declarations only after failing to find them next to the JavaScript.

### Documentation

- The "Upgrading from 0.1.1" guide lists the changes that may alter how existing sliders look or behave.
- The `sliflow-transitioning` class is documented as lasting for the steps of a slide switch, a couple of animation
  frames, rather than for the duration of the CSS transition.
- Spacing between slides (`gap`, margins) is documented as unsupported.
- The custom transition example of "Effects & Transitions" no longer applies the transition during swipes.
- The cover utility class in the Getting Started guide is corrected to `sliflow-utility-cover`.
- Browser compatibility now states the `ResizeObserver` support that the library requires, in addition to ES2015.

## 0.1.1 - May 16, 2024

First release.
