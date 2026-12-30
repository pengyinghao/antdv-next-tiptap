/// <reference types="node" />
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import ImageModal from '../commands/imageModal.vue'
import TableToolbar from '../commands/tableToolbar.vue'
import { cleanupPrint, printEditor, printPlugin } from '../extensions/print'
import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const editors: Editor[] = []

afterEach(() => {
    cleanupPrint()
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
})

describe('细节 Bug 收尾（B1-05）', () => {
    it('[B1-05] tableToolbar 在键盘进入表格或点击工具栏行高输入框时保持显示', () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, Table, TableRow, TableHeader, TableCell],
            content: '<table><tbody><tr><td>a</td></tr></tbody></table><p>out</p>'
        })
        editors.push(editor)
        editor.view.coordsAtPos = () => ({ left: 0, right: 0, top: 0, bottom: 0 })
        ;(editor.view as unknown as { scrollToSelection: () => void }).scrollToSelection = () => {}
        editor.commands.setTextSelection(3)

        const wrapper = mount(TableToolbar, { props: { editor }, attachTo: document.body })
        const state = (
            wrapper.vm.$ as unknown as {
                setupState: {
                    shouldShow: (arg: { state: Editor['state'] }) => boolean
                    clickedOutsideTable: boolean
                }
            }
        ).setupState

        // 刚插入或键盘进入表格（未触发 mousedown）时应显示
        expect(state.shouldShow({ state: editor.state })).toBe(true)

        // 点击工具栏内部不会把状态误置为表外
        const toolbarEl = document.createElement('div')
        toolbarEl.className = 'table-toolbar'
        const inputEl = document.createElement('input')
        toolbarEl.appendChild(inputEl)
        document.body.appendChild(toolbarEl)
        inputEl.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
        expect(state.shouldShow({ state: editor.state })).toBe(true)

        // 点击表格外编辑器区域时隐藏
        const p = Array.from(editor.view.dom.querySelectorAll('p')).find(
            (el) => el.textContent === 'out'
        )!
        p.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
        expect(state.shouldShow({ state: editor.state })).toBe(false)

        // 键盘事件复位
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
        expect(state.shouldShow({ state: editor.state })).toBe(true)

        wrapper.unmount()
    })

    it('[B1-05] tiptap.scss 在全屏及 CSS 降级全屏下覆盖内联 max-height', () => {
        const scss = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/tiptap.scss'),
            'utf8'
        )
        expect(scss).toContain('max-height: none !important;')
        expect(scss).toContain('&--fullscreen')
    })

    it('[B1-05] 运行时切换 outputFormat 会同步刷新 modelValue 与 lastOutput', async () => {
        const updates: string[] = []
        const wrapper = mount(AEditor, {
            props: {
                modelValue: '<p>format</p>',
                outputFormat: 'html',
                'onUpdate:modelValue': (val?: string) => {
                    if (val !== undefined) updates.push(val)
                }
            }
        })
        await flush()

        await wrapper.setProps({ outputFormat: 'json' })
        await flush()
        expect(updates.length).toBeGreaterThan(0)
        expect(() => JSON.parse(updates[updates.length - 1]!)).not.toThrow()
        expect(JSON.parse(updates[updates.length - 1]!).type).toBe('doc')

        await wrapper.setProps({ outputFormat: 'html' })
        await flush()
        expect(updates[updates.length - 1]).toContain('<p>format</p>')

        wrapper.unmount()
    })

    it('[B1-05] printEditor 遇到未完成图片有超时兜底，不永久阻塞 window.print', async () => {
        vi.useFakeTimers()
        const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, ...printPlugin.extensions],
            content: '<p>doc</p>'
        })
        editors.push(editor)

        // 手动让 clone 出来的 img complete=false 且不触发 load/error
        const origAppend = document.body.appendChild.bind(document.body)
        vi.spyOn(document.body, 'appendChild').mockImplementation((node: Node) => {
            if (node instanceof HTMLElement && node.classList.contains('antdv-tiptap-print-root')) {
                const img = document.createElement('img')
                Object.defineProperty(img, 'complete', { value: false })
                node.appendChild(img)
            }
            return origAppend(node)
        })

        const promise = printEditor(editor)
        await vi.advanceTimersByTimeAsync(5000)
        await promise

        expect(printSpy).toHaveBeenCalledTimes(1)
    })

    it('[B1-05] imageModal 的 URL 输入框 aria-label 走 i18n 而非硬编码中文', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '', locale: 'en-US' }
        })
        await flush()
        const editor = (wrapper.vm as unknown as AEditorExpose).editor!
        expect(editor).toBeTruthy()
        wrapper.unmount()

        const source = readFileSync(
            resolve(process.cwd(), 'src/components/tiptap/src/commands/imageModal.vue'),
            'utf8'
        )
        expect(source).toContain(':aria-label="t(\'imageUrl\')"')
        expect(source).not.toContain('aria-label="图片地址"')

        const modal = mount(ImageModal, { props: { title: 'Insert image', open: false } })
        modal.unmount()
    })
})
