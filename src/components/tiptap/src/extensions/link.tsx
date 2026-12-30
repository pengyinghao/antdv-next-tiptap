import { Link } from '@tiptap/extension-link'
import { Plugin, PluginKey } from '@tiptap/pm/state'

import type { EditorPlugin } from './types'

import LinkButton from '../commands/linkButton.vue'
import { isSafeLinkUrl } from '../urlSafety'

declare module '@tiptap/core' {
    /** 唤起链接编辑弹窗的事件 */
    interface EditorEvents {
        'link:edit': undefined
    }
}

/**
 * 链接扩展：
 * - openOnClick 关闭（单击只放光标 / 选中，符合编辑习惯）
 * - Mod/Ctrl + 单击时用新标签页打开链接（编辑器内也能直接打开）
 * - 统一走 URL 安全协议白名单校验
 */
export const LinkExtension = Link.configure({
    openOnClick: false,
    isAllowedUri: (url) => isSafeLinkUrl(url)
}).extend({
    addProseMirrorPlugins() {
        const plugins = this.parent?.() ?? []
        const editor = this.editor

        return [
            ...plugins,
            new Plugin({
                key: new PluginKey('linkModClick'),
                props: {
                    handleClick(view, pos, event) {
                        if (!(event.metaKey || event.ctrlKey)) return false

                        const linkType = view.state.schema.marks.link
                        if (!linkType) return false

                        const mark =
                            view.state.doc
                                .resolve(pos)
                                .marks()
                                .find((m) => m.type === linkType) ??
                            (view.state.doc.nodeAt(pos)?.marks ?? []).find(
                                (m) => m.type === linkType
                            )
                        const href = mark?.attrs.href as string | undefined
                        if (!href || !isSafeLinkUrl(href)) return false

                        event.preventDefault()
                        window.open(href, mark?.attrs.target || '_blank', 'noopener,noreferrer')
                        editor.commands.focus()
                        return true
                    }
                }
            })
        ]
    }
})

/**
 * 链接功能扩展
 * 提供超链接插入、编辑和删除功能
 */
export const linkPlugin: EditorPlugin = {
    name: 'link',
    extensions: [LinkExtension],
    toolbar: [
        { divider: true },
        {
            type: 'component',
            render: (editor) => <LinkButton editor={editor} />
        }
    ]
}
