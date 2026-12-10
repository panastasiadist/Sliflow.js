# Utility Classes

## Overview

Sliflow is designed with simplicity and widespread use cases in mind. That's why it includes several utility classes
designed to offer common functionality.

## Images

One typical use case involves sliders displaying images as slide content. These images normally completely fill the
slider's window. To ensure this, developers can apply the **`sliflow-utility-cover`** class to each **`img`** element
directly enclosed within a Slide HTML element.

**Example:**

```html

<div class="sliflow">
    <div class="sliflow-projector">
        <div class="sliflow-slide">
            <!-- Insert the URL for an image -->
            <img src="" class="sliflow-utility-cover">
        </div>
        <!-- Repeat the previous block for additional slides -->
    </div>
</div>
```

## Slide Transitions

The **`sliflow-utility-transition`** class, applied to the Slider element, animates the switching of slides. The
transition doesn't apply while the user is swiping the slider.

```html

<div class="sliflow sliflow-utility-transition">
    <div class="sliflow-projector">
        <!-- Insert slides here. -->
    </div>
</div>
```

### Duration and easing

The transition can be adjusted through the following CSS variables:

| Variable                            | Default      | Accepts                                  |
|-------------------------------------|--------------|------------------------------------------|
| **`--sliflow-transition-duration`** | **`250ms`**  | Any CSS duration, e.g. `600ms` or `1s`.  |
| **`--sliflow-transition-easing`**   | **`linear`** | Any CSS easing function, e.g. `ease-out`. |

```css

.sliflow {
    --sliflow-transition-duration: 600ms;
    --sliflow-transition-easing: ease-out;
}
```

Like any CSS variable, they are inherited, so setting them on an element affects all sliders within it. They only take
effect on sliders that have the **`sliflow-utility-transition`** class.

:::info
Visit the [Effects & Transitions](/guide/effects-transitions) section to learn more.
:::
