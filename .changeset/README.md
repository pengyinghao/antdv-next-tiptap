# Changesets

这个目录由 [changesets](https://github.com/changesets/changesets) 使用：

- 每个改动 PR 跑一次 `pnpm changeset`，选择 `patch` / `minor` / `major` 并写一句人话说明
- 发版时跑 `pnpm changeset:version`，它会把 `.changeset/*.md` 合并进 `CHANGELOG.md` 并更新 `package.json` 版本号
- 然后再打 tag 触发 `publish.yml`

`config.json` 里 `access: "public"`（npm 公开包）、`baseBranch: "main"`。
