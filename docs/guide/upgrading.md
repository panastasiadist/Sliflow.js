# Upgrading from 0.1.1

This page lists the changes of 0.2.1 that may alter how an existing slider looks or behaves, and what to do about each
one. The [Changelog](https://github.com/panastasiadist/Sliflow.js/blob/main/CHANGELOG.md) lists every change.

## Timed transitions run at the configured interval

Slides used to switch every other interval, i.e. half as often as configured. They now switch every interval.

If you halved **`data-sliflow-timed-transition-interval`** to compensate, set it back to the interval you actually want.
Otherwise, the slider will now run twice as fast as before.

Timed transitions also pause while the user is swiping, and the interval starts over once the swipe ends.

## Slides are laid out edge to edge

The Sliflow stylesheet now gives every slide `box-sizing: border-box`, `flex-shrink: 0` and no margin. The length of a
slide is measured from the content box of the projector, so any padding or border of the slider element is ignored.

- Remove any `gap` set on the projector and any margins set on slides. They cause slides to be misaligned. To space out
  slides visually, use padding inside each slide.
- Sliflow sets the width (height for vertical sliders) of each slide. Any padding or border of a slide used to be added
  on top of it, making the slide larger than its place, whereas it now takes up space inside it. The content of a padded
  slide therefore has less room than before, so check any content that has a fixed size.
- If you set padding or a border on the slider element, check the result. The slides now fill the area inside them.

## Transition utility classes

The classes that set the duration or easing of **`sliflow-utility-transition`** have been removed. Set the
corresponding [CSS variable](/guide/utility-classes#duration-and-easing) instead. The
**`sliflow-utility-transition`** class itself is still required.

| Removed class                                | Replacement                              |
|----------------------------------------------|------------------------------------------|
| **`sliflow-utility-transition-500`**         | `--sliflow-transition-duration: 500ms;`  |
| **`sliflow-utility-transition-1000`**        | `--sliflow-transition-duration: 1000ms;` |
| **`sliflow-utility-transition-2000`**        | `--sliflow-transition-duration: 2000ms;` |
| **`sliflow-utility-transition-linear`**      | Nothing, as `linear` is the default.     |
| **`sliflow-utility-transition-ease-in-out`** | `--sliflow-transition-easing: ease-in-out;`   |

## The stage element

A **`sliflow-stage`** element, wrapping the slides inside the projector, is no longer supported. It was never documented,
so most sliders don't have one. If yours does, remove it and place the slides directly inside the projector. Otherwise,
the layout breaks, and slides added to or removed from it later go unnoticed.

## Swiping and touch gestures

While swiping is enabled, the slider element gets a `touch-action` style, which lets the browser handle only the
gestures across the swipe axis (`pan-y` for horizontal sliders, `pan-x` for vertical ones) and pinch zoom.

- A **vertical** slider no longer scrolls the page when the user drags along it. If it covers the whole screen, leave
  some page area outside of it, or disable swiping.
- A drag no longer activates the link or control under the pointer when it ends. Code that listens for clicks on slide
  content does not receive the click that ends a drag.
- With a [swipe transition threshold](/guide/swiping#automatic-slide-transitions) configured, a swipe that ends before
  covering it moves back to the current slide. It used to leave the slider between two slides.

## Looping sliders navigate the shortest way

With the [Loop strategy](/guide/replay-strategies#the-loop-strategy), navigating to an absolute slide, e.g. through a
navigation control, now moves the shortest way to it, in either direction, instead of rewinding through every slide in
between. There is nothing to change, unless your design depended on the longer animation.

## Position classes of single-slide sliders

A slider with a single active slide now gets both the **`sliflow-start`** and **`sliflow-end`** classes. If your CSS
or JavaScript uses either class to hide or disable a previous or next control, that control is now disabled in both
directions.

## Changes are applied once per animation frame

Sliflow now applies its changes to the page, such as the state classes of the slider and its slides and the positions of
the slides, together once per animation frame, instead of immediately. **`Sliflow.createSlider()`** still sets the
slider up completely before it returns.

- Code that reads those classes right after a click, a swipe or a switch should wait for the next animation frame
  (e.g. with `requestAnimationFrame()`).
- While a tab is hidden, the browser doesn't run animation frames, so the changes wait until it is visible again.
- The **`sliflow-transitioning`** class lasts for a couple of animation frames of a slide switch, not for the duration of
  the CSS transition. To detect the end of the CSS transition, listen to the `transitionend` event of the projector.

## Invalid option values are ignored

A non-numeric timed transition interval (e.g. `5s`), swipe distance multiplier or swipe transition threshold used to
cause continuous slide switching, broken swiping or swipes that never switched slides. These values are now ignored, so
that, for example, timed transitions stay disabled. Check that your values are plain numbers.

## Browser support

Sliflow has always required the `ResizeObserver` API, although the documentation stated 2017 browsers. The documented
support now starts from 2020, matching the actual requirement. Slider setup fails in browsers lacking `ResizeObserver`
(e.g. before Chrome 64 or Safari 13.1), so load a polyfill before Sliflow if you need to support them.

## TypeScript

The package types now resolve under the `node16`, `nodenext` and `bundler` module resolutions. You can remove any
`declare module` shim or `paths` mapping you added to work around the missing declaration files.
