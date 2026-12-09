// Die Liste der Unterdrückungen darf nur kürzer werden (codebase-quality/66), und
// Tests liegen unter tests/unit, nicht neben dem Quelltext (technik/92).
import { readdirSync, readFileSync } from 'node:fs'
import { sep } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Die Schlüssel von eslint-suppressions.json, Stand technik/110 (23 Dateien), dazu die
 * 14 der Schichten der Oberfläche (technik/143, im Ticket so vorgesehen); popup-menu.ts
 * ging mit technik/137 als Composable nach composables/use-popup-menu.ts.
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
  // Schichten der Oberfläche (technik/143): heutige Verstöße gegen boundaries/dependencies.
  'src/renderer/src/announcer.ts',
  'src/renderer/src/canvas/context.ts',
  'src/renderer/src/canvas/document.ts',
  'src/renderer/src/canvas/text-edit.ts',
  'src/renderer/src/i18n.ts',
  'src/renderer/src/main.ts',
  'src/renderer/src/new-session-form.ts',
  'src/renderer/src/now.ts',
  'src/renderer/src/preview/edit-model.ts',
  'src/renderer/src/preview/editor-session.ts',
  'src/renderer/src/session-of.ts',
  'src/renderer/src/status-filter.ts',
  'src/renderer/src/terminal-font.ts'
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
