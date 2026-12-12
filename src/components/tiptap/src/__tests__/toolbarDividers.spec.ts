import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ToolbarItem } from '../extensions/types'

import AEditor from '../tiptap.vue'
import { normalizeToolbarItems } from '../toolbar'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const button = (title: string): ToolbarItem => ({
    icon: 'span',
    title,
    action: () => {}
})

describe('工具栏分隔线（P2-05）', () => {
    it('[P2-05] normalizeToolbarItems 去掉首尾与连续分隔线', () => {
        const a = button('a')
        const b = button('b')
        const items: ToolbarItem[] = [
            { divider: true },
            a,
            { divider: true },
            { divider: true },
            b,
            { divider: true }
        ]

        expect(normalizeToolbarItems(items)).toEqual([a, { divider: true }, b])
    })

    it('[P2-05] 禁用多个插件后工具栏首项不是分隔线、也没有连续分隔线', async () => {
        const wrapper = mount(AEditor, {
            props: {
                modelValue: '',
                // image / video / table 的 toolbar 都以 divider 开头
                disabledPlugins: ['heading', 'image', 'video', 'table', 'print']
            },
            attachTo: document.body
        })
        await flush()

        const toolbar = wrapper.find('.editor-toolbar')
        const children = Array.from(toolbar.element.children)

        expect(children.length).toBeGreaterThan(0)
        expect((children[0] as HTMLElement).classList.contains('ant-divider')).toBe(false)
        for (let i = 1; i < children.length; i++) {
            const prev = children[i - 1] as HTMLElement
            const current = children[i] as HTMLElement
            expect(
                prev.classList.contains('ant-divider') && current.classList.contains('ant-divider')
            ).toBe(false)
        }

        wrapper.unmount()
    })
})
