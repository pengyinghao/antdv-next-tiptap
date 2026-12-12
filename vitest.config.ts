import { AntdvNextResolver } from '@antdv-next/auto-import-resolver'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import { fileURLToPath, URL } from 'node:url'
import unocss from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import svgLoader from 'vite-svg-loader'
import { defineConfig } from 'vitest/config'

export default defineConfig({
    plugins: [
        vue(),
        vueJsx(),
        unocss(),
        Components({
            resolvers: [AntdvNextResolver()],
            extensions: ['vue'],
            dirs: [],
            dts: false
        }),
        AutoImport({
            dts: false,
            dirs: [],
            imports: ['vue']
        }),
        svgLoader()
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url))
        }
    },
    test: {
        environment: 'jsdom',
        include: ['src/**/*.{test,spec}.{ts,tsx}'],
        setupFiles: ['./vitest.setup.ts'],
        // 组件样式由 UnoCSS 生成，测试里不需要真实样式
        css: false,
        restoreMocks: true,
        server: {
            deps: {
                // antdv-next / @v-c/* 的 ESM 产物里有不带扩展名的 dayjs 子路径，
                // 交给 Vite 转换（inline）而不是 Node 原生 ESM 解析
                inline: [/antdv-next/, /@v-c\//, /dayjs/]
            }
        }
    }
})
