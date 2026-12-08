import PluginBase from '../Base/PluginBase';
import isClassAttributeChanged from '../Utilities/isClassAttributeChanged';
import isStyleAttributeChanged from '../Utilities/isStyleAttributeChanged';

/**
 * Plugin that allows the Projector to become informed should any changes in the text direction arise.
 *
 * @since 0.1.0
 */
export default class DirectionRefreshPlugin extends PluginBase {
    init(): void {
        const observer = new MutationObserver((records: MutationRecord[]) => this.onDirectionChangeEvent(records));

        this.addCleanup(() => observer.disconnect());

        // The text direction of the slider may be determined by the slider element itself or any of its ancestors,
        // either through the dir attribute, an inline style, or a class to which CSS rules apply. Observe all of them.
        let element: HTMLElement | null = this.runtime.getSliderElement();

        while (element) {
            observer.observe(element, {
                attributes: true,
                attributeOldValue: true,
                attributeFilter: ['dir', 'class', 'style'],
            });

            element = element.parentElement;
        }
    }

    /**
     * Handles attribute mutation events that could indicate that the slider should be informed of any changes in the
     * text direction.
     *
     * @since 0.1.0
     * @param records - An array of MutationRecord objects.
     */
    private onDirectionChangeEvent(records: MutationRecord[]): void {
        // Disregard changes that cannot affect the text direction, to avoid unnecessary processing. Among others,
        // this includes changes of the slider's own (reserved) classes, which take place during every slide transition.
        const updated = records.some((record) => {
            switch (record.attributeName) {
                case 'dir':
                    return record.oldValue !== (record.target as HTMLElement).getAttribute('dir');
                case 'class':
                    return isClassAttributeChanged(record);
                case 'style':
                    return isStyleAttributeChanged(record, ['direction']);
                default:
                    return false;
            }
        });

        if (!updated) {
            return;
        }

        // While something may have changed, it does not necessarily mean that the text direction has changed.
        const isRTL = getComputedStyle(this.runtime.getSliderElement()).direction === 'rtl';

        if (this.runtime.getIsRTL() === isRTL) {
            return;
        }

        // Re-project the current slide synchronously, as the slides have already been laid out in the new direction.
        this.runtime.setIsRTL(isRTL);
        this.projector.realign();
    }
}
