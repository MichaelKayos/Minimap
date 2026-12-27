// Umfang der lokalen Prüfungen (infrastructure/38): wann `check:fast` die Typprüfung und `quality:change` fallow auslässt.
import { describe, expect, it } from 'vitest'
import { changedFiles, type Git, mainMergeBase, skipsFallow, touchesCode } from '../../../scripts/lib/change-scope.mjs'

/** Ein git, das je Aufruf (die Argumente ohne `-c …`) die Antwort aus `answers` gibt; ohne Eintrag Status 1. */
const gitWith =
  (answers: Record<string, string>): Git =>
  (args) => {
    const stdout = answers[args.filter((arg) => arg !== '-c' && !arg.startsWith('core.')).join(' ')]
    return stdout === undefined ? { status: 1, stdout: '' } : { status: 0, stdout }
  }

describe('touchesCode', () => {
  it('Skills, Doku, Tickets, Bilder und die Akte des Pull Requests sind kein Code', () => {
    expect(
      touchesCode([
        '.claude/skills/testing/SKILL.md',
        'docs/adr/0023-e2e.md',
        'docs/bild.png',
        '.scratch/infrastructure/issues/38-pruefungen-nach-umfang.md',
        '.minimap/pull-requests/pr-a-1234567.md',
        'AGENTS.md'
      ])
    ).toBe(false)
  })

  it.each([
    'src/main/index.ts',
    'package.json',
    '.fallowrc.jsonc',
    '.github/workflows/checks.yml',
    '.claude/settings.json',
    '.claude/skills/idea/idea.mjs',
    '.scratch/a/prototype/b/main.ts',
    '.minimap/workflows/autopilot.bpmn',
    '.minimap/templates/idea.md',
    'fixtures/markdown/README.md',
    'src/renderer/src/hilfe.md'
  ])('eine einzige andere Datei genügt für die volle Prüfung: %s', (file) => {
    expect(touchesCode(['docs/a.md', file])).toBe(true)
  })

  it('ohne geänderte Datei wird geprüft', () => {
    expect(touchesCode([])).toBe(true)
  })
})

describe('mainMergeBase', () => {
  it('nimmt die jüngere Merge-Basis von main und origin/main', () => {
    const both = { 'merge-base HEAD main': 'alt\n', 'merge-base HEAD origin/main': 'neu\n' }
    expect(mainMergeBase(gitWith({ ...both, 'merge-base --is-ancestor alt neu': '' }))).toBe('neu')
    expect(mainMergeBase(gitWith(both))).toBe('alt')
  })

  it('ist ohne main und origin/main null', () => {
    expect(mainMergeBase(gitWith({}))).toBeNull()
  })
})

describe('changedFiles', () => {
  const answers = {
    'merge-base HEAD main': 'basis\n',
    'diff --name-only --no-renames basis HEAD': 'docs/a.md\nsrc/alt.ts\n',
    'diff --name-only --no-renames HEAD': 'docs/a.md\nREADME.md\n',
    'ls-files --others --exclude-standard': 'neu.ts\n'
  }

  it('sammelt committete, nicht committete und unversionierte Dateien einmal', () => {
    expect(changedFiles(gitWith(answers))).toEqual(['README.md', 'docs/a.md', 'neu.ts', 'src/alt.ts'])
  })

  it('vergleicht mit einem genannten Ref', () => {
    const git = gitWith({
      ...answers,
      'merge-base HEAD feature/x': 'zweig\n',
      'diff --name-only --no-renames zweig HEAD': 'docs/b.md\n'
    })
    expect(changedFiles(git, 'feature/x')).toEqual(['README.md', 'docs/a.md', 'docs/b.md', 'neu.ts'])
  })

  it('ist null, wenn die Basis fehlt oder git eine Frage nicht beantwortet', () => {
    expect(changedFiles(gitWith({}))).toBeNull()
    expect(changedFiles(gitWith(answers), 'gibt-es-nicht')).toBeNull()
    const { 'ls-files --others --exclude-standard': _, ...withoutUntracked } = answers
    expect(changedFiles(gitWith(withoutUntracked))).toBeNull()
  })
})

describe('skipsFallow', () => {
  const only = (file: string) =>
    gitWith({
      'merge-base HEAD main': 'basis\n',
      'merge-base HEAD feature/x': 'basis\n',
      'diff --name-only --no-renames basis HEAD': `${file}\n`,
      'diff --name-only --no-renames HEAD': '',
      'ls-files --others --exclude-standard': ''
    })

  it('lässt fallow nur aus, wenn kein Code geändert ist', () => {
    expect(skipsFallow(only('docs/a.md'), [])).toBe(true)
    expect(skipsFallow(only('docs/a.md'), ['--base', 'feature/x'])).toBe(true)
    expect(skipsFallow(only('docs/a.md'), ['--base=feature/x'])).toBe(true)
    expect(skipsFallow(only('src/a.ts'), [])).toBe(false)
  })

  it('prüft im Zweifel: andere Argumente, unbekannter Ref', () => {
    expect(skipsFallow(only('docs/a.md'), ['--gate', 'all'])).toBe(false)
    expect(skipsFallow(only('docs/a.md'), ['--base', 'main', '--gate', 'all'])).toBe(false)
    expect(skipsFallow(only('docs/a.md'), ['--base', 'fehlt'])).toBe(false)
  })
})
