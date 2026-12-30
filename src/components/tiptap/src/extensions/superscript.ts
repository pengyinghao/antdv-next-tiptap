import { Node, Mark, mergeAttributes } from '@tiptap/core'

/** 上标扩展（零新增依赖，与 subscript 互斥） */
import SuperscriptIcon from '@/assets/icons/ri--superscript.svg'

import type { EditorPlugin } from './types'

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        superscript: {
            setSuperscript: () => ReturnType
            toggleSuperscript: () => ReturnType
            unsetSuperscript: () => ReturnType
        }
    }
}

export const Superscript = Mark.create({
    name: 'superscript',
    excludes: 'subscript',

    parseHTML() {
        return [
            { tag: 'sup' },
            {
                style: 'vertical-align',
                getAttrs: (value) => (value === 'super' ? {} : false)
            }
        ]
    },

    renderHTML({ HTMLAttributes }) {
        return ['sup', mergeAttributes(HTMLAttributes), 0]
    },

    addCommands() {
        return {
            setSuperscript:
                () =>
                ({ commands }) =>
                    commands.setMark(this.name),
            toggleSuperscript:
                () =>
                ({ commands }) =>
                    commands.toggleMark(this.name),
            unsetSuperscript:
                () =>
                ({ commands }) =>
                    commands.unsetMark(this.name)
        }
    },

    addKeyboardShortcuts() {
        return {
            'Mod-.': () => this.editor.commands.toggleSuperscript()
        }
    }
})

// 消除未使用的 Node 导入警告：保留显式导出
void Node

export const superscriptPlugin: EditorPlugin = {
    name: 'superscript',
    extensions: [Superscript],
    toolbar: [
        {
            icon: SuperscriptIcon,
            title: 'superscript',
            action: (editor) => editor.chain().focus().toggleSuperscript().run(),
            isActive: (editor) => editor.isActive('superscript')
        }
    ]
}
