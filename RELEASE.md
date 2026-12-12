# Release 1.1.0

- 包名：`antdv-next-tiptap`
- 版本：**1.1.0**（minor，基于 changesets）
- 分支：`pengyinghao/fix-p0`（已合并 `pengyinghao/deps-upgrade`）
- 日期：2026-12-12

## 变更摘要

这一版把「功能体检」里的 P0/P1/P2 缺陷与工程项全部修完，并合并了依赖升级分支。

**四个必读的破坏性 / 行为变更：**

1. **antdv-next peer `^1.3.3` → `^1.8.5`**：下游必须跟着升级 antdv-next（tiptap 全家桶同步到 `^3.35.2`）。
2. **类名收进 `.antdv-tiptap` 命名空间**：根节点/主要区域改为 `.antdv-tiptap`、`.antdv-tiptap-toolbar`、
   `-content`、`-word-count`；`.editor` / `.editor-*` 保留为兼容别名，自定义样式建议迁移。
3. **`wordCount` 传数字是硬上限**：超限输入被拒绝、粘贴被截断，初始内容超限会原样载入并标红提示。
4. **`change` 事件新增第二参 `editor`**：`(value: string, editor: Editor)`，旧用法不受影响。

另：`@tiptap/*` 改为随包安装的 `dependencies`（peer 仅 `vue` / `antdv-next`），安装只需
`pnpm add antdv-next-tiptap antdv-next vue`；新增 `tooltipDelay`；代码块默认只注册常用高亮语言并支持
`registerLanguage`，新增 `antdv-next-tiptap/locales` 子路径导出；`dist/index.mjs` 体积从 318.71 kB
降到 181.08 kB（gzip 90.55 → 48.00 kB）。

其余：`defineExpose` 命令式 API、5 个新事件、`plugins`/`extensions`/`toolbar`/`placeholder`/`autofocus`/
`minHeight`/`maxHeight`/`bubbleMenu`/`theme`/`appWrapper`/`maxImageSize`/`maxVideoSize` props、`height:'auto'`、
内置查找替换（`Ctrl/Cmd+F`）、字数 `words()` + 超限反馈、`--tiptap-*` 主题变量与 ConfigProvider 跟随、
工具栏/弹窗无障碍与键盘操作、`editor.commands.print()`、`useUpload` 收敛、`dist-demo`/`dist` 分目录、
dts 拍平、体积守门（`pnpm check:dist`）、changesets。
完整列表见 [CHANGELOG.md](./CHANGELOG.md) 的 `1.1.0` 段。

## 回归结果（合并 deps-upgrade 之后实测）

| 命令 | 结果 |
| --- | --- |
| `pnpm install` | Done（305ms，lockfile 一致） |
| `pnpm type-check` | 通过（无输出） |
| `pnpm lint` | 通过（oxlint . 无告警） |
| `pnpm format:check` | 通过（122 files） |
| `pnpm test:run` | **40 个文件 / 147 个用例全部通过**（20.57s） |
| `pnpm build:lib` | 通过：`dist/index.mjs` 181.08 kB（gzip 48.00 kB）、`dist/index.css` 25.53 kB、`dist/locales.mjs` 0.10 kB（+ 共享 chunk 6.60 kB） |
| `pnpm check:dist` | 通过：mjs 181.09 kB（gzip 47.65 kB）/上限 220 kB(65 kB)，css 25.53 kB（gzip 3.72 kB）/上限 32 kB(6 kB)，locales 0.10 kB /上限 10 kB(3 kB) |
| `pnpm build`（demo） | 通过，输出到 `dist-demo/` |
| 浏览器冒烟 `smoke/run.mjs` | **28 项通过 / 0 失败 / 0 既有问题(KNOWN) / 1 跳过**（附件上传：组件库没有该能力），覆盖 antdv-next 1.8.5 渲染、暗色、i18n、图片/视频上传、表格、只读等 |

冒烟环境：本机 Google Chrome + `playwright-core`（装在 `/tmp/smoke-deps`，不进仓库依赖），
`SMOKE_BASE=http://localhost:5174/antdv-next-tiptap/smoke.html`。

## 打 tag 与发布

```bash
# 1) 确认版本与 CHANGELOG 已提交（本文件所在 commit）
git status --short          # 应为空
grep '"version"' package.json   # 应为 1.1.0

# 2) 打 tag（tag 必须与 package.json version 完全一致）
git tag v1.1.0
git push origin pengyinghao/fix-p0
git push origin v1.1.0

# 3) 剩下的交给 publish.yml：它会校验版本、跑完整检查并发布
#    也可以本地手动发布（需要 npm token）：
pnpm build:lib && pnpm check:dist && pnpm publish --access public --no-git-checks --provenance
```

> 本批次**不会** push / 打 tag / publish，等 owner 提供凭据后执行。

## 前置条件

- 仓库 secrets：`NPM_TOKEN`（`publish.yml` 通过 `NODE_AUTH_TOKEN` 使用）
- npm 账号对 `antdv-next-tiptap` 有发布权限；`1.1.0` 未被占用
- Node 24（`.nvmrc` / CI 一致），pnpm 10.12.1
- GitHub Actions 需要 `id-token: write`（workflow 已声明）以生成 provenance
- tag 必须等于 `package.json` 的 `version`，否则 `publish.yml` 的校验步骤会直接失败
