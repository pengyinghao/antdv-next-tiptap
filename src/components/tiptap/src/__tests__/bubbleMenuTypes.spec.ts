import { mount } from '@vue/test-utils'
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import AEditor from '../tiptap.vue'

const read = (relative: string) =>
    readFileSync(resolve(process.cwd(), 'src/components/tiptap/src', relative), 'utf8')

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

describe('BubbleMenu 类型收敛（C-11）', () => {
    it('[C-11] 两个 shouldShow 都不再用 any，改用 BubbleMenu 的 props 类型', () => {
        for (const file of ['commands/textBubbleMenu.vue', 'commands/tableToolbar.vue']) {
            const source = read(file)
            expect({ file, hasAny: source.includes(': any') }).toEqual({ file, hasAny: false })
            expect({
                file,
                typed: source.includes("InstanceType<typeof BubbleMenu>['$props']['shouldShow']")
            }).toEqual({ file, typed: true })
        }
    })

    it('[C-11] 收敛类型后浮动菜单仍能正常挂载与工作', async () => {
        const wrapper = mount(AEditor, { props: { modelValue: '<p>hi</p>' } })
        await flush()

        expect(wrapper.find('.editor').exists()).toBe(true)
        expect(wrapper.html()).toContain('tiptap')

        wrapper.unmount()
    })
})
