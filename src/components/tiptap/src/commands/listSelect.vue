<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, ref } from 'vue'

import ArrowDownSLine from '@/assets/icons/ri--arrow-down-s-line.svg'
import ListCheck2Icon from '@/assets/icons/ri--list-check-2.svg'
import ListOrderedIcon from '@/assets/icons/ri--list-ordered.svg'
import ListUnorderedIcon from '@/assets/icons/ri--list-unordered.svg'
import { useLocale } from '@/composables/useLocale'

import { editableKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()
const editable = inject(editableKey, ref(true))
const isEditable = computed(() => editable.value && props.editor.isEditable)
const menuOpen = ref(false)

const items = computed(() => {
    const registered = new Set(props.editor.extensionManager.extensions.map((e) => e.name))
    return [
        {
            key: 'bulletList',
            icon: ListUnorderedIcon,
            label: t('listBullet'),
            action: (e: Editor) => e.chain().focus().toggleBulletList().run()
        },
        {
            key: 'orderedList',
            icon: ListOrderedIcon,
            label: t('listOrdered'),
            action: (e: Editor) => e.chain().focus().toggleOrderedList().run()
        },
        {
            key: 'taskList',
            icon: ListCheck2Icon,
            label: t('listTask'),
            action: (e: Editor) => e.chain().focus().toggleTaskList().run()
        }
    ].filter((item) => registered.has(item.key))
})

const activeKey = computed(() => items.value.find((i) => props.editor.isActive(i.key))?.key ?? null)
const activeIcon = computed(
    () =>
        items.value.find((i) => i.key === activeKey.value)?.icon ??
        items.value[0]?.icon ??
        ListUnorderedIcon
)

const handleSelect = (action: (e: Editor) => void) => {
    action(props.editor)
    menuOpen.value = false
}
</script>

<template>
    <a-dropdown
        v-if="items.length > 0"
        :trigger="['click']"
        placement="bottomLeft"
        :disabled="!isEditable"
        @open-change="(v: boolean) => (menuOpen = v)"
    >
        <a-tooltip
            :mouse-enter-delay="tooltipDelay"
            :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
            :title="t('list')"
            placement="bottom"
        >
            <ToolbarButtonView
                class="select-trigger"
                :label="t('list')"
                has-popup
                :expanded="menuOpen"
                :active="activeKey !== null"
                :disabled="!isEditable"
            >
                <component :is="activeIcon" />
                <ArrowDownSLine class="ml-1px" />
            </ToolbarButtonView>
        </a-tooltip>
        <template #popupRender>
            <a-menu>
                <a-menu-item
                    v-for="item in items"
                    :key="item.key"
                    @click="handleSelect(item.action)"
                >
                    <div :class="['list-item', { active: activeKey === item.key }]">
                        <component :is="item.icon" />
                        <span>{{ item.label }}</span>
                    </div>
                </a-menu-item>
            </a-menu>
        </template>
    </a-dropdown>
</template>

<style lang="scss" scoped>
@use '../toolbarButton' as *;

.select-trigger {
    width: auto;
    min-width: 48px;
    padding: 0 6px;
    gap: 2px;
}

.list-item {
    @apply flex items-center gap-8px px-4px py-2px min-w-100px;
    color: var(--ant-color-text);

    &.active {
        color: var(--ant-color-primary);
    }
}
</style>
