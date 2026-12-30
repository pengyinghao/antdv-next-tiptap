import Bold from '@tiptap/extension-bold'
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { Editor } from '@tiptap/vue-3'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AEditorExpose } from '../tiptapProps'

import { findMatches, searchAndReplaceKey, SearchAndReplace } from '../extensions/searchAndReplace'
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
        extensions: [Document, Paragraph, Text, Bold, SearchAndReplace],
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

    it('[B1-03] 跨 Mark 文本可以命中，替换保留原 Mark，replaceAll 仍含关键词时下标为 0', () => {
        const editor = createEditor('<p>hel<strong>lo</strong></p>')
        editor.commands.setSearchTerm('hello')
        expect(searchState(editor).matches).toHaveLength(1)

        const boldEditor = createEditor('<p><strong>hello</strong> world</p>')
        boldEditor.commands.setSearchTerm('hello')
        boldEditor.commands.replaceSearchResult('hi')
        expect(boldEditor.getHTML()).toContain('<strong>hi</strong>')

        const selfMatchEditor = createEditor('<p>foo foo</p>')
        selfMatchEditor.commands.setSearchTerm('foo')
        selfMatchEditor.commands.replaceAllSearchResults('foo bar')
        expect(searchState(selfMatchEditor).matches).toHaveLength(2)
        expect(searchState(selfMatchEditor).index).toBe(0)
    })

    it('[B1-03] 关闭查找面板后重开自动重新搜索并同步计数', async () => {
        const wrapper = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>alpha alpha</p>' }
        })
        await flush()
        const editor = (wrapper.vm as unknown as AEditorExpose).editor!

        editor.emit('search-replace:open', undefined)
        await flush()
        const input = document.body.querySelector<HTMLInputElement>(
            'input[placeholder="查找内容"]'
        )!
        input.value = 'alpha'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        await new Promise((resolve) => setTimeout(resolve, 200))
        await flush()
        expect(document.body.textContent).toContain('1/2')

        // 关闭面板（清空插件状态但保留 term）
        const trigger = wrapper.find('button[aria-label="查找替换"]')
        await trigger.trigger('click')
        await flush()
        expect(searchState(editor).matches).toHaveLength(0)

        // 重新打开后自动重搜并同步 1/2
        editor.emit('search-replace:open', undefined)
        await flush()
        expect(document.body.textContent).toContain('1/2')

        wrapper.unmount()
    })

    it('[PF-03] 选区变更复用 DecorationSet 引用，超过上限截断并标记 truncated', () => {
        const editor = createEditor('<p>a a a a a</p>')
        editor.commands.setSearchTerm('a')
        const beforeDeco = searchState(editor).decorations

        // 仅移动光标，不改文档与查找词
        editor.commands.setTextSelection(3)
        const afterDeco = searchState(editor).decorations
        expect(afterDeco).toBe(beforeDeco)

        // 上限保护
        const result = findMatches(editor.state.doc, 'a', {}, 2)
        expect(result.matches).toHaveLength(2)
        expect(result.truncated).toBe(true)
    })

    it('[PF-03] 查找输入在 150ms 防抖窗口内合并请求', async () => {
        const wrapper = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>hello world</p>' }
        })
        await flush()
        const editor = (wrapper.vm as unknown as AEditorExpose).editor!
        const dispatchSpy = vi.spyOn(editor.view, 'dispatch')

        editor.emit('search-replace:open', undefined)
        await flush()
        dispatchSpy.mockClear()

        const input = document.body.querySelector<HTMLInputElement>(
            'input[placeholder="查找内容"]'
        )!
        for (const v of ['h', 'he', 'hel', 'hell', 'hello']) {
            input.value = v
            input.dispatchEvent(new Event('input', { bubbles: true }))
        }
        expect(dispatchSpy).not.toHaveBeenCalled()

        await new Promise((resolve) => setTimeout(resolve, 220))
        expect(dispatchSpy).toHaveBeenCalledTimes(1)
        expect(searchState(editor).term).toBe('hello')

        wrapper.unmount()
    })

    it('[UX-08] 区分大小写 / 全词匹配选项生效，选中文本打开面板自动填充并支持 Esc / Shift+Enter', async () => {
        const optEditor = createEditor('<p>Cat cat catch</p>')
        optEditor.commands.setSearchOptions({ caseSensitive: true })
        optEditor.commands.setSearchTerm('cat')
        expect(searchState(optEditor).matches).toHaveLength(2)

        optEditor.commands.setSearchOptions({ caseSensitive: false, wholeWord: true })
        expect(searchState(optEditor).matches).toHaveLength(2)

        const wrapper = mount(AEditor, {
            attachTo: document.body,
            props: { modelValue: '<p>find find find</p>' }
        })
        await flush()
        const editor = (wrapper.vm as unknown as AEditorExpose).editor!
        // jsdom 缺少 getClientRects，屏蔽 focus 的 scrollIntoView 异步异常
        const focusSpy = vi.spyOn(editor.view, 'focus').mockImplementation(() => {})
        ;(editor.view as unknown as { scrollToSelection: () => void }).scrollToSelection = () => {}
        editor.commands.setTextSelection({ from: 1, to: 5 })
        editor.emit('search-replace:open', undefined)
        await flush()

        const input = document.body.querySelector<HTMLInputElement>(
            'input[placeholder="查找内容"]'
        )!
        expect(input.value).toBe('find')
        expect(document.body.textContent).toContain('1/3')

        // Shift+Enter 跳到上一项（循环到第 3 项）
        input.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true })
        )
        await flush()
        expect(document.body.textContent).toContain('3/3')

        // Esc 关闭并归还焦点
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flush()
        expect(searchState(editor).term).toBe('')
        expect(focusSpy).toHaveBeenCalled()

        wrapper.unmount()
    })
})
