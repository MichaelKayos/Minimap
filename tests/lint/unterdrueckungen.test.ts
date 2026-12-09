// Die Liste der Unterdrückungen darf nur kürzer werden (codebase-quality/66), und
// Tests liegen unter tests/unit, nicht neben dem Quelltext (technik/92).
import { readdirSync, readFileSync } from 'node:fs'
import { sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Die Schlüssel von eslint-suppressions.json, Stand technik/110 (23 Dateien), dazu
 * main.ts, der Einstieg der Oberfläche (technik/143); die übrigen Dateien der Schichten
 * der Oberfläche gingen mit technik/137 und technik/157 in ihre Schicht.
 * Die Liste ist erzeugt (`eslint --suppress-rule`), und der Befehl nimmt jeden Verstoß
 * auf: Ohne diesen Deckel wüchse sie unbemerkt. Eine Datei, die ihren Eintrag verliert,
 * streicht man hier ebenfalls. Eine neue Datei kommt nicht hinzu: Der Verstoß wird
 * behoben, nicht aufgenommen.
 */
const allowedKeys = [
  'src/main/adapters/node-pty/win32/pty.ts',
  'src/main/attention-window.ts',
  'src/main/claude-check.ts',
  'src/main/diagnostics-prune.ts',
  'src/main/diagnostics.ts',
  'src/main/explorer/context-menu.ts',
  'src/main/explorer/entry-menu.ts',
  'src/main/explorer/watch.ts',
  'src/main/ipc/sender.ts',
  'src/main/language.ts',
  'src/main/logger.ts',
  'src/main/menu-template.ts',
  'src/main/menu.ts',
  'src/main/new-session.ts',
  'src/main/open-environment.ts',
  'src/main/session-menu.ts',
  'src/main/sessions/index.ts',
  'src/main/sessions/session-list.ts',
  'src/main/terminals.ts',
  'src/main/window-state-store.ts',
  'src/main/windows.ts',
  'src/main/workflow/templates.ts',
  'src/main/workflow/watch.ts',
  // Der Einstieg setzt vue und pinia auf (technik/143, technik/158).
  'src/renderer/src/main.ts'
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
      .flatMap((folder) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => `${folder}/${file.split(sep).join('/')}`))
      .filter((file) => /\.(test|testutil)\.[cm]?[jt]s$/.test(file))

    expect(stray).toEqual([])
  })
})
