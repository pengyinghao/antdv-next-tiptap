import type { EditorView } from '@tiptap/pm/view'

import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'

import type { EditorPlugin } from './types'

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        blockHandle: {
            /** 将顶层块从 fromPos 移动到目标顶层位置 toPos */
            moveBlock: (fromPos: number, toPos: number) => ReturnType
        }
    }
}

const blockHandleKey = new PluginKey('blockHandle')

const findTopLevelBlock = (
    view: EditorView,
    clientY: number
): { pos: number; dom: HTMLElement } | null => {
    const children = Array.from(view.dom.children) as HTMLElement[]
    for (const child of children) {
        const rect = child.getBoundingClientRect()
        if (clientY >= rect.top && clientY <= rect.bottom) {
            try {
                const pos = view.posAtDOM(child, 0)
                const $pos = view.state.doc.resolve(pos)
                if ($pos.depth >= 1) {
                    return { pos: $pos.before(1), dom: child }
                }
            } catch {
                return null
            }
        }
    }
    return null
}

/** 块级拖动把手扩展（零新增依赖，纯 ProseMirror Plugin + moveBlock 命令） */
export const BlockHandle = Extension.create({
    name: 'blockHandle',

    addCommands() {
        return {
            moveBlock:
                (fromPos: number, toPos: number) =>
                ({ state, dispatch }) => {
                    const node = state.doc.nodeAt(fromPos)
                    if (!node) return false
                    const fromEnd = fromPos + node.nodeSize
                    const clampedTo = Math.max(0, Math.min(state.doc.content.size, toPos))
                    if (clampedTo >= fromPos && clampedTo <= fromEnd) return false

                    if (dispatch) {
                        const tr = state.tr
                        tr.delete(fromPos, fromEnd)
                        const insertPos = tr.mapping.map(clampedTo)
                        tr.insert(insertPos, node)
                        dispatch(tr.scrollIntoView())
                    }
                    return true
                }
        }
    },

    addProseMirrorPlugins() {
        const editor = this.editor
        return [
            new Plugin({
                key: blockHandleKey,
                view(editorView) {
                    if (typeof document === 'undefined') return {}

                    const parent = editorView.dom.parentElement
                    if (!parent) return {}

                    const handle = document.createElement('button')
                    handle.type = 'button'
                    handle.className = 'antdv-tiptap-block-handle'
                    handle.setAttribute('draggable', 'true')
                    handle.setAttribute('aria-label', 'Drag block')
                    handle.textContent = '⋮⋮'
                    handle.style.display = 'none'

                    const indicator = document.createElement('div')
                    indicator.className = 'antdv-tiptap-block-drop-indicator'
                    indicator.style.display = 'none'

                    parent.style.position = parent.style.position || 'relative'
                    parent.appendChild(handle)
                    parent.appendChild(indicator)

                    let hoveredPos: number | null = null
                    let draggedPos: number | null = null
                    let dropTargetPos: number | null = null

                    const hideHandle = () => {
                        handle.style.display = 'none'
                        hoveredPos = null
                    }

                    const hideIndicator = () => {
                        indicator.style.display = 'none'
                        dropTargetPos = null
                    }

                    const onMouseMove = (e: MouseEvent) => {
                        if (!editorView.editable) {
                            hideHandle()
                            return
                        }
                        const hit = findTopLevelBlock(editorView, e.clientY)
                        if (!hit) {
                            hideHandle()
                            return
                        }
                        hoveredPos = hit.pos
                        const parentRect = parent.getBoundingClientRect()
                        const blockRect = hit.dom.getBoundingClientRect()
                        handle.style.display = 'flex'
                        handle.style.top = `${blockRect.top - parentRect.top + 2}px`
                    }

                    const onDragStart = (e: DragEvent) => {
                        if (!editorView.editable || hoveredPos === null) {
                            e.preventDefault()
                            return
                        }
                        draggedPos = hoveredPos
                        e.dataTransfer?.setData('text/plain', String(draggedPos))
                        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
                    }

                    const onDragOver = (e: DragEvent) => {
                        if (draggedPos === null || !editorView.editable) return
                        e.preventDefault()
                        const hit = findTopLevelBlock(editorView, e.clientY)
                        if (!hit) {
                            hideIndicator()
                            return
                        }
                        const node = editorView.state.doc.nodeAt(hit.pos)
                        if (!node) return
                        const parentRect = parent.getBoundingClientRect()
                        const rect = hit.dom.getBoundingClientRect()
                        const insertAfter = e.clientY > rect.top + rect.height / 2
                        dropTargetPos = insertAfter ? hit.pos + node.nodeSize : hit.pos
                        indicator.style.display = 'block'
                        indicator.style.top = `${(insertAfter ? rect.bottom : rect.top) - parentRect.top}px`
                    }

                    const onDrop = (e: DragEvent) => {
                        if (draggedPos === null) return
                        e.preventDefault()
                        const from = draggedPos
                        const to = dropTargetPos
                        draggedPos = null
                        hideIndicator()
                        if (to !== null) {
                            editor.commands.moveBlock(from, to)
                        }
                    }

                    const onDragEnd = () => {
                        draggedPos = null
                        hideIndicator()
                    }

                    editorView.dom.addEventListener('mousemove', onMouseMove)
                    handle.addEventListener('dragstart', onDragStart)
                    handle.addEventListener('dragend', onDragEnd)
                    editorView.dom.addEventListener('dragover', onDragOver)
                    editorView.dom.addEventListener('drop', onDrop)

                    return {
                        update() {
                            if (!editorView.editable) {
                                hideHandle()
                                hideIndicator()
                            }
                        },
                        destroy() {
                            editorView.dom.removeEventListener('mousemove', onMouseMove)
                            handle.removeEventListener('dragstart', onDragStart)
                            handle.removeEventListener('dragend', onDragEnd)
                            editorView.dom.removeEventListener('dragover', onDragOver)
                            editorView.dom.removeEventListener('drop', onDrop)
                            handle.remove()
                            indicator.remove()
                        }
                    }
                }
            })
        ]
    }
})

export const blockHandlePlugin: EditorPlugin = {
    name: 'blockHandle',
    extensions: [BlockHandle]
}
