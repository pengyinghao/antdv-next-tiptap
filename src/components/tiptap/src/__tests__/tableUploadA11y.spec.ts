/// <reference types="node" />
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import TableButton from '../commands/tableButton.vue'

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('TableButton 键盘/手动选择与上传删除按钮无障碍/暗色适配（UX-02）', () => {
    it('[UX-02] tableButton 支持方向键 + Enter 插入表格及手动行列数插入', () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, Table, TableRow, TableHeader, TableCell],
            content: '<p></p>'
        })
        editors.push(editor)

        const wrapper = mount(TableButton, { props: { editor } })
        const state = (
            wrapper.vm.$ as unknown as {
                setupState: {
                    selRows: number
                    selCols: number
                    customRows: number
                    customCols: number
                    onGridKeydown: (e: KeyboardEvent) => void
                    onCreateCustom: () => void
                }
            }
        ).setupState

        const preventDefault = () => {}
        state.onGridKeydown({ key: 'ArrowDown', preventDefault } as KeyboardEvent)
        state.onGridKeydown({ key: 'ArrowDown', preventDefault } as KeyboardEvent)
        state.onGridKeydown({ key: 'ArrowRight', preventDefault } as KeyboardEvent)
        state.onGridKeydown({ key: 'ArrowRight', preventDefault } as KeyboardEvent)
        expect(state.selRows).toBe(2)
        expect(state.selCols).toBe(3)

        state.onGridKeydown({ key: 'Enter', preventDefault } as KeyboardEvent)
        expect(editor.getHTML()).toContain('<table')

        state.customRows = 2
        state.customCols = 3
        state.onCreateCustom()
        expect(editor.getHTML().match(/<table/g)?.length).toBeGreaterThanOrEqual(2)

        wrapper.unmount()
    })

    it('[UX-02] 上传节点删除按钮为真实 button、带 aria-label 且不硬编码 bg-white', () => {
        for (const file of ['commands/imageUploadView.vue', 'commands/videoUploadView.vue']) {
            const source = readFileSync(
                resolve(process.cwd(), 'src/components/tiptap/src', file),
                'utf8'
            )
            expect(source).toContain('<button')
            expect(source).toContain(':aria-label="t(\'delete\')"')
            expect(source).not.toContain('bg-white')
        }
    })
})
