import { createGitHubClient } from '@src/main/adapters/github-cli'
import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, rm, writeFile, realpath } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { absolutePath } from '@src/shared/brands'
import { createRemovalProtection, recordsAtRisk } from '@src/main/app/pr-removal'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { createWorkContexts } from '@src/main/work-contexts'
import { memoryWorkContextStore } from '@tests/fakes/work-context-store'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeGit } from '@tests/fakes/git'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'

describe('Aufräumschutz im Bestand ohne PR-Funktion', () => {
  it('erlaubt die geprüfte Arbeitskopie ohne PR-Ordner, behält aber einen nur dort abgelegten Entwurf', async () => {
    const scratch = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pr-guard-')))
    const root = absolutePath(join(scratch, 'main'))
    const candidate = absolutePath(join(scratch, 'linked'))
    const workContexts = createWorkContexts(memoryWorkContextStore(), nodeGitFiles)
    try {
      await mkdir(join(root, '.minimap'), { recursive: true })
      await mkdir(candidate)
      const git = fakeGit()
      git.nativeFolders.list = async () => ({
        value: [root, candidate].map((path) => ({ key: path, path, busy: false }))
      })
      git.workflow.listWorktrees = async () => ({
        value: `worktree ${root}\nHEAD ${'a'.repeat(40)}\nbranch refs/heads/main\n\nworktree ${candidate}\nHEAD ${'b'.repeat(40)}\nbranch refs/heads/topic\n\n`
      })
      const protect = createRemovalProtection(
        {
          workContexts,
          prProfile: jsonPullRequests(memoryAppData().appData),
          workflows: jsonWorkflows(memoryAppData().appData),
          files: environmentFiles,
          ports: {
            pullRequestGit: createPullRequestGit(
              { runGit: async () => ({ reason: 'failed' }) },
              createGitHubClient(async () => undefined)
            )
          }
        },
        () => git
      )
      expect(await workContexts.assignments(root)).toEqual({ value: [] })
      expect(await recordsAtRisk(environmentFiles, root, candidate)).toBe(false)
      expect(await protect(root, 'topic', candidate)).toBe(false)
      const folder = join(candidate, '.minimap', 'pull-requests')
      await mkdir(folder, { recursive: true })
      await writeFile(
        join(folder, 'draft.md'),
        '---\nschema_version: 2\nid: draft\ntitle: Titel\nstage: design\nbranch: feature\nbase: main\n---\n'
      )
      expect(await protect(root, 'topic', candidate)).toBe(true)
    } finally {
      workContexts.dispose()
      await rm(scratch, { recursive: true, force: true })
    }
  })
})
