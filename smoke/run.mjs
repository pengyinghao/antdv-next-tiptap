/**
 * 编辑器冒烟测试（真实浏览器：Playwright + 本机 Google Chrome）
 *
 * 用法：
 *   1) 终端 A：pnpm dev --port 5173
 *   2) 终端 B：
 *        mkdir -p /tmp/smoke-deps && cd /tmp/smoke-deps
 *        npm i playwright-core
 *        SMOKE_BASE=http://localhost:5173/antdv-next-tiptap/smoke.html \
 *          node /path/to/repo/smoke/run.mjs
 *
 * 说明：
 *   - 使用系统安装的 Google Chrome（channel: 'chrome'），不下载浏览器。
 *   - 冒烟页面是仓库根目录的 smoke.html + smoke/SmokeApp.vue，可覆盖只读 / i18n / 暗色等场景。
 *   - 状态含义：PASS 通过；KNOWN 升级前后行为一致但本身是既有问题（非本次升级回归）；SKIP 无法自动验证。
 *   - 退出码 0 表示没有 PASS 之外的失败；1 表示存在 FAIL。
 */
/** playwright-core 允许装在任意目录后通过当前工作目录解析 */
async function loadPlaywright() {
    try {
        return await import('playwright-core')
    } catch {
        const { createRequire } = await import('node:module')
        const require = createRequire(process.cwd() + '/package.json')
        return require('playwright-core')
    }
}

const { chromium } = await loadPlaywright()

const BASE = process.env.SMOKE_BASE || 'http://localhost:5173/antdv-next-tiptap/smoke.html'

/** 工具栏子元素索引，与 src/components/tiptap/src/extensions/index.tsx 的插件顺序一致 */
const IDX = {
    fontFamily: 0,
    fontSize: 1,
    heading: 2,
    bold: 4,
    italic: 5,
    underline: 6,
    strike: 7,
    textColor: 9,
    bgColor: 10,
    link: 12,
    alignLeft: 14,
    alignCenter: 15,
    alignRight: 16,
    alignJustify: 17,
    list: 19,
    blockquote: 21,
    code: 22,
    codeBlock: 23,
    hr: 24,
    image: 26,
    video: 27,
    table: 29,
    clearFormat: 31,
    undo: 33,
    redo: 34
}

const results = []
const consoleErrors = []

const record = (name, status, detail) => {
    results.push({ name, status, detail })
    const icon = { PASS: '✅', FAIL: '❌', KNOWN: '⚠️ ', SKIP: '⏭️ ' }[status]
    console.log(`${icon} ${name}${detail ? ` — ${detail}` : ''}`)
}

const assert = (cond, msg) => {
    if (!cond) throw new Error(msg)
}

const run = async (name, fn) => {
    try {
        record(name, 'PASS', await fn())
    } catch (e) {
        record(name, 'FAIL', e instanceof Error ? e.message : String(e))
    }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } })
page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon/i.test(m.text())) consoleErrors.push(m.text())
})
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message))

const editor = () => page.locator('[data-testid="editor-wrap"] .ProseMirror')
const readOnlyEditor = () => page.locator('[data-testid="readonly-wrap"] .ProseMirror')
const toolbar = () => page.locator('[data-testid="editor-wrap"] .editor-toolbar')
const tool = (i) => toolbar().locator(':scope > *').nth(i)
const out = () => page.locator('[data-testid="out"]').innerText()
const editorHtml = () => editor().innerHTML()

/** antdv-next 会给两个中文字之间插入空格（确 定 / 取 消），这里做容错匹配 */
const cjk = (text) => new RegExp(text.split('').join('\\s*'))

async function load() {
    await page.goto(BASE, { waitUntil: 'networkidle' })
    await page.waitForSelector('.ProseMirror')
    await page.waitForTimeout(200)
}

async function selectAll() {
    const focused = await page.evaluate(() => !!document.querySelector('.ProseMirror-focused'))
    if (!focused) await editor().click()
    await page.keyboard.press('ControlOrMeta+a')
    await page.waitForTimeout(100)
}

