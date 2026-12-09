// Die Liste der Unterdrückungen darf nur kürzer werden (codebase-quality/66), und
// Tests liegen unter tests/unit, nicht neben dem Quelltext (technik/92).
import { readdirSync, readFileSync } from 'node:fs'
import { sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Die Schlüssel von eslint-suppressions.json, Stand technik/110 (23 Dateien); die Dateien der
 * Schichten der Oberfläche gingen mit technik/137 und technik/157 in ihre Schicht, der Einstieg
 * main.ts mit technik/158 in eine eigene.
 * Die Liste ist erzeugt (`eslint --suppress-rule`), und der Befehl nimmt jeden Verstoß
 * auf: Ohne diesen Deckel wüchse sie unbemerkt. Eine Datei, die ihren Eintrag verliert,
 * streicht man hier ebenfalls. Eine neue Datei kommt nicht hinzu: Der Verstoß wird
 * behoben, nicht aufgenommen.
 */
const allowedKeys = [
  'src/main/adapters/node-pty/win32/pty.ts',
  'src/main/windows/attention-window.ts',
  'src/main/claude-check/claude-check.ts',
  'src/main/diagnostics/diagnostics-prune.ts',
  'src/main/diagnostics/diagnostics.ts',
  'src/main/explorer/context-menu.ts',
  'src/main/explorer/entry-menu.ts',
  'src/main/explorer/watch.ts',
  'src/main/ipc/sender.ts',
  'src/main/i18n/language.ts',
  'src/main/diagnostics/logger.ts',
  'src/main/menu/menu-template.ts',
  'src/main/menu/menu.ts',
  'src/main/sessions/new-session.ts',
  'src/main/environment/open-environment.ts',
  'src/main/menu/session-menu.ts',
  'src/main/sessions/index.ts',
  'src/main/sessions/session-list.ts',
  'src/main/terminal/terminals.ts',
  'src/main/windows/window-state-store.ts',
  'src/main/windows/windows.ts',
  'src/main/workflow/templates.ts',
  'src/main/workflow/watch.ts'
]

describe('Liste der Unterdrückungen', () => {
  it('hat höchstens die Schlüssel von heute', () => {
    const keys = Object.keys(JSON.parse(readFileSync('eslint-suppressions.json', 'utf8')) as Record<string, unknown>)

    expect(keys.filter((key) => !allowedKeys.includes(key))).toEqual([])
  })
})

describe('Testdateien', () => {
  it('liegen nicht unter src/ oder scripts/, wo kein Lauf sie findet', () => {
    const stray = ['src', 'scripts']
      .flatMap((folder) =>
        readdirSync(folder, { recursive: true, encoding: 'utf8' }).map(
          (file) => `${folder}/${file.split(sep).join('/')}`
        )
      )
      .filter((file) => /\.(test|testutil)\.[cm]?[jt]s$/.test(file))

    expect(stray).toEqual([])
  })
})
