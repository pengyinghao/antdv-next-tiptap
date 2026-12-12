import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 5) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
        await new Promise((resolve) =>
            typeof requestAnimationFrame === 'function'
                ? requestAnimationFrame(() => resolve(null))
                : setTimeout(resolve, 16)
        )
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

describe('撤销 / 重做禁用态（P2-06）', () => {
    it('[P2-06] 初始没有历史时撤销/重做按钮是 disabled + aria-disabled', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()

        const undo = wrapper.find('button[aria-label="撤销"]')
        const redo = wrapper.find('button[aria-label="重做"]')
        expect(undo.exists()).toBe(true)
        expect(undo.attributes('disabled')).toBeDefined()
        expect(undo.attributes('aria-disabled')).toBe('true')
        expect(redo.attributes('disabled')).toBeDefined()

        wrapper.unmount()
    })

    it('[P2-06] 有编辑历史后撤销可用，撤销后重做可用', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()
        const editor = getEditor(wrapper)

        editor.commands.insertContent('!')
        await nextTick()
        await flush()

        expect(wrapper.find('button[aria-label="撤销"]').attributes('disabled')).toBeUndefined()

        editor.commands.undo()
        await nextTick()
        await flush()

        expect(wrapper.find('button[aria-label="重做"]').attributes('disabled')).toBeUndefined()

        wrapper.unmount()
    })
})
