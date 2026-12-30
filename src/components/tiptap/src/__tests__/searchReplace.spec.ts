import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import { searchAndReplaceKey, SearchAndReplace } from '../extensions/searchAndReplace'
import AEditor from '../tiptap.vue'

const flush = async (times = 4) => {
    for (let i = 0; i < times; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
}

const editors: Editor[] = []

const createEditor = (content: string) => {
    const element = document.createElement('div')
    document.body.appendChild(element)
    const editor = new Editor({
        element,
        extensions: [Document, Paragraph, Text, SearchAndReplace],
        content
    })
    editors.push(editor)
    return editor
}

const searchState = (editor: Editor) => searchAndReplaceKey.getState(editor.state)!

const searchDecorations = (editor: Editor) => {
    const plugin = searchAndReplaceKey.get(editor.state)!
    return plugin.props.decorations!.call(plugin, editor.state)
}

beforeEach(() => {
    vi.spyOn(console, 'warn')
    vi.spyOn(console, 'error')
})

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy())
    document.body.innerHTML = ''
})

describe('查找替换扩展（P1-01）', () => {
    it('[P1-01] setSearchTerm 不区分大小写地找到全部匹配并高亮', () => {
        const editor = createEditor('<p>Hello hello world</p>')

        editor.commands.setSearchTerm('hello')

        const state = searchState(editor)
        expect(state.matches).toHaveLength(2)
        expect(state.index).toBe(0)

        const html = editor.view.dom.innerHTML
        expect(html).toContain('search-match')
        expect(html).toContain('search-match-current')
    })

    it('[P1-01] next / prev 在匹配之间循环并移动选区', () => {
        const editor = createEditor('<p>a a a</p>')
        editor.commands.setSearchTerm('a')

        editor.commands.nextSearchResult()
        expect(searchState(editor).index).toBe(1)
        expect(editor.state.selection.from).toBe(searchState(editor).matches[1]!.from)

        editor.commands.nextSearchResult()
        editor.commands.nextSearchResult()
        // 循环回第一处
        expect(searchState(editor).index).toBe(0)

        editor.commands.prevSearchResult()
        expect(searchState(editor).index).toBe(2)
    })

    it('[P1-01] replaceSearchResult 只替换当前匹配', () => {
        const editor = createEditor('<p>hello hello world</p>')
        editor.commands.setSearchTerm('hello')

        editor.commands.replaceSearchResult('hi')

        expect(editor.getText()).toBe('hi hello world')
        expect(searchState(editor).matches).toHaveLength(1)
    })

    it('[P1-01] replaceAllSearchResults 替换全部匹配', () => {
        const editor = createEditor('<p>hello hello world</p>')
        editor.commands.setSearchTerm('hello')

        editor.commands.replaceAllSearchResults('hi')

        expect(editor.getText()).toBe('hi hi world')
        expect(searchState(editor).matches).toHaveLength(0)
    })

    it('[P1-01] clearSearchTerm 清空匹配与高亮', () => {
        const editor = createEditor('<p>hello</p>')
        editor.commands.setSearchTerm('hello')
        expect(editor.view.dom.innerHTML).toContain('search-match')

        editor.commands.clearSearchTerm()

        expect(searchState(editor).term).toBe('')
        expect(editor.view.dom.innerHTML).not.toContain('search-match')
    })
})

describe('查找高亮复用（PERF-03）', () => {
    it('[PERF-03] 仅移动选区时复用整组高亮，编辑器实例之间独立', () => {
        const content = '<p>hello world</p>'.repeat(100)
        const editor = createEditor(content)
        editor.commands.setSearchTerm('hello')
        const initial = searchDecorations(editor)
        expect(initial).toBeTruthy()

        const other = createEditor(content)
        other.commands.setSearchTerm('hello')
        expect(searchDecorations(other)).not.toBe(initial)

        for (const pos of [2, 5, 9]) {
            editor.commands.setTextSelection(pos)
            expect(searchDecorations(editor)).toBe(initial)
        }
    })

    it('[PERF-03] 切换命中、编辑内容和清空后重新查找时更新高亮', () => {
        const editor = createEditor('<p>HELLO hello world</p>')
        const current = () => editor.view.dom.querySelector('.search-match-current')?.textContent
        editor.commands.setSearchTerm('hello')
        expect(current()).toBe('HELLO')

        editor.commands.nextSearchResult()
        expect(current()).toBe('hello')
        editor.commands.insertContentAt(1, 'prefix ')
        expect(current()).toBe('hello')
        expect(editor.view.dom.querySelectorAll('.search-match')).toHaveLength(2)

        editor.commands.clearSearchTerm()
        expect(searchDecorations(editor)).toBeNull()
        expect(editor.view.dom.querySelector('.search-match')).toBeNull()
        editor.commands.setSearchTerm('world')
        expect(current()).toBe('world')
    })
})

describe('查找替换 UI（P1-01）', () => {
    it('[P1-01] Ctrl/Cmd+F 打开查找面板', async () => {
        const wrapper = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>hello world</p>' }
        })
        await flush()
        const editor = (wrapper.vm as unknown as AEditorExpose).editor!
        expect(document.body.querySelector('input[placeholder="查找内容"]')).toBeNull()

        editor.view.dom.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'f',
                // 只按 Ctrl：prosemirror-keymap 的 keyName 会把 ctrl+meta 拼成 Ctrl-Meta-f
                ctrlKey: true,
                bubbles: true,
                cancelable: true
            })
        )
        await flush()

        expect(document.body.querySelector('input[placeholder="查找内容"]')).not.toBeNull()

        wrapper.unmount()
        expect(console.warn).not.toHaveBeenCalled()
        expect(console.error).not.toHaveBeenCalled()
    })

    it('[P1-01] disabledPlugins 包含 searchAndReplace 时扩展与入口都消失', async () => {
        const wrapper = mount(AEditor, {
            props: { modelValue: '<p>hello</p>', disabledPlugins: ['searchAndReplace'] }
        })
        await flush()
        const editor = (wrapper.vm as unknown as AEditorExpose).editor!

        expect(editor.extensionManager.extensions.map((e) => e.name)).not.toContain(
            'searchAndReplace'
        )
        expect(wrapper.find('[title="查找替换"]').exists()).toBe(false)

        wrapper.unmount()
    })
})
