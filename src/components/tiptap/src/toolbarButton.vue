<script lang="ts" setup>
/**
 * 工具栏按钮的可访问实现：真实 <button>，带 aria-label / aria-pressed / aria-disabled /
 * aria-haspopup / aria-expanded，并显式处理 Enter / Space（prevent 掉原生重复触发）。
 */
const props = withDefaults(
    defineProps<{
        /** 读屏用文案 */
        label: string
        /** 开关型按钮当前是否激活（配合 toggle） */
        active?: boolean
        /** 是否是 toggle 型按钮（决定是否输出 aria-pressed） */
        toggle?: boolean
        disabled?: boolean
        /** 是否带弹出层 */
        hasPopup?: boolean
        /** 弹出层是否展开 */
        expanded?: boolean
        /** 危险操作样式 */
        danger?: boolean
    }>(),
    {
        active: false,
        toggle: false,
        disabled: false,
        hasPopup: false,
        expanded: false,
        danger: false
    }
)

const emit = defineEmits<{ click: [event?: Event] }>()

// 把原生事件透出去：a-dropdown / a-popover 之类的触发组件依赖事件参数
const activate = (event?: Event) => {
    if (props.disabled) return
    emit('click', event)
}
</script>

<template>
    <button
        type="button"
        :class="['toolbar-btn', { active, disabled, danger }]"
        :aria-label="label"
        :aria-pressed="toggle ? (active ? 'true' : 'false') : undefined"
        :aria-disabled="disabled ? 'true' : undefined"
        :aria-haspopup="hasPopup ? 'menu' : undefined"
        :aria-expanded="hasPopup ? (expanded ? 'true' : 'false') : undefined"
        :disabled="disabled"
        @click="activate"
        @keydown.enter.prevent="activate"
        @keydown.space.prevent="activate"
    >
        <slot />
    </button>
</template>

<style lang="scss" scoped>
@use './toolbarButton' as *;

.toolbar-btn {
    @include toolbar-button-square;
    @include toolbar-button-states;
}
</style>
