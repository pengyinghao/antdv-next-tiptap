import type { Editor } from '@tiptap/vue-3'

import { mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ToolbarItem } from '../extensions/types'

import AEditor from '../tiptap.vue'

interface EditorSetupState {
    // setupState 经过 proxyRefs 处理后，ref / computed 在这里是解包后的值
    editor?: Editor
    toolbarItems: ToolbarItem[]
    charCount: number
}

/** script setup 的内部状态（编辑器实例、computed 工具栏等） */
const getSetupState = (wrapper: VueWrapper) =>
    (wrapper.vm.$ as unknown as { setupState: EditorSetupState }).setupState

const getEditor = (wrapper: VueWrapper) => {
    const editor = getSetupState(wrapper).editor
    if (!editor) throw new Error('编辑器实例尚未创建')
    return editor
}

/** 等到 useEditor 的 onMounted 与 EditorContent 的 nextTick 都执行完 */
const flush = async (times = 3) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const extensionNames = (editor: Editor) => editor.extensionManager.extensions.map((e) => e.name)

describe('AEditor props 响应式（P0-02）', () => {
    it('[P0-02] 运行时修改 disabledPlugins 会重建编辑器并更新工具栏', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hello</p>' } })
        await flush()

        const beforeEditor = getEditor(wrapper)
        const beforeToolbarLength = getSetupState(wrapper).toolbarItems.length
        expect(extensionNames(beforeEditor)).toContain('table')
        expect(extensionNames(beforeEditor)).toContain('image')

        await wrapper.setProps({ disabledPlugins: ['table', 'image', 'video'] })
        await flush()

        const afterEditor = getEditor(wrapper)
        // 扩展集合变了 → 编辑器被重建
        expect(afterEditor).not.toBe(beforeEditor)
        expect(extensionNames(afterEditor)).not.toContain('table')
        expect(extensionNames(afterEditor)).not.toContain('image')
        expect(extensionNames(afterEditor)).not.toContain('nativeVideo')
        expect(getSetupState(wrapper).toolbarItems.length).toBeLessThan(beforeToolbarLength)
        // 重建后内容不丢
        expect(afterEditor.getHTML()).toContain('hello')

        wrapper.unmount()
    })

    it('[P0-02] 运行时把 wordCount 从 true 改成数字后上限立即生效', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '', wordCount: true } })
        await flush()

        const editor = getEditor(wrapper)
        expect(wrapper.find('.editor-word-count').exists()).toBe(true)

        // 未设上限时可以随便输入
        editor.commands.insertContent('abcdefghij')
        expect(editor.getText()).toBe('abcdefghij')

        await wrapper.setProps({ wordCount: 5 })
        await flush()

        // 上限被写进 CharacterCount 的插件快照，所以编辑器会重建一次，需要重新取实例
        const limitedEditor = getEditor(wrapper)
        limitedEditor.commands.clearContent()
        limitedEditor.commands.insertContent('abcdefghij')
        expect(limitedEditor.getText().length).toBeLessThanOrEqual(5)
        expect(wrapper.find('.editor-word-count').text()).toContain('/ 5')

        wrapper.unmount()
    })

    it('[P0-02] 运行时关掉 wordCount 后计数区域消失', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '', wordCount: true } })
        await flush()
        expect(wrapper.find('.editor-word-count').exists()).toBe(true)

        await wrapper.setProps({ wordCount: undefined })
        await flush()
        expect(wrapper.find('.editor-word-count').exists()).toBe(false)

        wrapper.unmount()
    })
})
