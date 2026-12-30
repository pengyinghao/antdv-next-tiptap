import { Mark, mergeAttributes } from '@tiptap/core'

import SubscriptIcon from '@/assets/icons/ri--subscript.svg'

import type { EditorPlugin } from './types'

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        subscript: {
            setSubscript: () => ReturnType
            toggleSubscript: () => ReturnType
            unsetSubscript: () => ReturnType
        }
    }
}

/** 下标扩展（零新增依赖，与 superscript 互斥） */
export const Subscript = Mark.create({
    name: 'subscript',
    excludes: 'superscript',

    parseHTML() {
        return [
            { tag: 'sub' },
            {
                style: 'vertical-align',
                getAttrs: (value) => (value === 'sub' ? {} : false)
            }
        ]
    },

    renderHTML({ HTMLAttributes }) {
        return ['sub', mergeAttributes(HTMLAttributes), 0]
    },

    addCommands() {
        return {
            setSubscript:
                () =>
                ({ commands }) =>
                    commands.setMark(this.name),
            toggleSubscript:
                () =>
                ({ commands }) =>
                    commands.toggleMark(this.name),
            unsetSubscript:
                () =>
                ({ commands }) =>
                    commands.unsetMark(this.name)
        }
    },

    addKeyboardShortcuts() {
        return {
            'Mod-,': () => this.editor.commands.toggleSubscript()
        }
    }
})

export const subscriptPlugin: EditorPlugin = {
    name: 'subscript',
    extensions: [Subscript],
    toolbar: [
        {
            icon: SubscriptIcon,
            title: 'subscript',
            action: (editor) => editor.chain().focus().toggleSubscript().run(),
            isActive: (editor) => editor.isActive('subscript')
        }
    ]
}
