import type { Node as PMNode } from '@tiptap/pm/model'

import { Extension } from '@tiptap/core'
import { Fragment } from '@tiptap/pm/model'
import { Plugin, PluginKey, TextSelection, type EditorState } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

/** 一处匹配在文档中的位置 */
export interface SearchMatch {
    from: number
    to: number
}

/** 查找替换插件的状态 */
export interface SearchState {
    term: string
    matches: SearchMatch[]
    /** 当前高亮的匹配下标，-1 表示没有 */
    index: number
}

export const searchAndReplaceKey = new PluginKey<SearchState>('searchAndReplace')

const EMPTY_STATE: SearchState = { term: '', matches: [], index: -1 }

/** 在整篇文档里做不区分大小写的纯文本匹配 */
export const findMatches = (doc: PMNode, term: string): SearchMatch[] => {
    const needle = term.toLowerCase()
    if (!needle) return []

    const matches: SearchMatch[] = []
    doc.descendants((node, pos) => {
        if (!node.isText || !node.text) return
        const haystack = node.text.toLowerCase()
        let cursor = haystack.indexOf(needle)
        while (cursor !== -1) {
            matches.push({ from: pos + cursor, to: pos + cursor + term.length })
            cursor = haystack.indexOf(needle, cursor + needle.length)
        }
    })
    return matches
}

const normalizeIndex = (index: number, total: number) => {
    if (!total) return -1
    return ((index % total) + total) % total
}

declare module '@tiptap/core' {
    /** Ctrl/Cmd+F 打开查找面板时派发的事件 */
    interface EditorEvents {
        'search-replace:open': undefined
    }

    interface Commands<ReturnType> {
        searchAndReplace: {
            /** 设置查找词，重置到第一处匹配 */
            setSearchTerm: (term: string) => ReturnType
            /** 跳到下一个匹配 */
            nextSearchResult: () => ReturnType
            /** 跳到上一个匹配 */
            prevSearchResult: () => ReturnType
            /** 用 replacement 替换当前匹配 */
            replaceSearchResult: (replacement: string) => ReturnType
            /** 替换全部匹配 */
            replaceAllSearchResults: (replacement: string) => ReturnType
            /** 清空查找状态 */
            clearSearchTerm: () => ReturnType
        }
    }
}

/**
 * 查找替换扩展
 * - 命中文本用 decoration 高亮（`search-match` / `search-match-current`）
 * - Ctrl/Cmd+F 触发 `search-replace:open` 事件，由工具栏的搜索面板接住
 */
export const SearchAndReplace = Extension.create({
    name: 'searchAndReplace',

    addKeyboardShortcuts() {
        return {
            'Mod-f': () => {
                this.editor.emit('search-replace:open', undefined)
                return true
            }
        }
    },

    addCommands() {
        const readState = (state: EditorState) => searchAndReplaceKey.getState(state) ?? EMPTY_STATE

        return {
            setSearchTerm:
                (term: string) =>
                ({ state, dispatch }) => {
                    if (!dispatch) return true
                    const matches = findMatches(state.doc, term)
                    dispatch(
                        state.tr.setMeta(searchAndReplaceKey, {
                            term,
                            matches,
                            index: matches.length ? 0 : -1
                        })
                    )
                    return true
                },

            nextSearchResult:
                () =>
                ({ state, dispatch }) => {
                    const current = readState(state)
                    if (!current.matches.length) return false
                    const index = normalizeIndex(current.index + 1, current.matches.length)
                    const match = current.matches[index]!
                    const tr = state.tr.setMeta(searchAndReplaceKey, { ...current, index })
                    tr.setSelection(
                        TextSelection.create(tr.doc, match.from, match.to)
                    ).scrollIntoView()
                    dispatch?.(tr)
                    return true
                },

            prevSearchResult:
                () =>
                ({ state, dispatch }) => {
                    const current = readState(state)
                    if (!current.matches.length) return false
                    const index = normalizeIndex(current.index - 1, current.matches.length)
                    const match = current.matches[index]!
                    const tr = state.tr.setMeta(searchAndReplaceKey, { ...current, index })
                    tr.setSelection(
                        TextSelection.create(tr.doc, match.from, match.to)
                    ).scrollIntoView()
                    dispatch?.(tr)
                    return true
                },

            replaceSearchResult:
                (replacement: string) =>
                ({ state, dispatch }) => {
                    const current: SearchState | undefined = searchAndReplaceKey.getState(state)
                    const match = current?.matches[current.index]
                    if (!current || !match) return false

                    const tr = state.tr.replaceWith(
                        match.from,
                        match.to,
                        replacement ? state.schema.text(replacement) : Fragment.empty
                    )
                    // doc 变了，重新算一遍匹配；下标尽量停在原位
                    const matches = findMatches(tr.doc, current.term)
                    const nextState: SearchState = {
                        term: current.term,
                        matches,
                        index: normalizeIndex(current.index, matches.length)
                    }
                    dispatch?.(tr.setMeta(searchAndReplaceKey, nextState))
                    return true
                },

            replaceAllSearchResults:
                (replacement: string) =>
                ({ state, dispatch }) => {
                    const current: SearchState | undefined = searchAndReplaceKey.getState(state)
                    if (!current?.matches.length) return false

                    const tr = state.tr
                    // 从后往前替换，避免前面的替换影响后面的位置
                    for (let i = current.matches.length - 1; i >= 0; i--) {
                        const match = current.matches[i]!
                        tr.replaceWith(
                            match.from,
                            match.to,
                            replacement ? state.schema.text(replacement) : Fragment.empty
                        )
                    }
                    dispatch?.(
                        tr.setMeta(searchAndReplaceKey, {
                            term: current.term,
                            matches: findMatches(tr.doc, current.term),
                            index: -1
                        })
                    )
                    return true
                },

            clearSearchTerm:
                () =>
                ({ state, dispatch }) => {
                    dispatch?.(state.tr.setMeta(searchAndReplaceKey, EMPTY_STATE))
                    return true
                }
        }
    },

    addProseMirrorPlugins() {
        // 仅移动选区时 apply 会沿用原状态，文档、查找词或当前匹配改变时才生成新状态。
        const decorationsByState = new WeakMap<SearchState, DecorationSet>()

        return [
            new Plugin<SearchState>({
                key: searchAndReplaceKey,
                state: {
                    init: () => EMPTY_STATE,
                    apply(tr, value) {
                        const meta = tr.getMeta(searchAndReplaceKey) as SearchState | undefined
                        if (meta) return meta
                        // 文档变了（例如撤销）但没显式设置状态时，重新算匹配
                        if (tr.docChanged && value.term) {
                            const matches = findMatches(tr.doc, value.term)
                            return {
                                ...value,
                                matches,
                                index: normalizeIndex(value.index, matches.length)
                            }
                        }
                        return value
                    }
                },
                props: {
                    decorations(state) {
                        const value = searchAndReplaceKey.getState(state)
                        if (!value?.term || !value.matches.length) return null

                        const cached = decorationsByState.get(value)
                        if (cached) return cached

                        const decorations = DecorationSet.create(
                            state.doc,
                            value.matches.map((match, i) =>
                                Decoration.inline(match.from, match.to, {
                                    class:
                                        i === value.index
                                            ? 'search-match search-match-current'
                                            : 'search-match'
                                })
                            )
                        )
                        decorationsByState.set(value, decorations)
                        return decorations
                    }
                }
            })
        ]
    }
})
