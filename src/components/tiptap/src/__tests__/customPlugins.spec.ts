import { Extension, type AnyExtension } from '@tiptap/core'
import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import type { EditorPlugin, ToolbarItem } from '../extensions/types'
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

const extensionNames = (wrapper: VueWrapper) =>
    getEditor(wrapper).extensionManager.extensions.map((e) => e.name)

const customExtension = (name: string): AnyExtension => Extension.create({ name })

describe('可注入自定义扩展与工具栏（P1-02）', () => {
    it('[P1-02] plugins 与内置插件合并：扩展被安装且自定义工具栏按钮渲染出来', async () => {
        const plugin: EditorPlugin = {
            extensions: [customExtension('customPluginExtension')],
            toolbar: [
                {
                    type: 'component',
                    render: () => h('span', { class: 'custom-tool' }, 'CUSTOM')
                }
            ]
        }
        const wrapper = mount(AEditor, { props: { modelValue: '', plugins: [plugin] } })
        await flush()

        expect(extensionNames(wrapper)).toContain('customPluginExtension')
        expect(wrapper.find('.custom-tool').text()).toBe('CUSTOM')
        // 内置工具栏仍在
        expect(wrapper.findAll('.toolbar-btn').length).toBeGreaterThan(0)

        wrapper.unmount()
    })

    it('[P1-02] extensions 只安装能力，不额外插入工具栏按钮', async () => {
        const plain = Extension.create({ name: 'customPlainExtension' })
        const before = mount(AEditor, { props: { modelValue: '' } })
        await flush()
        const beforeToolbarCount = before.findAll('.toolbar-btn').length
        before.unmount()

        const wrapper = mount(AEditor, { props: { modelValue: '', extensions: [plain] } })
        await flush()

        expect(extensionNames(wrapper)).toContain('customPlainExtension')
        expect(wrapper.findAll('.toolbar-btn').length).toBe(beforeToolbarCount)

        wrapper.unmount()
    })

    it('[P1-02] toolbar 传数组时完全替换内置工具栏', async () => {
        const toolbar: ToolbarItem[] = [
            { type: 'component', render: () => h('span', { class: 'only-custom' }, 'ONLY') }
        ]
        const wrapper = mount(AEditor, { props: { modelValue: '', toolbar } })
        await flush()

        expect(wrapper.find('.only-custom').text()).toBe('ONLY')
        expect(wrapper.findAll('.toolbar-btn').length).toBe(0)

        wrapper.unmount()
    })

    it('[P1-02] toolbar 传 false 时隐藏工具栏', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '', toolbar: false } })
        await flush()

        expect(wrapper.find('.editor-toolbar').exists()).toBe(false)
        // 编辑器本体仍然渲染
        expect(wrapper.find('.tiptap').exists()).toBe(true)

        wrapper.unmount()
    })
})
