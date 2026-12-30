<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { onBeforeUnmount, ref, watch } from 'vue'

import { useLocale } from '@/composables/useLocale'

import type { OutlineItem } from '../tiptapProps'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()
const items = ref<OutlineItem[]>([])

const syncOutline = () => {
    const doc = props.editor?.state.doc
    if (!doc) {
        items.value = []
        return
    }
    const next: OutlineItem[] = []
    let idx = 0
    doc.descendants((node, pos) => {
        if (node.type.name !== 'heading') return
        next.push({
            id: `heading-${idx++}`,
            level: Number(node.attrs.level ?? 1),
            text: node.textContent,
            pos
        })
    })
    items.value = next
}

const onTransaction = ({ transaction }: { transaction: { docChanged: boolean } }) => {
    if (transaction.docChanged) syncOutline()
}

watch(
    () => props.editor,
    (next, prev) => {
        prev?.off('transaction', onTransaction)
        next?.on('transaction', onTransaction)
        syncOutline()
    },
    { immediate: true }
)

onBeforeUnmount(() => {
    props.editor?.off('transaction', onTransaction)
})

const jumpTo = (item: OutlineItem) => {
    const targetPos = Math.min(props.editor.state.doc.content.size, item.pos + 1)
    props.editor.chain().focus().setTextSelection(targetPos).scrollIntoView().run()
    try {
        const dom = props.editor.view.nodeDOM(item.pos)
        if (dom instanceof HTMLElement && typeof dom.scrollIntoView === 'function') {
            dom.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
    } catch {
        // 忽略 jsdom / 游离节点滚动异常
    }
}
</script>

<template>
    <nav class="antdv-tiptap-outline" :aria-label="t('outline')">
        <div class="antdv-tiptap-outline__title">{{ t('outline') }}</div>
        <div v-if="!items.length" class="antdv-tiptap-outline__empty">{{ t('outlineEmpty') }}</div>
        <ul v-else class="antdv-tiptap-outline__list">
            <li
                v-for="item in items"
                :key="item.id"
                class="antdv-tiptap-outline__item"
                :style="{ paddingLeft: `${(item.level - 1) * 12 + 8}px` }"
            >
                <button
                    type="button"
                    class="antdv-tiptap-outline__link"
                    :title="item.text"
                    @click="jumpTo(item)"
                >
                    {{ item.text || `H${item.level}` }}
                </button>
            </li>
        </ul>
    </nav>
</template>

<style lang="scss" scoped>
.antdv-tiptap-outline {
    width: 200px;
    flex-shrink: 0;
    padding: 8px;
    border-left: 1px solid var(--tiptap-border);
    overflow-y: auto;
    font-size: 13px;

    &__title {
        font-weight: 600;
        margin-bottom: 6px;
        color: var(--tiptap-text);
    }

    &__empty {
        color: var(--tiptap-text-secondary);
        font-size: 12px;
    }

    &__list {
        list-style: none;
        margin: 0;
        padding: 0;
    }

    &__link {
        display: block;
        width: 100%;
        padding: 3px 4px;
        text-align: left;
        background: transparent;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        color: var(--tiptap-text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;

        &:hover {
            color: var(--tiptap-link);
            background: var(--ant-color-primary-bg);
        }
    }
}
</style>
