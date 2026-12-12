/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (relative: string) =>
    readFileSync(resolve(process.cwd(), 'src/components/tiptap/src', relative), 'utf8')

const duplicateFiles = [
    'commands/linkButton.vue',
    'commands/colorButton.vue',
    'commands/imageButton.vue',
    'commands/videoButton.vue',
    'commands/tableButton.vue',
    'commands/fullscreenButton.vue',
    'commands/searchButton.vue',
    'toolbarItem.vue'
]

describe('工具栏按钮样式共享（C-01）', () => {
    it('[C-01] toolbarButton.scss 提供共享 mixin（表面 + 尺寸 + 状态）', () => {
        const shared = read('toolbarButton.scss')

        expect(shared).toContain('@mixin toolbar-button-surface')
        expect(shared).toContain('@mixin toolbar-button-square')
        expect(shared).toContain('@mixin toolbar-button-states')
        expect(shared).toContain('w-40px h-40px')
    })

    it('[C-01] 复用 ToolbarButton 的组件不再各自写一份 .toolbar-btn', () => {
        for (const file of duplicateFiles) {
            const source = read(file)
            expect({ file, duplicated: source.includes('.toolbar-btn {') }).toEqual({
                file,
                duplicated: false
            })
        }
    })

    it('[C-01] select 类按钮改用共享 mixin', () => {
        for (const file of ['commands/headingSelect.vue', 'commands/listSelect.vue']) {
            const source = read(file)
            expect({ file, usesMixin: source.includes("@use '../toolbarButton' as *") }).toEqual({
                file,
                usesMixin: true
            })
        }
    })

    it('[C-01] ToolbarButton 自身只保留 mixin 引用', () => {
        const source = read('toolbarButton.vue')
        expect(source).toContain('@include toolbar-button-square')
        expect(source).toContain('@include toolbar-button-states')
    })
})
