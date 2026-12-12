import { Node, type NodeViewProps } from '@tiptap/core'
import { DecorationSet } from '@tiptap/pm/view'
import { Editor } from '@tiptap/vue-3'
import { ref } from 'vue'

import { editableKey } from '../injectionKeys'

/** 独立挂载 NodeView 时补齐 VueNodeViewRenderer 与 AEditor 提供的上下文。 */
export const nodeViewProvide = () => ({
    onDragStart: () => {},
    decorationClasses: ref(''),
    [editableKey as symbol]: ref(true)
})

export const nodeViewProps = (editor: Editor, pos: number): NodeViewProps => {
    const node = editor.state.doc.nodeAt(pos)
    if (!node) throw new Error(`位置 ${pos} 没有 NodeView 节点`)
    const extension = editor.extensionManager.extensions.find(
        (item) => item.name === node.type.name
    )
    if (!(extension instanceof Node)) throw new Error(`未找到节点扩展 ${node.type.name}`)

    return {
        editor,
        node,
        view: editor.view,
        extension,
        getPos: () => pos,
        decorations: [],
        innerDecorations: DecorationSet.empty,
        selected: false,
        HTMLAttributes: {},
        updateAttributes: () => {},
        deleteNode: () => {}
    }
}
