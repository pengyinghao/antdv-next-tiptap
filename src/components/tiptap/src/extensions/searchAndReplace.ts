import type { Node as PMNode } from '@tiptap/pm/model'

import { Extension } from '@tiptap/core'
import { Fragment } from '@tiptap/pm/model'
import { Plugin, PluginKey, TextSelection, type EditorState } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

/** 查找替换匹配上限，防止超大文档单字搜索阻塞主线程 */
export const MAX_SEARCH_MATCHES = 1000

/** 查找选项 */
export interface SearchOptions {
    caseSensitive: boolean
    wholeWord: boolean
}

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
    options: SearchOptions
    /** 缓存的装饰器集合，避免选区变化时全量重建 */
    decorations: DecorationSet
    /** 是否触达匹配上限 */
    truncated?: boolean
}

export const searchAndReplaceKey = new PluginKey<SearchState>('searchAndReplace')

const DEFAULT_OPTIONS: SearchOptions = {
    caseSensitive: false,
    wholeWord: false
}

const EMPTY_STATE: SearchState = {
    term: '',
    matches: [],
    index: -1,
    options: DEFAULT_OPTIONS,
    decorations: DecorationSet.empty,
    truncated: false
}

const WORD_CHAR_RE = /[\p{L}\p{N}_]/u

const isWordBoundary = (text: string, start: number, end: number): boolean => {
    const prev = start > 0 ? text[start - 1]! : ''
    const next = end < text.length ? text[end]! : ''
    if (prev && WORD_CHAR_RE.test(prev)) return false
    if (next && WORD_CHAR_RE.test(next)) return false
    return true
}

/**
 * 在整篇文档里按 textblock 拼接纯文本匹配（支持跨 Mark 匹配），
 * 非文本内联叶节点用 U+FFFC 占位且 posMap 记 -1，避免跨节点误匹配。
 */
export const findMatches = (
    doc: PMNode,
    term: string,
    options: Partial<SearchOptions> = {},
    maxMatches = MAX_SEARCH_MATCHES
): { matches: SearchMatch[]; truncated: boolean } => {
    if (!term) return { matches: [], truncated: false }
    const caseSensitive = options.caseSensitive ?? false
    const wholeWord = options.wholeWord ?? false
    const needle = caseSensitive ? term : term.toLowerCase()
    const matches: SearchMatch[] = []
    let truncated = false

    doc.descendants((node, pos) => {
        if (truncated || !node.isTextblock) return
        let text = ''
        const posMap: number[] = []

        node.forEach((child, offset) => {
            const childStart = pos + 1 + offset
            if (child.isText && child.text) {
                text += child.text
                for (let i = 0; i < child.text.length; i++) {
                    posMap.push(childStart + i)
                }
            } else {
                // 内联原子节点占位，阻断跨节点匹配
                text += '\uFFFC'
                posMap.push(-1)
            }
        })

        const haystack = caseSensitive ? text : text.toLowerCase()
        let cursor = haystack.indexOf(needle)
        while (cursor !== -1) {
            const end = cursor + needle.length
            const from = posMap[cursor]
            const last = posMap[end - 1]
            const validSpan =
                from !== undefined &&
                last !== undefined &&
                from >= 0 &&
                last >= 0 &&
                (!wholeWord || isWordBoundary(text, cursor, end))
            if (validSpan) {
                if (matches.length >= maxMatches) {
                    truncated = true
                    break
                }
                matches.push({ from, to: last + 1 })
            }
            cursor = haystack.indexOf(needle, end)
        }
        return false
    })

    return { matches, truncated }
}

const buildDecorations = (doc: PMNode, matches: SearchMatch[], index: number): DecorationSet => {
    if (!matches.length) return DecorationSet.empty
    return DecorationSet.create(
        doc,
        matches.map((match, i) =>
            Decoration.inline(match.from, match.to, {
                class: i === index ? 'search-match search-match-current' : 'search-match'
            })
        )
    )
}

const buildSearchState = (
    doc: PMNode,
    term: string,
    index: number,
    options: SearchOptions,
    maxMatches = MAX_SEARCH_MATCHES
): SearchState => {
    if (!term) return { ...EMPTY_STATE, options }
    const { matches, truncated } = findMatches(doc, term, options, maxMatches)
    const normalized = normalizeIndex(index, matches.length)
    return {
        term,
        matches,
        index: normalized,
        options,
        decorations: buildDecorations(doc, matches, normalized),
        truncated
    }
}

const buildReplacementNode = (
    state: EditorState,
    doc: PMNode,
    match: SearchMatch,
    text: string
) => {
    if (!text) return Fragment.empty
    // 保留原匹配首字符的 marks（加粗、颜色、链接等）
    const $from = doc.resolve(match.from)
    const marks = $from.nodeAfter?.marks ?? $from.marks()
    return state.schema.text(text, marks)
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
            /** 更新查找选项（区分大小写 / 全词匹配） */
            setSearchOptions: (options: Partial<SearchOptions>) => ReturnType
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
                    const current = readState(state)
                    dispatch(
                        state.tr.setMeta(
                            searchAndReplaceKey,
                            buildSearchState(state.doc, term, 0, current.options)
                        )
                    )
                    return true
                },

            setSearchOptions:
                (partial: Partial<SearchOptions>) =>
                ({ state, dispatch }) => {
                    if (!dispatch) return true
                    const current = readState(state)
                    const nextOptions: SearchOptions = { ...current.options, ...partial }
                    dispatch(
                        state.tr.setMeta(
                            searchAndReplaceKey,
                            buildSearchState(state.doc, current.term, 0, nextOptions)
                        )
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
                    const tr = state.tr.setMeta(searchAndReplaceKey, {
                        ...current,
                        index,
                        decorations: buildDecorations(state.doc, current.matches, index)
                    })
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
                    const tr = state.tr.setMeta(searchAndReplaceKey, {
                        ...current,
                        index,
                        decorations: buildDecorations(state.doc, current.matches, index)
                    })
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
                        buildReplacementNode(state, state.doc, match, replacement)
                    )
                    const nextState = buildSearchState(
                        tr.doc,
                        current.term,
                        current.index,
                        current.options
                    )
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
                            buildReplacementNode(state, tr.doc, match, replacement)
                        )
                    }
                    // 若替换结果仍包含关键词，默认高亮第一处而非置为 -1 显示 0/N
                    const nextState = buildSearchState(tr.doc, current.term, 0, current.options)
                    dispatch?.(tr.setMeta(searchAndReplaceKey, nextState))
                    return true
                },

            clearSearchTerm:
                () =>
                ({ state, dispatch }) => {
                    const current = readState(state)
                    dispatch?.(
                        state.tr.setMeta(searchAndReplaceKey, {
                            ...EMPTY_STATE,
                            options: current.options
                        })
                    )
                    return true
                }
        }
    },

    addProseMirrorPlugins() {
        return [
            new Plugin<SearchState>({
                key: searchAndReplaceKey,
                state: {
                    init: () => EMPTY_STATE,
                    apply(tr, value) {
                        const meta = tr.getMeta(searchAndReplaceKey) as SearchState | undefined
                        if (meta) return meta
                        // 文档变了（例如撤销）但没显式设置状态时，重新算匹配并重建缓存装饰器
                        if (tr.docChanged && value.term) {
                            return buildSearchState(tr.doc, value.term, value.index, value.options)
                        }
                        return value
                    }
                },
                props: {
                    decorations(state) {
                        const value = searchAndReplaceKey.getState(state)
                        return value?.term && value.matches.length ? value.decorations : null
                    }
                }
            })
        ]
    }
})
