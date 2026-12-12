import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { cleanupPrint, printEditor, printPlugin } from '../extensions/print'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const editors: Editor[] = []

const createEditor = () => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [Document, Paragraph, Text, ...printPlugin.extensions],
        content: '<h2>标题</h2><p>正文 <strong>加粗</strong></p>'
    })
    editors.push(editor)
    return editor
}

afterEach(() => {
    cleanupPrint()
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    document.getElementById('antdv-tiptap-print-style')?.remove()
    vi.restoreAllMocks()
})

describe('打印（P2-16）', () => {
    it('[P2-16] printEditor 生成打印容器与样式，并调用 window.print', async () => {
        const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
        const editor = createEditor()

        await printEditor(editor)

        const root = document.querySelector('.antdv-tiptap-print-root')
        expect(root).not.toBeNull()
        expect(root?.querySelector('.tiptap')?.innerHTML).toContain('标题')
        expect(root?.querySelector('[contenteditable]')).toBeNull()
        expect(document.getElementById('antdv-tiptap-print-style')).not.toBeNull()
        expect(printSpy).toHaveBeenCalledTimes(1)
    })

    it('[P2-16] afterprint 后清理打印容器与样式', async () => {
        vi.spyOn(window, 'print').mockImplementation(() => {})
        const editor = createEditor()

        await printEditor(editor)
        expect(document.querySelector('.antdv-tiptap-print-root')).not.toBeNull()

        window.dispatchEvent(new Event('afterprint'))
        await flush()

        expect(document.querySelector('.antdv-tiptap-print-root')).toBeNull()
        expect(document.getElementById('antdv-tiptap-print-style')).toBeNull()
    })

    it('[P2-16] editor.commands.print() 走同一实现，重复调用不会堆叠容器', async () => {
        const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
        const editor = createEditor()

        editor.commands.print()
        await flush()
        editor.commands.print()
        await flush()

        expect(document.querySelectorAll('.antdv-tiptap-print-root')).toHaveLength(1)
        expect(printSpy).toHaveBeenCalledTimes(2)
    })

    it('[P2-16] 源码里不再有 document.write / 全站样式抓取 / 固定等待', () => {
        const source = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/extensions/print.ts'),
            'utf8'
        )

        expect(source).not.toMatch(/document\.write\(/)
        expect(source).not.toMatch(/getStyleTags\(/)
        expect(source).not.toContain('el-tiptap-iframe')
        expect(source).not.toMatch(/setTimeout\([^)]*[58]00\)/)
        expect(source).toContain('@media print')
    })
})