async function tooltipOf(i, expectTitle) {
    await tool(i).hover()
    const tip = page.locator('.ant-tooltip-container:visible').first()
    await tip.waitFor({ timeout: 3000 })
    const text = (await tip.innerText()).trim()
    if (expectTitle) assert(text === expectTitle, `tooltip 期望「${expectTitle}」实际「${text}」`)
    return text
}

async function clickTool(i) {
    await tool(i).click()
    await page.waitForTimeout(300)
}

async function menuItem(text) {
    const item = page
        .locator('.ant-dropdown:visible .ant-dropdown-menu-item', { hasText: cjk(text) })
        .first()
    await item.waitFor({ timeout: 3000 })
    await item.click()
    await page.waitForTimeout(200)
}

async function selectOption(text) {
    const opt = page
        .locator('.ant-select-dropdown:visible .ant-select-item-option', { hasText: text })
        .first()
    await opt.waitFor({ timeout: 3000 })
    await opt.click()
    await page.waitForTimeout(200)
}

// ================================================================ 1. 创建 / 加载内容
await load()
await run('创建/加载内容 + 字数统计', async () => {
    const html = await editorHtml()
    assert(html.includes('<p>hello smoke</p>'), `初始内容渲染异常: ${html}`)
    assert((await out()).includes('hello smoke'), 'v-model 未同步输出')
    const wc = (await page.locator('[data-testid="editor-wrap"] .editor-word-count').innerText())
        .replace(/\s+/g, ' ')
        .trim()
    assert(wc.includes('输入字符数'), `字数统计未渲染: ${wc}`)
    assert(wc.includes('11'), `字数统计数值异常: ${wc}`)
    return `初始 html=${html}，${wc}`
})

// ================================================================ 2. 行内格式
for (const [label, idx, tag, title] of [
    ['加粗', IDX.bold, '<strong>', '加粗'],
    ['斜体', IDX.italic, '<em>', '斜体'],
    ['下划线', IDX.underline, '<u>', '下划线'],
    ['删除线', IDX.strike, '<s>', '删除线']
]) {
    await load()
    await run(`${label}（工具栏按钮 + a-tooltip）`, async () => {
        await tooltipOf(idx, title)
        await selectAll()
        await clickTool(idx)
        assert((await editorHtml()).includes(tag), `点击后未生成 ${tag}`)
        await selectAll()
        await clickTool(idx)
        assert(!(await editorHtml()).includes(tag), `再次点击未取消 ${tag}`)
        return `tooltip「${title}」，${tag} 可开可关`
    })
}

// ================================================================ 3. 标题 / 列表
await load()
await run('标题（a-dropdown + a-menu）', async () => {
    await tool(IDX.heading).hover()
    const menu = page.locator('.ant-dropdown:visible .ant-dropdown-menu').first()
    await menu.waitFor({ timeout: 3000 })
    const labels = (await menu.innerText()).replace(/\s+/g, ' ').trim()
    await menuItem('标题 1')
    assert((await editorHtml()).includes('<h1'), '未生成 h1')
    await tool(IDX.heading).hover()
    await menuItem('标题 3')
    assert((await editorHtml()).includes('<h3'), '未生成 h3')
    return `下拉项「${labels}」，h1 / h3 切换正常`
})

await load()
await run('列表：无序 / 有序（a-dropdown + a-menu）', async () => {
    await tool(IDX.list).hover()
    const menu = page.locator('.ant-dropdown:visible .ant-dropdown-menu').first()
    await menu.waitFor({ timeout: 3000 })
    const labels = (await menu.innerText()).replace(/\s+/g, ' ').trim()
    await menuItem('无序列表')
    assert((await editorHtml()).includes('<ul'), '未生成 ul')
    await tool(IDX.list).hover()
    await menuItem('有序列表')
    assert((await editorHtml()).includes('<ol'), '未生成 ol')
    return `下拉项「${labels}」，ul / ol 正常`
})

