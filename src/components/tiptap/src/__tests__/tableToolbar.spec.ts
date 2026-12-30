import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import FullScreenExitIcon from '@/assets/icons/ri--fullscreen-exit-line.svg'
import FullScreenIcon from '@/assets/icons/ri--fullscreen-line.svg'
import MergeCellsIcon from '@/assets/icons/ri--merge-cells-horizontal.svg'
import SplitCellsIcon from '@/assets/icons/ri--split-cells-horizontal.svg'

import TableToolbar from '../commands/tableToolbar.vue'

interface TableToolbarAction {
    title: string
    icon: unknown
}

const editors: Editor[] = []

const createEditor = () => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [Document, Paragraph, Text, Table, TableRow, TableHeader, TableCell],
        content:
            '<table><tbody><tr><th>a</th><th>b</th></tr><tr><td>c</td><td>d</td></tr></tbody></table><p>after</p>'
    })
    editors.push(editor)
    return editor
}

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

// @tiptap/vue-3 在第二个动画帧通知依赖 editor.state 的组件。
const flushSelection = async () => {
    await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    )
    await nextTick()
}

describe('表格工具栏命令检查（PERF-02）', () => {
    it('[PERF-02] 在普通段落中跳过检查，进入表格后同步按钮的禁用状态', async () => {
        const editor = createEditor()
        const inside = editor.state.selection.from
        const outside = editor.state.doc.content.size - 1
        const wrapper = mount(TableToolbar, { props: { editor } })
        await flushSelection()
        const can = vi.spyOn(editor, 'can')
        const insert = wrapper.get('button[aria-label="向前插入列"]')

        editor.commands.setTextSelection(outside)
        await flushSelection()
        expect(insert.attributes('disabled')).toBeDefined()
        expect(insert.attributes('aria-disabled')).toBe('true')
        expect(insert.classes()).toContain('disabled')
        expect(can).not.toHaveBeenCalled()

        editor.commands.setTextSelection(inside)
        await flushSelection()
        expect(insert.attributes('disabled')).toBeUndefined()
        expect(insert.attributes('aria-disabled')).toBeUndefined()
        expect(insert.classes()).not.toContain('disabled')
        expect(wrapper.get('button[aria-label="合并单元格"]').attributes('disabled')).toBeDefined()
        expect(can).toHaveBeenCalledTimes(1)
        wrapper.unmount()
    })

    it('[PERF-02] 表格内改变选区和合并单元格后更新可用命令', async () => {
        const editor = createEditor()
        const wrapper = mount(TableToolbar, { props: { editor } })
        const merge = wrapper.get('button[aria-label="合并单元格"]')
        const split = wrapper.get('button[aria-label="拆分单元格"]')

        // 第一行两个表头单元格的起始位置。
        editor.commands.setCellSelection({ anchorCell: 2, headCell: 7 })
        await flushSelection()
        expect(merge.attributes('disabled')).toBeUndefined()
        expect(split.attributes('disabled')).toBeDefined()

        expect(editor.commands.mergeCells()).toBe(true)
        await flushSelection()
        expect(merge.attributes('disabled')).toBeDefined()
        expect(split.attributes('disabled')).toBeUndefined()
        wrapper.unmount()
    })
})

describe('表格工具栏图标（P1-07）', () => {
    it('[P1-07] 合并 / 拆分单元格不再复用全屏图标', async () => {
        const editor = createEditor()
        const wrapper = mount(TableToolbar, { props: { editor } })
        const state = (
            wrapper.vm.$ as unknown as {
                setupState: { actions: TableToolbarAction[] }
            }
        ).setupState

        const merge = state.actions.find((action) => action.title === '合并单元格')
        const split = state.actions.find((action) => action.title === '拆分单元格')

        expect(merge?.icon).toBe(MergeCellsIcon)
        expect(split?.icon).toBe(SplitCellsIcon)
        expect(state.actions.map((a) => a.icon)).not.toContain(FullScreenIcon)
        expect(state.actions.map((a) => a.icon)).not.toContain(FullScreenExitIcon)

        wrapper.unmount()
    })
})
