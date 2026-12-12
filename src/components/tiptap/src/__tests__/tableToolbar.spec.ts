import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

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
            '<table><tbody><tr><th>a</th><th>b</th></tr><tr><td>c</td><td>d</td></tr></tbody></table>'
    })
    editors.push(editor)
    return editor
}

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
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
