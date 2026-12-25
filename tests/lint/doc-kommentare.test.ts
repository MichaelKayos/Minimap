import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { exportsOf } from '../../scripts/lib/code-doku-suche.mjs'
import { fileHeader } from '../../scripts/lib/doc-comments.mjs'
import { eslintWithoutTypes } from './ohne-typen'
import { probe } from './proben'

// Die Doc-Kommentare sind die Quelle der Code-Dokumentation (ADR 0051, docs/howto/code-dokumentieren.md).

/** Module an einer Grenze ohne jeden Doc-Kommentar. Die Liste darf nur schrumpfen. */
const SILENT = [
  'src/main/diagnostics/index.ts',
  'src/main/outside-file-sync/index.ts',
  'src/main/ports/automation-store.ts',
  'src/main/ports/autopilot-profile.ts',
  'src/main/ports/board-config.ts',
  'src/main/ports/editor-profile.ts',
  'src/main/ports/git-autopilot.ts',
  'src/main/ports/import-store.ts',
  'src/main/ports/inbox-profile.ts',
  'src/main/ports/increment-plan.ts',
  'src/main/ports/native-extensions.ts',
  'src/main/ports/native-folders.ts',
  'src/main/ports/native-index.ts',
  'src/main/ports/native-inventory.ts',
  'src/main/ports/personal-git.ts',
  'src/main/ports/provider-instance.ts',
  'src/main/ports/provider-profile.ts',
  'src/main/ports/research-profile.ts',
  'src/main/ports/studio-profile.ts',
  'src/main/ports/workflow-cipher.ts',
  'src/main/providers/index.ts',
  'src/main/terminal/index.ts',
  'src/main/work-contexts/index.ts',
  'src/main/workflows/index.ts',
  'src/shared/contract/extensions.ts',
  'src/shared/contract/ideation.ts',
  'src/shared/contract/inbox-access.ts',
  'src/shared/contract/inbox-artifacts.ts',
  'src/shared/contract/inbox-exchange.ts',
  'src/shared/contract/inbox-jobs.ts',
  'src/shared/contract/inbox.ts',
  'src/shared/contract/interviews.ts',
  'src/shared/contract/outside-import.ts',
  'src/shared/contract/personas.ts',
  'src/shared/contract/project-map.ts',
  'src/shared/contract/providers.ts',
  'src/shared/contract/pull-requests.ts',
  'src/shared/contract/research-pool.ts',
  'src/shared/contract/workflow-assistant.ts',
  'src/shared/contract/workflow-review.ts',
  'src/shared/contract/workflows.ts'
]

const BOUNDARIES = ['src/main/ports/*.ts', 'src/shared/contract/*.ts', 'src/main/*/index.ts']

const isSilent = (file: string) => {
  const text = readFileSync(file, 'utf8')
  return !fileHeader(text) && !exportsOf(file, text).some(({ doc }) => doc)
}

const eslint = eslintWithoutTypes()

describe('Doc-Kommentare', { timeout: 30_000 }, () => {
  it('sagen an jeder Grenze, wofür das Modul da ist', () => {
    const files = BOUNDARIES.flatMap((pattern) => globSync(pattern)).map((file) => file.replaceAll('\\', '/'))
    expect(files.length).toBeGreaterThan(200)
    expect(files.filter(isSilent).sort()).toEqual(SILENT)
  })

  it.each([
    ['eine Klammer im Text', '/** Nimmt {a, b}. */', true],
    ['ein Codestück über zwei Zeilen', '/**\n * Ruft `git\n * log` auf.\n */', true],
    ['beides in Backticks auf einer Zeile', '/** Nimmt `{a, b}` und ruft `git log` auf. */', false]
  ])('ESLint prüft die Syntax: %s', async (_, comment, refused) => {
    const [result] = await eslint.lintText(`${comment}\nexport const a = 1\n`, {
      filePath: probe.shared
    })
    const found = result!.messages.filter(({ ruleId }) => ruleId === 'tsdoc/syntax')
    expect(found.length > 0).toBe(refused)
  })
})
