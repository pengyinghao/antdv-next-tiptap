#!/usr/bin/env node
/**
 * 构建产物守门：
 * 1. 体积上限（dist/index.mjs / dist/index.css，按原始大小 + gzip 双重限制）
 * 2. dts 目录布局（不允许残留 dist/types/**\/src/**，入口类型文件必须存在）
 * 3. package.json exports 指向的文件必须存在
 *
 * 用法：pnpm build:lib && pnpm check:dist
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const root = process.cwd()
const failures = []

/** 体积预算：留出约 10% 余量，超了就是引入新依赖或没按需打包 */
// 用十进制 kB，和 vite build 的输出口径保持一致
const BUDGETS = [
    // 拆分 /core + /plugins + /locales 后主入口仅 43 kB（公共扩展 chunk 183 kB）
    { file: 'dist/index.mjs', max: 220 * 1000, maxGzip: 65 * 1000 },
    { file: 'dist/core.mjs', max: 30 * 1000, maxGzip: 10 * 1000 },
    { file: 'dist/plugins.mjs', max: 10 * 1000, maxGzip: 4 * 1000 },
    { file: 'dist/index.css', max: 36 * 1000, maxGzip: 7 * 1000 },
    // /locales 子入口 + 共享 chunk 也要有上限
    { file: 'dist/locales.mjs', max: 10 * 1000, maxGzip: 3 * 1000 }
]

const kb = (bytes) => `${(bytes / 1000).toFixed(2)} kB`

for (const budget of BUDGETS) {
    const file = resolve(root, budget.file)
    if (!existsSync(file)) {
        failures.push(`${budget.file} 不存在，请先执行 pnpm build:lib`)
        continue
    }
    const raw = readFileSync(file)
    const gzip = gzipSync(raw)
    const rawSize = raw.length
    const gzipSize = gzip.length
    const ok = rawSize <= budget.max && gzipSize <= budget.maxGzip
    console.log(
        `${ok ? '✓' : '✗'} ${budget.file}  ${kb(rawSize)} (gzip ${kb(gzipSize)}) / 上限 ${kb(budget.max)} (gzip ${kb(budget.maxGzip)})`
    )
    if (!ok) {
        failures.push(
            `${budget.file} 超出体积预算：${kb(rawSize)} (gzip ${kb(gzipSize)})，上限 ${kb(budget.max)} (gzip ${kb(budget.maxGzip)})`
        )
    }
}

const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name)
        return entry.isDirectory() ? [full, ...walk(full)] : [full]
    })

const typesDir = resolve(root, 'dist/types')
if (!existsSync(typesDir)) {
    failures.push('dist/types 不存在，请先执行 pnpm build:lib')
} else {
    const nestedSrc = walk(typesDir).filter((dir) => dir.endsWith(`${join('', 'src')}`))
    if (nestedSrc.length) {
        failures.push(`dts 目录里仍有 src/ 层级：${nestedSrc.slice(0, 3).join(', ')}`)
    }
    for (const required of ['dist/types/index.d.ts', 'dist/types/tiptap/tiptapProps.d.ts']) {
        if (!existsSync(resolve(root, required))) {
            failures.push(`缺少类型入口文件：${required}`)
        }
    }
}

const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
for (const [key, value] of Object.entries(pkg.exports ?? {})) {
    const targets = typeof value === 'string' ? [value] : Object.entries(value)
    for (const [kind, target] of targets) {
        if (typeof target !== 'string') continue
        if (!existsSync(resolve(root, target))) {
            failures.push(
                `package.json exports["${key}"].${kind} 指向不存在的文件：${target}`
            )
        }
    }
}
if (pkg.types && !existsSync(resolve(root, pkg.types))) {
    failures.push(`package.json types 指向不存在的文件：${pkg.types}`)
}

// 顺手检查产物体积统计里没有把 sourcemap 打进来
const distFiles = existsSync(resolve(root, 'dist')) ? walk(resolve(root, 'dist')) : []
const maps = distFiles.filter((file) => file.endsWith('.map'))
if (maps.length) {
    failures.push(`dist 里不应包含 sourcemap：${maps.map((f) => f.replace(root + '/', '')).join(', ')}`)
}

if (failures.length) {
    console.error('\n构建产物检查失败：')
    for (const failure of failures) console.error(` - ${failure}`)
    process.exit(1)
}

console.log('构建产物检查通过')