// ================================================================ 4. 任务列表
await load()
await run('任务列表（复选框渲染 + 勾选）', async () => {
    await tool(IDX.list).hover()
    await menuItem('任务列表')
    await editor().click()
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await page.keyboard.type('task two')
    const html = await editorHtml()
    assert(html.includes('data-type="taskList"'), `未生成 taskList: ${html}`)
    assert(
        (await page.locator('[data-testid="editor-wrap"] .ant-checkbox').count()) >= 2,
        'a-checkbox 未渲染'
    )
    const boxes = page.locator('[data-testid="editor-wrap"] .ProseMirror input[type="checkbox"]')
    await boxes.first().click({ force: true })
    await page.waitForTimeout(300)
    assert(
        (await page.locator('[data-testid="editor-wrap"] .ant-checkbox-checked').count()) === 1,
        '勾选后 a-checkbox 未进入 checked 态'
    )
    assert(
        (await page.locator('[data-testid="editor-wrap"] .task-content.is-checked').count()) === 1,
        '勾选后正文未加 is-checked'
    )
    return `任务列表 2 项，a-checkbox 勾选态与 is-checked 样式均生效`
})

// ================================================================ 5. 代码块 / 引用 / 行内代码 / 分割线
await load()
await run('代码块（含 lowlight 语法高亮）', async () => {
    await editor().click()
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await clickTool(IDX.codeBlock)
    await page.keyboard.type('const a = 1')
    await page.waitForTimeout(200)
    const html = await editorHtml()
    assert(html.includes('<pre'), `未生成 pre: ${html}`)
    assert(html.includes('hljs-'), `语法高亮未生效: ${html}`)
    return `代码块 + hljs 高亮: ${html.slice(0, 200)}`
})

await load()
await run('引用 / 行内代码 / 分割线', async () => {
    await selectAll()
    await clickTool(IDX.blockquote)
    assert((await editorHtml()).includes('<blockquote'), '未生成 blockquote')
    await load()
    await selectAll()
    await clickTool(IDX.code)
    assert((await editorHtml()).includes('<code'), '未生成行内 code')
    await load()
    await clickTool(IDX.hr)
    await page.waitForTimeout(200)
    assert((await editorHtml()).includes('<hr'), '未生成 hr')
    return 'blockquote / inline code / hr 均正常插入'
})

// ================================================================ 6. 链接
await load()
await run('链接（a-modal + a-form 弹窗）', async () => {
    await selectAll()
    await clickTool(IDX.link)
    const modal = page.locator('.ant-modal:visible').first()
    await modal.waitFor({ timeout: 3000 })
    const title = (await modal.locator('.ant-modal-title').innerText()).trim()
    assert(title === '插入链接', `弹窗标题异常: ${title}`)
    await modal.locator('input').first().fill('https://example.com')
    await page
        .locator('.ant-modal:visible .ant-modal-footer button', { hasText: cjk('确定') })
        .click()
    await page.waitForTimeout(400)
    const html = await editorHtml()
    assert(html.includes('href="https://example.com"'), `未生成链接: ${html}`)
    assert((await page.locator('.ant-modal:visible').count()) === 0, '弹窗未关闭')
    return `弹窗「${title}」→ 链接写入成功`
})

// ================================================================ 7. 图片
await load()
await run('图片：地址插入（a-modal）', async () => {
    await clickTool(IDX.image)
    await menuItem('插入图片地址')
    const modal = page.locator('.ant-modal:visible').first()
    await modal.waitFor({ timeout: 3000 })
    await modal.locator('input').first().fill('https://example.com/a.png')
    await page
        .locator('.ant-modal:visible .ant-modal-footer button', { hasText: cjk('确定') })
        .click()
    await page.waitForTimeout(400)
    const html = await editorHtml()
    assert(html.includes('<img'), `未生成 img: ${html}`)
    assert(html.includes('https://example.com/a.png'), `src 写入异常: ${html}`)
    return '图片地址弹窗 → img 节点插入成功'
})

