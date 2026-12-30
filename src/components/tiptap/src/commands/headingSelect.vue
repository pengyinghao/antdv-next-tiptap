<script lang="ts" setup>
import type { Editor } from '@tiptap/vue-3'

import { computed, inject, ref } from 'vue'

import ArrowDownSLine from '@/assets/icons/ri--arrow-down-s-line.svg'
import H1Icon from '@/assets/icons/ri--h1.svg'
import H2Icon from '@/assets/icons/ri--h2.svg'
import H3Icon from '@/assets/icons/ri--h3.svg'
import H4Icon from '@/assets/icons/ri--h4.svg'
import H5Icon from '@/assets/icons/ri--h5.svg'
import ParagraphIcon from '@/assets/icons/ri--paragraph.svg'
import { useLocale } from '@/composables/useLocale'

import { editableKey, headingLevelsKey } from '../injectionKeys'
import ToolbarButtonView from '../toolbarButton.vue'
import { useTooltipDelay, TOOLTIP_LEAVE_DELAY } from '../tooltip'

const props = defineProps<{ editor: Editor }>()

const { t } = useLocale()
const tooltipDelay = useTooltipDelay()
const editable = inject(editableKey, ref(true))
const headingLevels = inject(headingLevelsKey, ref<Array<1 | 2 | 3 | 4 | 5 | 6>>([1, 2, 3, 4, 5]))
const isEditable = computed(() => editable.value && props.editor.isEditable)
const menuOpen = ref(false)

const ALL_HEADING_META = computed(() => [
    { level: 1 as const, icon: H1Icon, label: t('heading1') },
    { level: 2 as const, icon: H2Icon, label: t('heading2') },
    { level: 3 as const, icon: H3Icon, label: t('heading3') },
    { level: 4 as const, icon: H4Icon, label: t('heading4') },
    { level: 5 as const, icon: H5Icon, label: t('heading5') },
    { level: 6 as const, icon: H5Icon, label: t('heading6') }
])

const items = computed(() => {
    const allowed = new Set(headingLevels.value)
    return ALL_HEADING_META.value.filter((item) => allowed.has(item.level))
})

const activeLevel = computed(() => {
    for (const item of items.value) {
        if (props.editor.isActive('heading', { level: item.level })) return item.level
    }
    return null
})

const isParagraph = computed(() => activeLevel.value === null && props.editor.isActive('paragraph'))

const activeIcon = computed(
    () => items.value.find((i) => i.level === activeLevel.value)?.icon ?? ParagraphIcon
)

const setParagraph = () => {
    props.editor.chain().focus().setParagraph().run()
    menuOpen.value = false
}

const toggle = (level: 1 | 2 | 3 | 4 | 5 | 6) => {
    props.editor.chain().focus().toggleHeading({ level }).run()
    menuOpen.value = false
}
</script>

<template>
    <a-dropdown
        :trigger="['click']"
        placement="bottomLeft"
        :disabled="!isEditable"
        @open-change="(v: boolean) => (menuOpen = v)"
    >
        <a-tooltip
            :mouse-enter-delay="tooltipDelay"
            :mouse-leave-delay="TOOLTIP_LEAVE_DELAY"
            :title="t('heading')"
            placement="bottom"
        >
            <ToolbarButtonView
                class="select-trigger"
                :label="t('heading')"
                has-popup
                :expanded="menuOpen"
                :active="activeLevel !== null"
                :disabled="!isEditable"
            >
                <component :is="activeIcon" />
                <ArrowDownSLine class="ml-1px" />
            </ToolbarButtonView>
        </a-tooltip>
        <template #popupRender>
            <a-menu>
                <a-menu-item key="paragraph" @click="setParagraph">
                    <div :class="['heading-item', { active: isParagraph }]">
                        <ParagraphIcon />
                        <span>{{ t('paragraph') }}</span>
                    </div>
                </a-menu-item>
                <a-menu-item
                    v-for="item in items"
                    :key="`${item.level}`"
                    @click="toggle(item.level)"
                >
                    <div :class="['heading-item', { active: activeLevel === item.level }]">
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

.heading-item {
    @apply flex items-center gap-8px px-4px py-2px min-w-100px text-text;
    &.active {
        @apply text-primary;
    }
}
</style>
