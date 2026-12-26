import { readFile, readdir } from 'node:fs/promises'
import { expect, it } from 'vitest'
import { APP_FILES } from '@src/main/ports/app-data'

const fixed = new Set<string>(Object.values(APP_FILES))
const patterns =
  /\b(?:AppData|AppFile|appData|HistoryIndex|HistoryFile|APP_FILES(?:\.\w+)?|(?:localStorage|sessionStorage|indexedDB)(?!\|))\b|inbox-(?:access|roles|setup|history)-\$|markdown-history\/|(?<=["'`])[\w-]+\.json(?=["'`])|ports\/app-data|adapters\/app-data(?:['"]|\/profile|\/inbox-profile)/g

function accesses(source: string) {
  const found: Record<string, number> = {}
  const code = source.replace(/^\s*(?:\/\/|\/\*|\*).*$/gm, '')
  for (const [name] of code.matchAll(patterns)) {
    if (name.endsWith('.json') && !fixed.has(name)) continue
    found[name] = (found[name] ?? 0) + 1
  }
  return found
}

/** Je Datei der eine erlaubte Zugriff: fremde Konfiguration und gemeinsame Projektdatei. */
const allowed: Record<string, string> = {
  'shared/extension-tools/api-surface.ts': 'localStorage',
  // Die Handyseite läuft im Browser des Handys und hat keine App-Daten; ihr Zugang liegt dort (remote-control/03).
  'renderer/src/phone/token-store.ts': 'localStorage',
  // … ihre Vorgaben für neue Chats (remote-control/45)
  'renderer/src/phone/defaults-store.ts': 'localStorage',
  // … und je Tab die Stelle, an der sie stand (remote-control/18).
  'renderer/src/phone/place-store.ts': 'sessionStorage',
  'shared/sessions/native-inventory.ts': 'settings.json',
  'main/mcp-endpoint/project/gemini-settings.ts': 'settings.json',
  'shared/workflow/model.ts': 'workflow.json'
}

function excludeInfrastructure(file: string, hits: Record<string, number>) {
  const name = allowed[file]
  if (name) delete hits[name]
  // Die beiden Einstiegspunkte.
  if (file === 'main/app/host-parts.ts' || file === 'main/app/inbox-stdio.ts') {
    for (const name of Object.keys(hits)) if (name.startsWith('adapters/app-data')) delete hits[name]
  }
}

it('erkennt auch Importaliase, dynamische Namen und Speicher im Renderer', () => {
  expect(accesses("import { APP_FILES as f } from '../ports/app-data'")).toHaveProperty('APP_FILES')
  expect(accesses('window.localStorage.getItem(key)')).toEqual({ localStorage: 1 })
  expect(accesses('inbox-roles-${id}.json')).toEqual({ 'inbox-roles-$': 1 })
})

it('hält die Fachmodule und die Oberfläche frei von direkten Profilzugriffen', async () => {
  const actual: Record<string, Record<string, number>> = {}
  const paths = await readdir('src', { recursive: true, encoding: 'utf8' })
  async function inspect() {
    for (let path = paths.pop(); path; path = paths.pop()) {
      const file = path.replaceAll('\\', '/')
      if (
        !/\.(?:ts|vue)$/.test(file) ||
        file.startsWith('main/adapters/') ||
        file.startsWith('shared/i18n/') ||
        file === 'main/ports/app-data.ts'
      )
        continue
      const hits = accesses(await readFile('src/' + file, 'utf8'))
      excludeInfrastructure(file, hits)
      if (Object.keys(hits).length) actual[file] = hits
    }
  }
  await Promise.all(Array.from({ length: 8 }, inspect))
  expect(actual).toEqual({})
}, 60000)
