import type { Editor } from '@tiptap/vue-3'

import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import type { AEditorExpose } from '../tiptapProps'

import AEditor from '../tiptap.vue'

const flush = async (times = 5) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器实例尚未创建')
    return editor
}

const extensionNames = (editor: Editor) => editor.extensionManager.extensions.map((e) => e.name)

afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('recreateEditor 竞态与生命周期修复（B0-01）', () => {
    it('[B0-01] 重建编辑器时正确触发 destroy（旧实例）与 create（新实例），并优先用 JSON 恢复内容', async () => {
        const destroySpy = vi.fn<(editor: Editor) => void>()
        const createSpy = vi.fn<(editor: Editor) => void>()
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hello <strong>world</strong></p>' },
            attrs: { onDestroy: destroySpy, onCreate: createSpy }
        })
        await flush()

        const before = getEditor(wrapper)
        const jsonSpy = vi.spyOn(before, 'getJSON')
        expect(createSpy).toHaveBeenCalledTimes(1)
        expect(createSpy).toHaveBeenLastCalledWith(before)

        await wrapper.setProps({ disabledPlugins: ['strike'] })
        await flush()

        const after = getEditor(wrapper)
        expect(after).not.toBe(before)
        expect(before.isDestroyed).toBe(true)
        expect(jsonSpy).toHaveBeenCalled()
        expect(destroySpy).toHaveBeenCalledTimes(1)
        expect(destroySpy).toHaveBeenCalledWith(before)
        expect(createSpy).toHaveBeenCalledTimes(2)
        expect(createSpy).toHaveBeenLastCalledWith(after)
        expect(after.getHTML()).toContain('<strong>world</strong>')

        wrapper.unmount()
    })

    it('[B0-01] 重建 await nextTick 期间卸载组件不会泄漏新编辑器实例', async () => {
        const createSpy = vi.fn<(editor: Editor) => void>()
        const destroySpy = vi.fn<(editor: Editor) => void>()
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>keep</p>' },
            attrs: { onCreate: createSpy, onDestroy: destroySpy }
        })
        await flush()
        const initial = getEditor(wrapper)

        void wrapper.setProps({ disabledPlugins: ['italic'] })
        await nextTick()
        // 在 recreateEditor 内的 await nextTick() 尚未恢复时立即卸载
        wrapper.unmount()
        await flush()

        expect(initial.isDestroyed).toBe(true)
        expect(createSpy).toHaveBeenCalledTimes(1)
        // Vue 3.6 起组件卸载阶段不会再向外部 attrs 派发 emit，这里确认未泄漏新实例即可
    })

    it('[B0-01] 同一 tick 连续变更两次 disabledPlugins 时最终生效为第二次配置', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>race</p>' } })
        await flush()

        void wrapper.setProps({ disabledPlugins: ['italic'] })
        void wrapper.setProps({ disabledPlugins: ['strike'] })
        await nextTick()
        await flush()

        const after = getEditor(wrapper)
        expect(extensionNames(after)).toContain('italic')
        expect(extensionNames(after)).not.toContain('strike')
        expect(after.getHTML()).toContain('race')

        wrapper.unmount()
    })

    it('[B0-01] 文档包含表格时动态禁用 table 插件能降级 HTML 重建而不抛错', async () => {
        const wrapper = mount(AEditor, {
            props: {
                modelValue:
                    '<table><tbody><tr><th>H</th></tr><tr><td>Cell</td></tr></tbody></table>'
            }
        })
        await flush()

        await wrapper.setProps({ disabledPlugins: ['table'] })
        await flush()

        const after = getEditor(wrapper)
        expect(extensionNames(after)).not.toContain('table')
        expect(after.getText()).toContain('H')
        expect(after.getText()).toContain('Cell')

        wrapper.unmount()
    })
})
