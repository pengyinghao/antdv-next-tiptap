import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import ListSelect from '../commands/listSelect.vue'
import AEditor from '../tiptap.vue'

interface ListSelectSetupState {
    items: Array<{ key: string; label: string }>
}

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const getEditor = (wrapper: VueWrapper) => {
    const editor = (wrapper.vm as unknown as AEditorExpose).editor
    if (!editor) throw new Error('编辑器未创建')
    return editor
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('ListSelect 禁用子插件防护（B0-02）', () => {
    it('[B0-02] 禁用 taskList 后下拉只保留无序和有序列表', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>item</p>', disabledPlugins: ['taskList'] }
        })
        await flush()

        const listSelect = wrapper.findComponent(ListSelect)
        expect(listSelect.exists()).toBe(true)
        const state = (listSelect.vm.$ as unknown as { setupState: ListSelectSetupState })
            .setupState
        expect(state.items.map((item) => item.key)).toEqual(['bulletList', 'orderedList'])

        wrapper.unmount()
    })

    it('[B0-02] 禁用 bulletList 后有序列表仍可正常工作且不报 schema 错', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>item</p>', disabledPlugins: ['bulletList'] }
        })
        await flush()

        const editor = getEditor(wrapper)
        expect(editor.extensionManager.extensions.map((e) => e.name)).toContain('listItem')
        expect(editor.extensionManager.extensions.map((e) => e.name)).not.toContain('bulletList')

        const listSelect = wrapper.findComponent(ListSelect)
        const state = (listSelect.vm.$ as unknown as { setupState: ListSelectSetupState })
            .setupState
        expect(state.items.map((item) => item.key)).toEqual(['orderedList', 'taskList'])

        expect(editor.chain().focus().toggleOrderedList().run()).toBe(true)
        expect(editor.getHTML()).toContain('<ol>')

        wrapper.unmount()
    })

    it('[B0-02] 全部禁用列表子插件后隐藏入口并清理孤立分隔线', async () => {
        const wrapper = mount(AEditor, {
            props: {
                modelValue: '<p>item</p>',
                disabledPlugins: ['bulletList', 'orderedList', 'taskList']
            }
        })
        await flush()

        expect(wrapper.findComponent(ListSelect).exists()).toBe(false)
        const children = Array.from(wrapper.find('.editor-toolbar').element.children)
        for (let i = 1; i < children.length; i++) {
            const prev = children[i - 1] as HTMLElement
            const curr = children[i] as HTMLElement
            expect(
                prev.classList.contains('ant-divider') && curr.classList.contains('ant-divider')
            ).toBe(false)
        }

        wrapper.unmount()
    })
})
