import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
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

/**
 * 代码块功能扩展
 * 使用 lowlight (highlight.js) 提供语法高亮
 */
export const codeBlockPlugin: EditorPlugin = {
    name: 'codeBlock',
    extensions: [CodeBlockLowlight.configure({ lowlight })],
    toolbar: [
        {
            icon: CodeBoxLineIcon,
            title: 'codeBlock',
            action: (editor) => editor.chain().focus().toggleCodeBlock().run(),
            isActive: (editor) => editor.isActive('codeBlock')
        }
    ]
}
