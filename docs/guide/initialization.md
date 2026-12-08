# Initialization

## Overview

Developers can initialize a Sliflow instance for a specific HTML block by calling the **`Sliflow.createSlider()`**
JavaScript function, preferably within a **`try-catch`** block.

## In-Page Initialization

### Per Slider

```javascript
(function() {
    window.addEventListener('load', () => {
        const element = document.getElementById("Sliflow"); // or another way of retrieving an HTML element.
        
        // The try-catch serves as a way to handle any inability to initialize a slider for the specific element.
        // This may happen when the HTML element does not exist or its improperly formed.
        try {
            Sliflow.createSlider(element);
        } catch (e) {}
    });
})();
```

### Per Page

Alternatively, one could initialize all Sliflow HTML blocks at once:

```javascript
/**
 * The following JavaScript snippet is required only once within a page.
 * It finds all Sliflow-oriented HTML blocks and activates a Sliflow instance for each of them.
 * Moreover, the snippet can be located everywhere within the page, but it is recommended that you place it as close to the </body> tag as possible.
 */
(function() {
    window.addEventListener('load', () => {
        document.querySelectorAll('.sliflow').forEach((element) => {
            try {
                Sliflow.createSlider(element);
            } catch (e) {}
        });
    });
})();
```

## Configuration Object

Every option that can be set through a reserved **`data-sliflow-*`** HTML attribute of the slider element can also be
passed to **`Sliflow.createSlider()`** as part of an optional configuration object. Each option is named after its
attribute, without the **`data-sliflow-`** prefix and in camelCase. For instance, the **`replayStrategy`** option
corresponds to the **`data-sliflow-replay-strategy`** attribute.

```javascript
Sliflow.createSlider(element, {
    replayStrategy: 'loop',
    swipe: true,
    timedTransitionInterval: 3,
});
```

The options of the configuration object take precedence over the corresponding attributes of the slider element, while
any attributes without a corresponding option still apply. Option values may be strings, numbers or booleans, and are
interpreted the same way as the values of the attributes; options whose value is **`undefined`** or **`null`** are
ignored.

Because the layout of the slider depends on them, the **`orientationMode`** and **`replayStrategy`** options are also
set as the corresponding attributes of the slider element, replacing any existing values.

## Destroying a Slider

**`Sliflow.createSlider()`** returns the slider it creates. Call its **`destroy()`** method when you no longer need it,
for instance before a single-page application removes its HTML block:

```javascript
const slider = Sliflow.createSlider(element);

// Later on...
slider.destroy();
```

Destroying a slider stops its timed transitions, observers and event listeners, and removes the classes and inline
styles it has added, so that a new slider can be created for the same element.

:::info
The Sliflow stylesheet hides the slides of a slider that is not ready, so they are no longer visible after the slider is
destroyed.
:::