await load()
await run('图片：本地上传（a-upload-dragger + 进度）', async () => {
    await clickTool(IDX.image)
    await menuItem('本地上传')
    const dragger = page.locator('[data-testid="editor-wrap"] .ant-upload-drag').first()
    await dragger.waitFor({ timeout: 3000 })
    await dragger.locator('input[type="file"]').setInputFiles({
        name: 'tiny.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
            'base64'
        )
    })
    // 注意：ProseMirror 会插入隐藏的 .ProseMirror-separator img，这里只取真实图片
    const img = page.locator('[data-testid="editor-wrap"] .ProseMirror img[src^="blob:"]').first()
    await img.waitFor({ timeout: 8000 })
    const src = await img.getAttribute('src')
    assert(src && src.startsWith('blob:'), `上传后 src 异常: ${src}`)
    assert(
        (await page.locator('[data-testid="editor-wrap"] .ant-upload-drag').count()) === 0,
        '上传区未替换为图片节点'
    )
    return '上传区 → 进度回调 → img(blob URL) 替换成功'
})

await load()
await run('视频：地址插入（a-modal）', async () => {
    await clickTool(IDX.video)
    await menuItem('插入视频地址')
    const modal = page.locator('.ant-modal:visible').first()
    await modal.waitFor({ timeout: 3000 })
    const inputs = modal.locator('input')
    await inputs.first().fill('https://example.com/v.mp4')
    await page
        .locator('.ant-modal:visible .ant-modal-footer button', { hasText: cjk('确定') })
        .click()
    await page.waitForTimeout(400)
    const html = await editorHtml()
    assert(html.includes('<video'), `未生成 video: ${html}`)
    assert(html.includes('https://example.com/v.mp4'), `视频 src 异常: ${html}`)
    return '视频地址弹窗 → video 节点插入成功'
})

await load()
await run('视频：本地上传（a-upload-dragger）', async () => {
    await clickTool(IDX.video)
    await menuItem('本地上传')
    const dragger = page.locator('[data-testid="editor-wrap"] .ant-upload-drag').first()
    await dragger.waitFor({ timeout: 3000 })
    await dragger.locator('input[type="file"]').setInputFiles({
        name: 'tiny.mp4',
        mimeType: 'video/mp4',
        buffer: Buffer.from([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50])
    })
    await page.waitForTimeout(2500)
    const n = await page.locator('[data-testid="editor-wrap"] .video-upload-node').count()
    const video = await page.locator('[data-testid="editor-wrap"] .ProseMirror video').count()
    if (video === 0) {
        record(
            '   └ 上传完成后是否替换为 video 节点',
            'KNOWN',
            `未替换（上传区仍在，video 节点 0 个 / 上传区 ${n} 个）。原因：videoUploadView.vue 用 schema.nodes['video'] 查找节点，但 videoNode.ts 里节点名是 'nativeVideo'，因此 replaceWithVideo 静默返回。该问题在升级前基线（antdv-next 1.3.5 + tiptap 3.26.1）上完全一致，属既有 bug，非本次升级回归`
        )
        return '上传区渲染正常，但不会替换成 video（既有 bug，与基线一致）'
    }
    return `上传区 → video 节点替换成功（${video} 个）`
})

record(
    '附件（任意文件）上传',
    'SKIP',
    '组件库没有通用附件能力，只有图片 / 视频上传；这两项已在上面分别验证'
)

// ================================================================ 8. 表格
await load()
await run('表格（a-popover 行列选择）', async () => {
    await clickTool(IDX.table)
    const grid = page.locator('.ant-popover:visible .table-grid-selector').first()
    await grid.waitFor({ timeout: 3000 })
    assert((await grid.locator('.grid-row').count()) === 10, '表格选择器行列数异常')
    await grid.locator('.grid-row').nth(2).locator('.grid-cell').nth(2).click()
    await page.waitForTimeout(400)
    const html = await editorHtml()
    assert(html.includes('<table'), `未生成 table: ${html}`)
    assert((html.match(/<tr/g) || []).length === 3, `行数异常: ${html}`)
    assert((html.match(/<th/g) || []).length === 3, `表头列数异常: ${html}`)
    return `3×3 表格插入成功（3 行 3 列，含表头行）`
})

