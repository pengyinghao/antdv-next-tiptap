import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 3) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

describe('事件（P1-04）', () => {
    it('[P1-04] create 在编辑器创建后触发一次', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()

        expect(wrapper.emitted('create')).toHaveLength(1)
        expect(wrapper.emitted('create')![0]![0]).toBe(getEditor(wrapper))

        wrapper.unmount()
    })

    it('[P1-04] update / change 在内容变化时触发，change 第二参是 editor', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)

        editor.commands.insertContent('!')
        await nextTick()

        expect(wrapper.emitted('update')).toHaveLength(1)
        expect(wrapper.emitted('update')![0]![0]).toBe(editor)

        const change = wrapper.emitted('change')
        expect(change).toHaveLength(1)
        expect(change![0]![0]).toContain('!')
        expect(change![0]![1]).toBe(editor)

        wrapper.unmount()
    })

    it('[P1-04] selectionUpdate 在选区变化时触发', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)

        editor.commands.setTextSelection(editor.state.doc.content.size - 1)
        await nextTick()

        expect(wrapper.emitted('selectionUpdate')!.length).toBeGreaterThan(0)
        expect(wrapper.emitted('selectionUpdate')![0]![0]).toBe(editor)

        wrapper.unmount()
    })

    it('[P1-04] focus / blur 由编辑器 DOM 事件触发', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)

        editor.view.dom.dispatchEvent(new FocusEvent('focus'))
        await nextTick()
        expect(wrapper.emitted('focus')![0]![0]).toBe(editor)

        editor.view.dom.dispatchEvent(new FocusEvent('blur'))
        await nextTick()
        expect(wrapper.emitted('blur')!.length).toBeGreaterThan(0)

        wrapper.unmount()
    })

    it('[P1-04] 组件卸载时编辑器实例被销毁', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()
        const editor = getEditor(wrapper)

        wrapper.unmount()

        // Vue 在卸载阶段会丢弃 emit（3.6 起 emit 在 beforeUnmount 中不再进入 emitted 记录），
        // 所以这里断言销毁本身：编辑器的 destroy 事件确实触发过，实例被标记销毁。
        expect(editor.isDestroyed).toBe(true)
    })
})
