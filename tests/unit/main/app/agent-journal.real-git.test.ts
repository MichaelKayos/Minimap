/** Was Git vom Ordner eines Agenten sieht, mit echtem `git status` über echten Dateien (E154, E252). */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { openAgentJournal } from '@src/main/agents/journal'
import type { AgentDefinition } from '@src/shared/agents/model'
import { emptyWorld, type JournalEntry } from '@src/shared/agents/world'
import { absolutePath } from '@src/shared/brands'
import { realGitRepo } from '../git/real-git'

const entry: JournalEntry = {
  kind: 'tick',
  at: 1,
  input: { type: 'message', chat: 'c1', message: 'm1', text: 'Frage', environment: '/projects/demo', brain: false },
  effects: [],
  steps: []
}

async function project(origin: AgentDefinition['origin'], ignore?: string) {
  const { repo, git } = await realGitRepo()
  const file = join(repo, '.minimap/agents/assistant/.gitignore')
  if (ignore !== undefined) {
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, ignore)
  }
  const journal = await openAgentJournal(environmentFiles, absolutePath(repo), 'assistant', 'j1', origin)
  if ('reason' in journal) throw new Error(journal.reason)
  expect(await journal.append(entry, emptyWorld())).toBe('written')
  return {
    status: await git('status', '--porcelain', '--untracked-files=all'),
    ignore: await readFile(file, 'utf8')
  }
}

describe('Der Ordner eines Agenten in Git', () => {
  it('bleibt beim mitgelieferten Agenten ganz außerhalb, auch seine .gitignore', async () => {
    expect(await project('shipped')).toEqual({ status: '', ignore: '*\n' })
  })

  it('zieht beim mitgelieferten Agenten die .gitignore nach, die Minimap früher schrieb', async () => {
    expect(await project('shipped', 'journal/\nwork/\n')).toEqual({ status: '', ignore: '*\n' })
  })

  it('überschreibt eine vom Nutzer geänderte .gitignore nie', async () => {
    const own = 'journal/\nwork/\n!work/bericht.md\n'
    expect((await project('shipped', own)).ignore).toBe(own)
  })

  it('zeigt bei einem Agenten des Projekts nur die .gitignore, nicht Journal und Arbeitsdateien', async () => {
    expect(await project('project')).toEqual({
      status: '?? .minimap/agents/assistant/.gitignore\n',
      ignore: 'journal/\nwork/\n'
    })
  })
})