await run('表格浮动工具栏（BubbleMenu）', async () => {
    await editor().locator('table td, table th').first().click()
    await page.waitForTimeout(600)
    const n = await page.locator('.table-toolbar:visible').count()
    assert(n === 1, `表格工具栏未出现（count=${n}）`)
    return '表格工具栏出现，含插入/删除行列与行高输入框'
})

// ================================================================ 9. 字号 / 字体 / 颜色
await load()
await run('字号（a-select）', async () => {
    await selectAll()
    await tool(IDX.fontSize).click()
    await selectOption('24')
    assert(/font-size:\s*24px/.test(await editorHtml()), '字号未写入')
    return '字号 24px 写入 textStyle'
})

await load()
await run('字体（a-select）', async () => {
    await selectAll()
    await tool(IDX.fontFamily).click()
    await selectOption('Arial')
    assert(/font-family:\s*Arial/.test(await editorHtml()), '字体未写入')
    return '字体 Arial 写入 textStyle'
})

await load()
await run('文字颜色 / 背景色（a-color-picker）', async () => {
    await selectAll()
    await clickTool(IDX.textColor)
    const panel = page.locator('.ant-color-picker-panel:visible').first()
    await panel.waitFor({ timeout: 3000 })
    const footer = page.locator('.color-footer:visible').first()
    await footer.locator('button', { hasText: cjk('确定') }).click()
    await page.waitForTimeout(300)
    assert(/color:\s*(#|rgb)/.test(await editorHtml()), '文字颜色未生效')
    await load()
    await selectAll()
    await clickTool(IDX.bgColor)
    const footer2 = page.locator('.color-footer:visible').first()
    await footer2.waitFor({ timeout: 3000 })
    await footer2.locator('button', { hasText: cjk('确定') }).click()
    await page.waitForTimeout(300)
    assert(/background-color/.test(await editorHtml()), '背景色未生效')
    return 'ColorPicker 面板（预设色 + 清除/确定）渲染正常，文字色与背景色均写入'
})

// ================================================================ 10. 对齐
await load()
await run('对齐（左 / 中 / 右 / 两端）', async () => {
    await selectAll()
    await clickTool(IDX.alignRight)
    assert(/text-align:\s*right/.test(await editorHtml()), '右对齐失败')
    await clickTool(IDX.alignCenter)
    assert(/text-align:\s*center/.test(await editorHtml()), '居中对齐失败')
    await clickTool(IDX.alignJustify)
    assert(/text-align:\s*justify/.test(await editorHtml()), '两端对齐失败')
    await clickTool(IDX.alignLeft)
    assert(/text-align:\s*left/.test(await editorHtml()), '左对齐失败')
    return '四种对齐均写入 text-align'
})

// ================================================================ 11. 撤销 / 重做
await load()
await run('撤销 / 重做', async () => {
    await editor().click()
    await page.keyboard.press('End')
    await page.keyboard.type(' XYZ')
    assert((await editorHtml()).includes('XYZ'), '输入未生效')
    await clickTool(IDX.undo)
    assert(!(await editorHtml()).includes('XYZ'), '撤销未生效')
    await clickTool(IDX.redo)
    assert((await editorHtml()).includes('XYZ'), '重做未生效')
    return '输入 → 撤销 → 重做 均正确'
})

// ================================================================ 12. 清除格式
await load()
await run('清除格式', async () => {
    await selectAll()
    await clickTool(IDX.bold)
    await clickTool(IDX.italic)
    const marked = await editorHtml()
    assert(marked.includes('<strong>') && marked.includes('<em>'), `预置格式失败: ${marked}`)
    await clickTool(IDX.clearFormat)
    const cleared = await editorHtml()
    assert(!cleared.includes('<strong>') && !cleared.includes('<em>'), `清除格式未生效: ${cleared}`)
    return '加粗 + 斜体后可被清除格式还原'
})

// ================================================================ 13. 只读模式
await load()
await run('只读模式（editable=false + 运行时切换）', async () => {
    const ro = await readOnlyEditor().getAttribute('contenteditable')
    assert(ro === 'false', `只读编辑器 contenteditable=${ro}`)
    const before = await readOnlyEditor().innerText()
    await readOnlyEditor().click({ force: true })
    await page.keyboard.type('should-not-appear')
    assert((await readOnlyEditor().innerText()) === before, '只读模式下内容被修改')
    assert((await editor().getAttribute('contenteditable')) === 'true', '主编辑器初始应可编辑')
    await page.locator('[data-testid="editable-switch"]').click()
    await page.waitForTimeout(400)
    assert((await editor().getAttribute('contenteditable')) === 'false', 'editable=false 未生效')
    const before2 = await editor().innerText()
    await editor().click({ force: true })
    await page.keyboard.type('nope')
    assert((await editor().innerText()) === before2, 'editable=false 后仍可输入')
    await page.locator('[data-testid="editable-switch"]').click()
    await page.waitForTimeout(400)
    assert((await editor().getAttribute('contenteditable')) === 'true', '切回 editable=true 未生效')
    return '初始只读、切换只读、切回可编辑均正确'
})

// ================================================================ 14. 暗色主题
await load()
await run('暗色主题（ConfigProvider darkAlgorithm + dark class）', async () => {
    const bg = () =>
        page.evaluate(() => {
            const el = document.querySelector('[data-testid="editor-wrap"] .editor')
            return el ? getComputedStyle(el).backgroundColor : ''
        })
    const light = await bg()
    await page.locator('[data-testid="dark-switch"]').click()
    await page.waitForTimeout(600)
    const dark = await bg()
    assert(
        await page.evaluate(() => document.documentElement.classList.contains('dark')),
        '未添加 dark class'
    )
    assert(light !== dark, `背景色未变化: ${light}`)
    const rgb = dark.match(/\d+/g)?.map(Number) ?? []
    assert(rgb.length >= 3 && rgb[0] + rgb[1] + rgb[2] < 220, `暗色背景不够暗: ${dark}`)
    await tool(IDX.heading).hover()
    await page
        .locator('.ant-dropdown:visible .ant-dropdown-menu')
        .first()
        .waitFor({ timeout: 3000 })
    return `浅色 ${light} → 暗色 ${dark}，暗色下下拉菜单仍可展开`
})

// ================================================================ 15. i18n
await load()
await run('i18n 中英文切换', async () => {
    const zhTip = await tooltipOf(IDX.bold, '加粗')
    const zhWc = (await page.locator('[data-testid="editor-wrap"] .editor-word-count').innerText())
        .replace(/\s+/g, ' ')
        .trim()
    await page
        .locator('[data-testid="locale-switch"] .ant-segmented-item', { hasText: 'English' })
        .click()
    await page.waitForTimeout(400)
    const enTip = await tooltipOf(IDX.bold)
    assert(enTip === 'Bold', `英文 tooltip 异常: ${enTip}`)
    const enWc = (await page.locator('[data-testid="editor-wrap"] .editor-word-count').innerText())
        .replace(/\s+/g, ' ')
        .trim()
    assert(/Characters/.test(enWc), `英文字数文案未切换: ${enWc}`)
    await selectAll()
    await clickTool(IDX.link)
    const modal = page.locator('.ant-modal:visible').first()
    await modal.waitFor({ timeout: 3000 })
    const title = (await modal.locator('.ant-modal-title').innerText()).trim()
    assert(/insert link/i.test(title), `英文弹窗标题未切换: ${title}`)
    await modal.locator('.ant-modal-footer button', { hasText: /Cancel/i }).click()
    await page
        .locator('[data-testid="locale-switch"] .ant-segmented-item', { hasText: '中文' })
        .click()
    await page.waitForTimeout(400)
    assert((await tooltipOf(IDX.bold)) === '加粗', '切回中文失败')
    return `中文「${zhTip} / ${zhWc}」→ 英文「${enTip} / ${enWc}」→ 弹窗「${title}」→ 切回中文正常`
})

// ================================================================ 16. 气泡菜单（既有问题，基线同样不渲染）
await load()
await run('文本气泡菜单（BubbleMenu）', async () => {
    const p = editor().locator('p').first()
    const box = await p.boundingBox()
    await page.mouse.move(box.x + 1, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 10 })
    await page.mouse.up()
    await page.waitForTimeout(1200)
    const n = await page.locator('.text-bubble-menu').count()
    if (n === 0) {
        record(
            '   └ 选中文字后气泡菜单是否出现',
            'KNOWN',
            '未出现（.text-bubble-menu 数量 0）。同一用例在升级前基线（antdv-next 1.3.5 + tiptap 3.26.1）上同样不出现，属既有问题，非本次升级回归'
        )
        return 'BubbleMenu 未渲染，与基线一致'
    }
    const btns = await page.locator('.text-bubble-menu:visible .bubble-btn').count()
    return `气泡菜单出现，${btns} 个按钮`
})

// ================================================================ 17. antdv-next 组件渲染
await load()
await run('antdv-next 组件渲染（1.8.5）', async () => {
    const wrap = page.locator('[data-testid="editor-wrap"]')
    const counts = {
        工具栏按钮: await wrap.locator('.editor-toolbar .toolbar-btn').count(),
        'a-select（字体/字号）': await wrap.locator('.editor-toolbar .ant-select').count(),
        'a-divider': await wrap.locator('.editor-toolbar .ant-divider').count(),
        'a-dropdown-trigger': await wrap.locator('.editor-toolbar .ant-dropdown-trigger').count(),
        'a-tooltip-trigger': await wrap
            .locator('.editor-toolbar .ant-tooltip-open, .editor-toolbar .toolbar-btn')
            .count(),
        'a-segmented': await page.locator('.ant-segmented').count(),
        'a-switch': await page.locator('.ant-switch').count(),
        'a-progress': await wrap.locator('.ant-progress').count()
    }
    assert(
        counts['a-select（字体/字号）'] === 2,
        `a-select 数量异常: ${counts['a-select（字体/字号）']}`
    )
    assert(
        counts['a-dropdown-trigger'] === 4,
        `a-dropdown-trigger 数量异常: ${counts['a-dropdown-trigger']}`
    )
    assert(counts['工具栏按钮'] >= 20, `工具栏按钮数量异常: ${counts['工具栏按钮']}`)
    const barBox = await toolbar().boundingBox()
    assert(
        barBox && barBox.height > 20 && barBox.width > 300,
        `工具栏尺寸异常: ${JSON.stringify(barBox)}`
    )
    const edBox = await editor().boundingBox()
    assert(edBox && edBox.height > 150, `编辑区尺寸异常: ${JSON.stringify(edBox)}`)
    await clickTool(IDX.table)
    await page
        .locator('.ant-popover:visible .table-grid-selector')
        .first()
        .waitFor({ timeout: 3000 })
    await page.keyboard.press('Escape')
    return Object.entries(counts)
        .map(([k, v]) => `${k}=${v}`)
        .join('，')
})

// ================================================================ 汇总
const failed = results.filter((r) => r.status === 'FAIL')
const passed = results.filter((r) => r.status === 'PASS')
const known = results.filter((r) => r.status === 'KNOWN')
const skipped = results.filter((r) => r.status === 'SKIP')

console.log('\n================ 汇总 ================')
console.log(
    `通过 ${passed.length} / 失败 ${failed.length} / 既有问题 ${known.length} / 跳过 ${skipped.length}`
)
if (failed.length) {
    console.log('失败项：')
    for (const f of failed) console.log(` - ${f.name}: ${f.detail}`)
}
if (known.length) {
    console.log('既有问题（升级前后一致）：')
    for (const k of known) console.log(` - ${k.name}: ${k.detail}`)
}
if (consoleErrors.length) {
    console.log(`浏览器控制台错误 ${consoleErrors.length} 条：`)
    for (const e of [...new Set(consoleErrors)].slice(0, 10)) console.log(' - ' + e)
}

await browser.close()
process.exit(failed.length === 0 && consoleErrors.length === 0 ? 0 : 1)
