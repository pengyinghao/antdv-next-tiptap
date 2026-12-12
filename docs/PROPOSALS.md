# 新能力提案

> 只写提案，不实现。表格里的工作量按「1 人、熟悉仓库」估算；包体积指 `dist/index.mjs` 的增量（gzip 前）。
> ⚠️ 任何涉及新依赖的方案都要先确认与 `p2-deps-upgrade` 分支的 tiptap / antdv-next 版本兼容。

| 能力 | 解决什么问题 | 要引入的依赖 | 包体积影响 | 工作量 | 风险 | 建议先做 |
| --- | --- | --- | --- | --- | --- | --- |
| 块拖动把手（BlockHandle） | 拖动整段/整块重排，Notion 式编辑体验 | `@tiptap/extension-drag-handle` + `@tiptap/extension-drag-handle-vue-3`（或自研 ProseMirror 插件 + tippy） | +8~15 kB（含 tippy 复用） | 中（3~5 天） | 与现有 `BubbleMenu` / 表格 NodeView 的 DOM 交互冲突；移动端长按手势要单独处理 | 是（最常被要） |
| 目录 / 大纲 | 长文导航、标题跳转 | 无（遍历 `doc` 的 heading 节点 + 锚点滚动） | 可忽略（约 +3 kB） | 小（1~2 天） | 标题锚点与宿主路由冲突；滚动定位在编辑器容器内需要额外处理 | 是 |
| 协同编辑 / Yjs 历史版本 | 多人实时协作、版本回滚 | `yjs`、`y-prosemirror`、`@tiptap/extension-collaboration`、`@tiptap/extension-collaboration-caret`、协同后端（Hocuspocus / 自建 WS） | +40~70 kB（yjs 占大头），且必须按需子路径导出 | 大（2~3 周，含后端） | 与 `CharacterCount` 数字上限、撤销重做、`disabledPlugins` 重建编辑器逻辑冲突；需要服务端配合 | 否，先定后端方案 |
| AI 补全 / 续写 | 选中文字改写、续写、翻译 | 宿主自己的 LLM SDK（库内不引），只提供 `bubbleMenu` 扩展点与 loading 态 | 可忽略 | 中（3~5 天，不含模型） | API key 必须在宿主侧；流式 content 插入会触发频繁 `update`（需要节流） | 否，等有明确业务 |
| mention / @ 提醒 | 评论、指派的人名插入 | `@tiptap/extension-mention` + `@tiptap/suggestion`（tippy 已在用） | +10~18 kB | 中（3 天） | 候选数据源要宿主提供；序列化格式需固定（`data-id`/`data-label`） | 否（P2 之后按需） |
| 上下标 | 化学式、脚注 | `@tiptap/extension-superscript`、`@tiptap/extension-subscript` | +4 kB | 小（0.5 天） | 与 `textStyle` 的 mark 冲突少；需要工具栏图标 | 是（成本极低） |
| 缩进 / 减少缩进 | 大纲式排版、列表外缩进 | 无（`sinkListItem` / `liftListItem` 已有；段落缩进可用自定义 attribute + CSS） | +3~5 kB | 中（2 天） | 与列表插件、tab 键抢占（需要 `Tab` 只在列表内生效） | 是 |
| RTL | 阿拉伯语 / 希伯来语场景 | 无（依赖 tiptap v3 `textDirection` 选项 + `dir` 属性） | 可忽略 | 小（1 天） | 工具栏图标镜像、`direction` 与 antdv `ConfigProvider.direction` 需对齐 | 否，除非有明确语种需求 |
| Markdown 快捷输入 | 输入 `# ` / `- ` / `>` 自动转格式 | 已有 input rules（tiptap 内置），只需文档与开关 | 可忽略 | 小（0.5 天） | 与宿主已有 Markdown 粘贴行为重复 | 是（几乎零成本） |
| 粘贴多图 | 一次粘贴多张图片 | 无（把当前单图逻辑扩展成循环占位节点 + 队列上传） | +2~3 kB | 中（1~2 天） | 并发上传过多会打满连接；需要失败重试 UI | 是 |

## 建议排期

1. **第 4 批之后**：块拖动把手 + 目录大纲（体验提升最明显，依赖可控）
2. **随 P2 一起**：上下标、Markdown 快捷输入、粘贴多图（改动小、风险低）
3. **需要 owner 拍板**：协同/Yjs（要定后端与版本策略）、AI（要定模型与密钥方案）、mention、RTL

## 已决定暂不实现

- **Code View（源码/HTML 视图）**：demo 文案曾宣称支持，但实现里没有，本轮已删掉文案。
  如果以后要做，建议按「Tiptap 只读 JSON → 代码编辑器（CodeMirror/Monaco）双向同步」实现，
  需要额外依赖（monaco 体积大，codemirror 相对可控），且要处理非法 HTML 的容错，工作量约 3~5 天。

## 不做的事

- 不在库内引入 LLM SDK / 协同后端客户端配置
- 不为上述能力改动现有 `peerDependencies` 版本区间；新增依赖必须先过一版兼容性验证
