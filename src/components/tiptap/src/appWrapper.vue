<script lang="ts" setup>
/**
 * 可选的外层 a-app：
 * - enabled=true（默认）：包一层 antdv-next App，保证 message/notification 等静态方法有上下文
 * - enabled=false：不渲染任何额外 DOM，供宿主已经有 a-app 的场景避免嵌套
 */
import { App as AApp } from 'antdv-next'

defineProps<{ enabled: boolean }>()
</script>

<template>
    <AApp v-if="enabled">
        <slot />
    </AApp>
    <slot v-else />
</template>
