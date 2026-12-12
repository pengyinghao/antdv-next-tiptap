import type { Ref } from 'vue'

import { computed, inject, type InjectionKey } from 'vue'

/** 工具栏 / 浮层 tooltip 的统一进入延迟（秒），宿主可用 tooltipDelay prop 覆盖 */
export const TOOLTIP_ENTER_DELAY = 0.5

/** tooltip 离开延迟（秒）：保持 0.1~0.2 之间，避免鼠标划过时闪烁 */
export const TOOLTIP_LEAVE_DELAY = 0.1

/** 由 tiptap.vue 下发的 tooltipDelay（Ref） */
export const tooltipDelayKey: InjectionKey<Ref<number>> = Symbol('tooltipDelay')

/**
 * 读取当前编辑器的 tooltip 进入延迟。
 * antdv-next 的 Tooltip 用 `mouseEnterDelay ?? 0.1`，所以传 0 表示「立即显示」。
 */
export function useTooltipDelay() {
    const injected = inject(tooltipDelayKey, undefined)
    return computed(() => injected?.value ?? TOOLTIP_ENTER_DELAY)
}
