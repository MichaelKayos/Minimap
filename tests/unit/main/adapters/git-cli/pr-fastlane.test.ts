/** Fastlane (workflows/87) schreibt nur in das Repository der Umgebung. */
import { describe, expect, it, vi } from 'vitest'
import { createPullRequestGit } from '@src/main/adapters/git-cli/pr-git'
import { createGitHubClient } from '@src/main/adapters/github-cli'
import type { PrPlatform } from '@src/shared/pr-platform'

const change = { on: true, looks: {} }

function setup(repository: string | undefined) {
  const github: PrPlatform | null = repository
    ? {
        kind: 'github',
        repository,
        number: 12,
        url: 'https://github.com/x/y/pull/12',
        head: 'a',
        labels: [],
        draft: true,
        author: 'Ada'
      }
    : null
  const fastlane = vi.fn(async () => ({ value: true as const }))
  const runGit = async () => ({ exitCode: 0, stdout: 'git@github.com:org/demo.git\n', stderr: '' })
  const git = createPullRequestGit({ runGit }, { ...createGitHubClient(vi.fn()), fastlane })
  return { fastlane, set: () => git.fastlane('env', { github }, change) }
}

describe('Fastlane am Repository der Umgebung', () => {
  it('gibt Repository und Nummer weiter, unabhängig von Groß- und Kleinschreibung', async () => {
    const { set, fastlane } = setup('Org/Demo')
    expect(await set()).toEqual({ value: true })
    expect(fastlane).toHaveBeenCalledWith('org/demo', 12, change)
  })

  it.each([
    ['ein anderes Repository', 'fremd/demo'],
    ['keine Verbindung zu GitHub', undefined]
  ])('schreibt nichts: %s', async (_name, repository) => {
    const { set, fastlane } = setup(repository)
    expect(await set()).toEqual({ reason: 'unsupported' })
    expect(fastlane).not.toHaveBeenCalled()
  })
})
