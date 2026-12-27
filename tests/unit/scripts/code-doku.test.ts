import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Application, normalizePath } from 'typedoc'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { codeDoku } from '../../../scripts/code-doku/plugin.mjs'

// Erzeugt die Seiten eines kleinen Repositorys mit dem echten TypeDoc: Plugin, Links und Theme hängen an seiner API.
const SOURCES: Record<string, string> = {
  'tsconfig.json': '{ "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" } }',
  'docs/start.md':
    '# Start\n\nZu den [Gründen](adr/0007-grund.md#a--b), zum [Bereich](../src/main/git) und [weg](fehlt.md).\n',
  'docs/adr/0007-grund.md': '# Der Grund\n\n21. Dezember 2026 · Angenommen.\n\n## A → B\n\nWegen `readStatus`.\n',
  'src/main/git/index.ts': "/** Alles über Git. Und mehr. */\nexport { readStatus } from './status'\n",
  'src/main/git/status.ts': `/**
 * Der Stand eines Ordners, siehe ADR 0007.
 */
import type { Texts } from '../../shared/i18n'

/** Liest den Stand, wie \`countFiles\` zählt. */
export const readStatus = (texts: Texts): string => texts.title + countFiles()

/** Zählt. */
export function countFiles(): number {
  return 1
}
`,
  'src/shared/i18n/index.ts': "import { de } from './de/texts'\nexport type Texts = typeof de\n",
  'src/shared/i18n/de/texts.ts': "export const de = { title: 'Titel' }\n",
  'src/renderer/src/components/git/GitBar.vue': `<script setup lang="ts">
/** Die Leiste mit dem Stand. */
import { x } from './x'
defineProps<{ onPick: () => void; names: Array<string> }>()
</script>
<template><p /></template>
`
}

const root = normalizePath(mkdtempSync(join(tmpdir(), 'code-doku-')))
const broken: string[] = []
const page = (path: string) => readFileSync(join(root, 'out', path), 'utf8')
const textOf = (path: string) =>
  page(path)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')

beforeAll(async () => {
  for (const [file, text] of Object.entries(SOURCES)) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), text)
  }
  const modules = Object.keys(SOURCES).filter((file) => file.endsWith('.ts') && !file.includes('/de/'))
  const app = await Application.bootstrapWithPlugins({
    tsconfig: join(root, 'tsconfig.json'),
    basePath: join(root, 'src'),
    displayBasePath: root,
    entryPoints: modules.map((file) => `${root}/${file}`),
    projectDocuments: [`${root}/docs/start.md`, `${root}/docs/adr/*.md`],
    plugin: [
      codeDoku({
        root,
        components: ['src/renderer/src/components/git/GitBar.vue'],
        blob: 'https://example.test/blob',
        broken
      })
    ],
    disableGit: true,
    sourceLinkTemplate: 'https://example.test/blob/{path}#L{line}',
    readme: 'none',
    theme: 'minimap',
    router: 'minimap',
    logLevel: 'None'
  })
  const project = await app.convert()
  await app.generateDocs(project!, join(root, 'out'))
}, 60_000)

afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('Code-Dokumentation', () => {
  it('zeigt den Kopfkommentar als Text des Moduls', () => {
    expect(textOf('main/git/status.html')).toContain('Der Stand eines Ordners')
  })

  it('verlinkt Symbole und Entscheidungen von selbst', () => {
    const html = page('main/git/status.html')
    expect(html).toMatch(/href="[^"]*docs\/adr\/0007-grund\.html"[^>]*>ADR 0007/)
    expect(html).toMatch(/href="[^"]*#countfiles"[^>]*><code>countFiles/)
    expect(page('docs/adr/0007-grund.html')).toMatch(/main\/git\/status\.html#readstatus/)
  })

  it('zeigt eine Komponente mit Kopfkommentar und Props', () => {
    const text = textOf('renderer/src/components/git/GitBar.vue.html')
    expect(text).toContain('Die Leiste mit dem Stand.')
    expect(text).toContain('Props')
    expect(text).toMatch(/Array ?&lt; ?string ?&gt;/)
  })

  it('gibt jedem Bereich eine Übersicht mit einem Satz je Modul', () => {
    const text = textOf('bereiche/main/git.html')
    expect(text).toContain('Alles über Git. Und mehr.')
    expect(text).toContain('status.ts Der Stand eines Ordners, siehe ADR 0007 .')
  })

  it('schreibt die Texte der Oberfläche nicht aus', () => {
    expect(textOf('main/git/status.html')).not.toContain('title')
  })

  it('führt vom Dokument zum Bereich und zum Anker wie auf GitHub', () => {
    const html = page('docs/start.html')
    expect(html).toContain('bereiche/main/git.html')
    expect(html).toContain('0007-grund.html#a--b')
    expect(page('docs/adr/0007-grund.html')).toContain('id="a--b"')
  })

  it('liest ein Datum am Zeilenanfang nicht als Liste', () => {
    expect(page('docs/adr/0007-grund.html')).toContain('<p>21. Dezember 2026')
  })

  it('meldet einen Link ins Leere', () => {
    expect(broken).toEqual(['docs/start.md: fehlt.md'])
  })

  it('zeigt auf der Startseite die Schichten mit ihren Bereichen', () => {
    const text = textOf('index.html')
    expect(text).toContain('Hauptprozess')
    expect(text).toMatch(/git 2/)
    expect(text).not.toContain('Erweiterungs-Host')
  })
})
