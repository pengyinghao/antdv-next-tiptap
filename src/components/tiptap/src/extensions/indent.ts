import { Extension, type Editor } from '@tiptap/core'

import IndentDecreaseIcon from '@/assets/icons/ri--indent-decrease.svg'
import IndentIncreaseIcon from '@/assets/icons/ri--indent-increase.svg'

import type { EditorPlugin } from './types'

const MIN_INDENT = 0
const MAX_INDENT = 8
const INDENT_TYPES = new Set(['paragraph', 'heading'])

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        indent: {
            /** 增加缩进（列表内优先 sinkListItem，否则递增段落/标题 indent 属性） */
            indent: () => ReturnType
            /** 减少缩进（列表内优先 liftListItem，否则递减段落/标题 indent 属性） */
            outdent: () => ReturnType
        }
    }
}

const isInsideList = (editor: Editor): boolean =>
    editor.isActive('listItem') || editor.isActive('taskItem')

const applyBlockIndent = (
    state: Editor['state'],
    dispatch: ((tr: Editor['state']['tr']) => void) | undefined,
    delta: 1 | -1
): boolean => {
    const { from, to } = state.selection
    let changed = false
    const tr = state.tr

    state.doc.nodesBetween(from, to, (node, pos) => {
        if (!INDENT_TYPES.has(node.type.name)) return
        const current = Number(node.attrs.indent ?? 0)
        const next = Math.max(MIN_INDENT, Math.min(MAX_INDENT, current + delta))
        if (next === current) return
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next })
        changed = true
    })

    if (changed) dispatch?.(tr)
    return changed
}

/** 段落缩进 / 减少缩进扩展（零新增依赖） */
export const Indent = Extension.create({
    name: 'indent',

    addGlobalAttributes() {
        return [
            {
                types: ['paragraph', 'heading'],
                attributes: {
                    indent: {
                        default: 0,
                        parseHTML: (element) => {
                            const attr = element.getAttribute('data-indent')
                            if (attr) {
                                const parsed = Number.parseInt(attr, 10)
                                return Number.isFinite(parsed)
                                    ? Math.max(MIN_INDENT, Math.min(MAX_INDENT, parsed))
                                    : 0
                            }
                            const pl = (element as HTMLElement).style.paddingLeft
                            if (pl?.endsWith('em')) {
                                const em = Number.parseFloat(pl)
                                if (Number.isFinite(em)) {
                                    return Math.max(
                                        MIN_INDENT,
                                        Math.min(MAX_INDENT, Math.round(em / 2))
                                    )
                                }
                            }
                            return 0
                        },
                        renderHTML: (attributes) => {
                            const level = Number(attributes.indent ?? 0)
                            if (!level || level <= 0) return {}
                            return {
                                'data-indent': String(level),
                                style: `padding-left: ${level * 2}em`
                            }
                        }
                    }
                }
            }
        ]
    },

    addCommands() {
        return {
            indent:
                () =>
                ({ state, dispatch }) => {
                    if (
                        this.editor.isActive('taskItem') &&
                        this.editor.can().sinkListItem?.('taskItem')
                    ) {
                        return this.editor.commands.sinkListItem('taskItem')
                    }
                    if (
                        this.editor.isActive('listItem') &&
                        this.editor.can().sinkListItem?.('listItem')
                    ) {
                        return this.editor.commands.sinkListItem('listItem')
                    }
                    return applyBlockIndent(state, dispatch, 1)
                },
            outdent:
                () =>
                ({ state, dispatch }) => {
                    if (
                        this.editor.isActive('taskItem') &&
                        this.editor.can().liftListItem?.('taskItem')
                    ) {
                        return this.editor.commands.liftListItem('taskItem')
                    }
                    if (
                        this.editor.isActive('listItem') &&
                        this.editor.can().liftListItem?.('listItem')
                    ) {
                        return this.editor.commands.liftListItem('listItem')
                    }
                    return applyBlockIndent(state, dispatch, -1)
                }
        }
    },

    addKeyboardShortcuts() {
        return {
            // Tab 仅在列表内（非代码块、非表格）接管，避免破坏表单焦点 Tab 导航无障碍
            Tab: () => {
                if (this.editor.isActive('codeBlock') || this.editor.isActive('table')) return false
                if (!isInsideList(this.editor)) return false
                return this.editor.commands.indent()
            },
            'Shift-Tab': () => {
                if (this.editor.isActive('codeBlock') || this.editor.isActive('table')) return false
                if (!isInsideList(this.editor)) return false
                return this.editor.commands.outdent()
            },
            'Mod-]': () => this.editor.commands.indent(),
            'Mod-[': () => this.editor.commands.outdent()
        }
    }
})

export const indentPlugin: EditorPlugin = {
    name: 'indent',
    extensions: [Indent],
    toolbar: [
        { divider: true },
        {
            icon: IndentDecreaseIcon,
            title: 'outdent',
            action: (editor) => editor.chain().focus().outdent().run()
        },
        {
            icon: IndentIncreaseIcon,
            title: 'indent',
            action: (editor) => editor.chain().focus().indent().run()
        }
    ]
}
