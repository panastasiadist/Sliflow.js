# Changelog

## Unreleased

### Added

- `Sliflow.createSlider()` accepts an optional configuration object, whose options override the corresponding
  `data-sliflow-*` attributes of the slider element.
- Sliders can be destroyed through their `destroy()` method, stopping their activity and undoing the changes they have
  made to their HTML elements.

### Fixed

- TypeScript types being broken for consumers of the package, due to most of the declaration files not being published
  and their relative imports lacking file extensions.
- Clicking an element nested within a navigation control (e.g. an icon within a button) not navigating.
- Navigation controls added after the slider was created, outside its slides, not navigating.
- Changes to the `display` style of a slide or the `direction` style of the slider being misdetected when its `style`
  attribute contains values with semicolons or colons, such as `url()` values.
- A slider with a single active slide not getting the `sliflow-end` class, along with `sliflow-start`.
- The `sliflow-utility-transition-ease-in-out` class applying a `linear` timing function instead of `ease-in-out`.
- Timed transitions occurring every other interval, i.e. slides switching half as often as configured.
- A non-numeric timed transition interval (e.g. `5s`) switching slides continuously, instead of disabling timed
  transitions.
- Dragging an image or link of a slide with the mouse leaving the slider stuck in a swipe, following the mouse without
  a button being pressed.
- Touch gestures cancelled by the browser leaving the slider stuck in a swipe, and the browser handling touch gestures
  along the swipe axis itself, e.g. scrolling the page instead of swiping a vertical slider.
- Non-primary mouse buttons starting a swipe.
- A non-numeric swipe distance multiplier (e.g. `2x`) breaking swiping, instead of being ignored.
- A non-numeric swipe transition threshold (e.g. `10px`) making swipes snap back without ever switching slide, instead
  of being ignored.
- Swipes falling short of the swipe transition threshold leaving the slider between two slides, instead of moving back to
  the current one.
- Dragging a slide with the mouse activating the link or control under the pointer.
- The `orientationMode` and `replayStrategy` options of the configuration object not affecting the layout, e.g. a slider
  configured as vertical through it laying out its slides horizontally.
- Slides not getting their state classes, when the active slides are replaced or reordered without their number or the
  current index changing.
- Showing or hiding a slide through its `hidden` attribute going unnoticed.
- Timed transitions switching slides while they are being swiped, or shortly after. The interval now starts over once a
  swipe ends.
- Looping sliders showing overlapping slides after being resized.
- Sliders with an initial slide other than the first one showing the first one on load, and then visibly moving to the
  initial one.

## 0.1.1 - May 16, 2024

First release.
