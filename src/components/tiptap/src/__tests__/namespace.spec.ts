import { mount } from '@vue/test-utils'
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

describe('类名命名空间（P2-10）', () => {
    it('[P2-10] 根节点与主要区域都带 antdv-tiptap 命名空间，同时保留 editor 兼容类', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hi</p>', wordCount: true }
        })
        await flush()

        const root = wrapper.find('.editor')
        expect(root.classes()).toContain('antdv-tiptap')

        const toolbar = wrapper.find('.editor-toolbar')
        expect(toolbar.classes()).toContain('antdv-tiptap-toolbar')

        const content = wrapper.find('.editor-content')
        expect(content.classes()).toContain('antdv-tiptap-content')

        const counter = wrapper.find('.editor-word-count')
        expect(counter.classes()).toContain('antdv-tiptap-word-count')

        wrapper.unmount()
    })

    it('[P2-10] 样式根选择器是 .antdv-tiptap，正文 .tiptap 规则被作用域包住', () => {
        const scss = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/tiptap.scss'),
            'utf8'
        )

        expect(scss).toMatch(/^\.antdv-tiptap \{/m)
        expect(scss).not.toMatch(/^\.editor \{/m)
        expect(scss).toContain('    .tiptap {')
    })
})
