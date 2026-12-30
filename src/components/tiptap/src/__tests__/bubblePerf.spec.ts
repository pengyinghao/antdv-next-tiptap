import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import TableToolbar from '../commands/tableToolbar.vue'
import TextBubbleMenu from '../commands/textBubbleMenu.vue'

const editors: Editor[] = []

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
    vi.restoreAllMocks()
})

describe('TableToolbar 与 TextBubbleMenu 求值优化（PF-04）', () => {
    it('[PF-04] 光标在表格外时跳过 editor.can()，在表格内每个操作只求值 1 次', () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text, Table, TableRow, TableHeader, TableCell],
            content: '<p>outside</p><table><tbody><tr><td>a</td></tr></tbody></table>'
        })
        editors.push(editor)
        editor.commands.setTextSelection(2)

        const canSpy = vi.spyOn(editor, 'can')
        const wrapper = mount(TableToolbar, { props: { editor } })
        expect(canSpy).not.toHaveBeenCalled()
        wrapper.unmount()

        // 光标进入表格内：共用一次 editor.can()（PERF-02 / PF-04）
        editor.commands.setTextSelection(14)
        canSpy.mockClear()
        const insideWrapper = mount(TableToolbar, { props: { editor } })
        expect(canSpy).toHaveBeenCalledTimes(1)
        insideWrapper.unmount()
    })

    it('[PF-04] TextBubbleMenu 使用 Set 缓存扩展名并正确过滤可用按钮', () => {
        const element = document.createElement('div')
        document.body.appendChild(element)
        const editor = new Editor({
            element,
            extensions: [Document, Paragraph, Text],
            content: '<p>plain</p>'
        })
        editors.push(editor)

        const wrapper = mount(TextBubbleMenu, { props: { editor } })
        const state = (
            wrapper.vm.$ as unknown as {
                setupState: { extNameSet: Set<string>; visibleButtons: Array<{ name: string }> }
            }
        ).setupState
        expect(state.extNameSet).toBeInstanceOf(Set)
        expect(state.extNameSet.has('paragraph')).toBe(true)
        // clearFormat 不依赖特定扩展，其余格式按钮均被过滤
        expect(state.visibleButtons.map((b) => b.name)).toEqual(['clearFormat'])

        wrapper.unmount()
    })
})
