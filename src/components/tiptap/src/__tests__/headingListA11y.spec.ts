import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import HeadingSelect from '../commands/headingSelect.vue'
import ListSelect from '../commands/listSelect.vue'
import AEditor from '../tiptap.vue'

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

describe('HeadingSelect / ListSelect 无障碍与标题扩展（UX-01）', () => {
    it('[UX-01] headingSelect 与 listSelect 升级为真实 button、click 触发并带 ARIA 属性', async () => {
        const wrapper = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>title</p>' }
        })
        await flush()

        const headingBtn = wrapper.find('button[aria-label="标题"]')
        const listBtn = wrapper.find('button[aria-label="列表"]')
        expect(headingBtn.exists()).toBe(true)
        expect(listBtn.exists()).toBe(true)
        expect(headingBtn.attributes('aria-haspopup')).toBe('menu')
        expect(listBtn.attributes('aria-haspopup')).toBe('menu')

        const headingDropdown = wrapper
            .findComponent(HeadingSelect)
            .findComponent({ name: 'ADropdown' })
        const listDropdown = wrapper.findComponent(ListSelect).findComponent({ name: 'ADropdown' })
        expect(headingDropdown.props('trigger')).toEqual(['click'])
        expect(listDropdown.props('trigger')).toEqual(['click'])

        wrapper.unmount()
    })

    it('[UX-01] 标题下拉支持正文切换与 H4/H5，并响应 headingLevels prop', async () => {
        const wrapper = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>hello</p>', headingLevels: [1, 2, 4, 5] }
        })
        await flush()
        const editor = getEditor(wrapper)
        const state = (
            wrapper.findComponent(HeadingSelect).vm.$ as unknown as {
                setupState: {
                    items: Array<{ level: number; label: string }>
                    toggle: (level: 1 | 2 | 3 | 4 | 5 | 6) => void
                    setParagraph: () => void
                }
            }
        ).setupState

        expect(state.items.map((i) => i.level)).toEqual([1, 2, 4, 5])
        state.toggle(4)
        expect(editor.getHTML()).toContain('<h4>')

        state.toggle(5)
        expect(editor.getHTML()).toContain('<h5>')

        state.setParagraph()
        expect(editor.getHTML()).toContain('<p>')

        wrapper.unmount()
    })
})
