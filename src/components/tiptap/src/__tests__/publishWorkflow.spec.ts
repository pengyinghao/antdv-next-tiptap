/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const read = (relative: string) => readFileSync(resolve(process.cwd(), relative), 'utf8')
const publish = read('.github/workflows/publish.yml')
const contributing = read('CONTRIBUTING.md')

describe('发布 workflow（C-07）', () => {
    it('[C-07] 发布前跑完整检查（type-check / lint / format:check / test:run / build:lib / check:dist）', () => {
        for (const command of [
            'pnpm type-check',
            'pnpm lint',
            'pnpm format:check',
            'pnpm test:run',
            'pnpm build:lib',
            'pnpm check:dist'
        ]) {
            expect({ command, found: publish.includes(command) }).toEqual({ command, found: true })
        }
    })

    it('[C-07] 保留 tag 与 package.json 版本一致校验', () => {
        expect(publish).toContain('Verify package version matches tag')
        expect(publish).toContain('TAG_VERSION="${GITHUB_REF_NAME#v}"')
        expect(publish).toContain('does not match tag')
    })

    it('[C-07] 不再有 Debug npm auth / npm whoami，也不手写 ~/.npmrc', () => {
        expect(publish).not.toContain('Debug npm auth')
        expect(publish).not.toContain('npm whoami')
        expect(publish).not.toContain('> ~/.npmrc')
    })

    it('[C-07] 用 setup-node 的 registry-url + NODE_AUTH_TOKEN，并开启 provenance', () => {
        expect(publish).toContain('registry-url: https://registry.npmjs.org/')
        expect(publish).toContain('NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}')
        expect(publish).toContain('--provenance')
        expect(publish).toContain('id-token: write')
    })

    it('[C-07] 文档写清「先 changeset version 再打 tag，tag 必须等于 package.json version」', () => {
        expect(contributing).toContain('pnpm changeset')
        expect(contributing).toContain('pnpm changeset:version')
        expect(contributing).toContain('tag 必须与 `package.json` 的 `version` 完全一致')
        expect(publish).toContain('pnpm changeset:version')
    })
})
