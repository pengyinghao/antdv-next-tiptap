import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import markdown from 'highlight.js/lib/languages/markdown'
import shell from 'highlight.js/lib/languages/shell'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import { createLowlight, type LanguageFn } from 'lowlight'

import CodeBoxLineIcon from '@/assets/icons/ri--code-box-line.svg'

import type { EditorPlugin } from './types'

import CodeBlockView from '../commands/codeBlockView.vue'

/**
 * 默认注册的语法（覆盖代码块里的常见场景）。
 * 不再用 lowlight/common（几十种语言），避免把用不到的语言打进包里；
 * 需要其它语言时用 registerLanguage 手动注册，见 README。
 */
export const defaultLanguages = {
    bash,
    css,
    javascript,
    json,
    markdown,
    shell,
    typescript,
    // highlight.js 里 html / xml 共用 xml 语法，自动带 html 别名
    xml
} satisfies Record<string, LanguageFn>

/** 代码块高亮用的 lowlight 实例（与内部 extension 共用同一份） */
export const lowlight = createLowlight(defaultLanguages)

/**
 * 注册额外的语法。
 * @example registerLanguage('python', python)
 */
export const registerLanguage = (name: string, language: LanguageFn) => {
    lowlight.register({ [name]: language })
}

const CustomCodeBlock = CodeBlockLowlight.configure({ lowlight }).extend({
    addNodeView() {
        return VueNodeViewRenderer(CodeBlockView)
    },
    addKeyboardShortcuts() {
        return {
            Tab: () => {
                if (!this.editor.isActive('codeBlock')) return false
                return this.editor.commands.insertContent('  ')
            },
            'Shift-Tab': () => {
                if (!this.editor.isActive('codeBlock')) return false
                const { state, dispatch } = this.editor.view
                const { $from } = state.selection
                const blockStart = $from.start()
                const offset = $from.parentOffset
                const textBefore = $from.parent.textContent.slice(0, offset)
                const lineStartOffset = textBefore.lastIndexOf('\n') + 1
                const lineText = $from.parent.textContent.slice(lineStartOffset)
                const spaces = lineText.startsWith('  ') ? 2 : lineText.startsWith(' ') ? 1 : 0
                if (!spaces) return true
                dispatch(
                    state.tr.delete(
                        blockStart + lineStartOffset,
                        blockStart + lineStartOffset + spaces
                    )
                )
                return true
            }
        }
    }
})

/**
 * 代码块功能扩展
 * 使用 lowlight (highlight.js) 提供语法高亮，顶部支持语言切换与一键复制
 */
export const codeBlockPlugin: EditorPlugin = {
    name: 'codeBlock',
    extensions: [CustomCodeBlock],
    toolbar: [
        {
            icon: CodeBoxLineIcon,
            title: 'codeBlock',
            action: (editor) => editor.chain().focus().toggleCodeBlock().run(),
            isActive: (editor) => editor.isActive('codeBlock')
        }
    ]
}
