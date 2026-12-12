import type { Ref } from 'vue'

import { nextTick, watch } from 'vue'

/** 有 focus() 方法的元素 / 组件实例（a-input 等） */
export interface FocusableLike {
    focus?: () => void
}

/**
 * 弹窗焦点管理：
 * - 打开时记住触发元素，聚焦第一个可操作项
 * - 关闭时把焦点还给触发元素（Esc / 取消 / 确定都走同一条路径）
 */
export function useDialogFocus(options: {
    open: Ref<boolean>
    /** 打开后要聚焦的输入框（a-input 实例或原生元素） */
    firstField?: Ref<unknown>
    /** 关闭后要还回焦点的触发元素；不传则用打开时的 document.activeElement */
    trigger?: Ref<unknown>
}) {
    let remembered: FocusableLike | null = null

    watch(options.open, async (visible) => {
        if (visible) {
            const active =
                typeof document !== 'undefined'
                    ? (document.activeElement as FocusableLike | null)
                    : null
            remembered = (options.trigger?.value as FocusableLike | undefined) ?? active
            await nextTick()
            ;(options.firstField?.value as FocusableLike | undefined)?.focus?.()
            return
        }

        const target = (options.trigger?.value as FocusableLike | undefined) ?? remembered
        remembered = null
        await nextTick()
        target?.focus?.()
    })
}
