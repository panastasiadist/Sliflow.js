# Navigation

## Overview

Sliflow empowers developers to incorporate navigation controls into their Sliflow-powered sliders. It offers a way for
HTML elements within a slider's DOM to prompt the slider to navigate to specific slides based on their indices, or to
slides relative to the current one, by using relative indices, when clicked.

## Usage

1. Insert the required number of HTML controls such as buttons, links, etc., within a slider's HTML and style them as
   needed.
2. Mark the controls with the **`data-sliflow-navigation-target="[ABSOLUTE_OR_RELATIVE_ZERO_BASED_SLIDE_INDEX]"`** HTML
   attribute, replacing the **[ABSOLUTE_OR_RELATIVE_ZERO_BASED_SLIDE_INDEX]** part with an absolute index value like
   "0", "1", or a relative index value like "-1", "+1", etc.
3. When a user clicks on a navigation control marked with an absolute slide index, the slider will transition to the
   associated slide. With the [Loop strategy](/guide/replay-strategies#the-loop-strategy), the slider transitions the
   shortest way to that slide, in either direction, rather than rewinding through all slides in between.
4. If a user clicks on a navigation control marked with a relative **N** slide index, the slider will transition to the
   slide that is positioned **N** places before or after the current slide, depending on the sign of the relative index.

Navigation controls may contain other elements, such as icons or text, and clicking on any of them counts as clicking on
the control. Controls can also be added to or removed from the slider's HTML at any time.

## Examples

The controls of these examples are placed outside the window of the slides, by wrapping the Projector in a
[Viewport](/guide/core-concepts#viewport).

### Absolute Navigation Controls

```html

<div class="sliflow">
    <div class="sliflow-viewport">
        <div class="sliflow-projector">
            <!-- Insert slides here. -->
        </div>
    </div>
    <div>
        <button data-sliflow-navigation-target="3">Switch to the 4th slide</button>
    </div>
</div>
```

When clicked, the above control will instruct Sliflow to navigate the user to the 4th slide, on the condition that one
exists.

### Relative Navigation Controls

```html

<div class="sliflow">
    <button data-sliflow-navigation-target="-1">PREVIOUS</button>
    <div class="sliflow-viewport">
        <div class="sliflow-projector">
            <!-- Insert slides here. -->
        </div>
    </div>
    <button data-sliflow-navigation-target="+1">NEXT</button>
</div>
```

When clicked, the above controls will instruct Sliflow to navigate the user to the slide positioned before or after the 
current slide.

### Overlaid Navigation Controls

Controls can also be shown over the slides, by positioning them absolutely. As they don't take up any space of the
slider, no Viewport is needed.

**HTML**

```html

<div class="sliflow">
    <div class="sliflow-projector">
        <!-- Insert slides here. -->
    </div>
    <button class="previous" data-sliflow-navigation-target="-1">PREVIOUS</button>
    <button class="next" data-sliflow-navigation-target="+1">NEXT</button>
</div>
```

**CSS**

```css
.previous,
.next {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    /* Keep the controls above the slides. */
    z-index: 1;
}

.previous {
    left: 10px;
}

.next {
    right: 10px;
}
```

:::info
[Replay Strategies](/guide/replay-strategies) play a crucial role in the outcome of clicking a navigation control.
:::
