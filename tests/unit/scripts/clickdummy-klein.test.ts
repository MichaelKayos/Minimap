// Klein und tragbar (Clickdummy-Werkbank): gepacktes Skript, nur woff2, wenige gefärbte Sprachen, Budget. Reine Teile,
// ohne Vite; Projekt `node` wie die übrigen Teile von scripts/clickdummy/ außerhalb der Werkbank.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { describe, expect, it } from 'vitest'
import { budgetVerdict, BUDGET } from '@clickdummy/budget'
import { shikiLanguagesModule } from '@clickdummy/scoped-deps'
import { packScripts, woff2Only } from '@clickdummy/single-file'
import { partOf } from '@clickdummy/size-report'

describe('packScripts', () => {
  it('packt jedes Modulskript; entpackt ist es wieder dasselbe', () => {
    const code = 'document.title="los";'.repeat(200)
    const page = packScripts(`<body><script type="module">${code}</script></body>`)
    const packed = /atob\("([^"]+)"\)/.exec(page)?.[1] ?? ''
    expect(gunzipSync(Buffer.from(packed, 'base64')).toString('utf8')).toBe(code)
    expect(page).toContain('DecompressionStream("gzip")')
    expect(page.length).toBeLessThan(code.length)
  })
})

describe('woff2Only', () => {
  it('streicht woff und ttf neben woff2 und lässt woff2 stehen', () => {
    const css =
      '@font-face{font-family:K;src:url(data:font/woff2;base64,AA) format("woff2"),url(data:font/woff;base64,BB) format("woff"),url(data:font/ttf;base64,CC) format("truetype")}'
    expect(woff2Only(css)).toBe('@font-face{font-family:K;src:url(data:font/woff2;base64,AA) format("woff2")}')
  })
})

describe('shikiLanguagesModule', () => {
  // Unter node_modules, damit `@shikijs/langs/json` wie im Build aufgelöst wird.
  const load = async () => {
    const folder = join(process.cwd(), 'node_modules', '.cache', 'clickdummy-langs')
    mkdirSync(folder, { recursive: true })
    const file = join(folder, `langs-${process.pid}.mjs`)
    writeFileSync(file, shikiLanguagesModule(['json']))
    return import(pathToFileURL(file).href)
  }

  it('kennt alle Sprachen wie Shiki, färbt aber nur die gewählten; die übrigen stehen ohne Farben da', async () => {
    const { bundledLanguages, bundledLanguagesInfo } = await load()
    expect(bundledLanguagesInfo.some((info: { id: string }) => info.id === 'cpp')).toBe(true)
    const core = await createHighlighterCore({
      themes: [import('shiki/themes/dark-plus.mjs')],
      engine: createJavaScriptRegexEngine({ forgiving: true })
    })
    await core.loadLanguage(bundledLanguages.json, bundledLanguages.c)
    const colored = core.codeToHtml('{"a": 1}', { lang: 'json', theme: 'dark-plus' })
    const plain = core.codeToHtml('int main() {}', { lang: 'c', theme: 'dark-plus' })
    expect(colored.match(/style="color/g)?.length ?? 0).toBeGreaterThan(1)
    expect(plain).toContain('int main() {}')
  })

  it('meldet eine Sprache, die Shiki nicht kennt', () => {
    expect(() => shikiLanguagesModule(['klingonisch'])).toThrow(/klingonisch/)
  })
})

describe('budgetVerdict', () => {
  const parts = [{ key: 'npm:schwer', bytes: 900, chain: ['own:', 'src:components/x', 'npm:schwer'] }]

  it('nennt Größe, Bauzeit und die größten Teile und hält unter dem Budget', () => {
    const verdict = budgetVerdict({ bytes: 1024 * 1024, seconds: 9, app: false, parts })
    expect(verdict.ok).toBe(true)
    expect(verdict.message).toMatch(/1\.0 MB von höchstens 4\.0 MB, gebaut in 9 s/)
    expect(verdict.message).toContain('npm:schwer')
  })

  it('über dem Budget scheitert er mit der Kette; --app hat ein größeres Budget', () => {
    const bytes = BUDGET.scoped + 1
    const scoped = budgetVerdict({ bytes, seconds: 1, app: false, parts })
    expect(scoped.ok).toBe(false)
    expect(scoped.message).toContain('own: → src:components/x → npm:schwer')
    expect(scoped.message).not.toContain('App.vue')
    expect(budgetVerdict({ bytes, seconds: 1, app: true, parts }).ok).toBe(true)
  })

  it('nennt App.vue, wenn der Clickdummy die ganze App einhängt', () => {
    const app = [
      { key: 'src:components/sessions', bytes: 9, chain: ['own:', 'src:App.vue', 'src:components/sessions'] }
    ]
    expect(budgetVerdict({ bytes: BUDGET.scoped + 1, seconds: 1, app: false, parts: app }).message).toContain(
      'App.vue): als root'
    )
  })
})

describe('partOf', () => {
  it('fasst Module nach Paket oder Ordner unter src/ zusammen', () => {
    expect(partOf('/r/node_modules/@shikijs/langs/dist/c.mjs')).toBe('npm:@shikijs/langs')
    expect(partOf('/r/src/renderer/src/components/settings/A.vue')).toBe('src:components/settings')
    expect(partOf('/r/src/shared/i18n/de/a.ts')).toBe('src:shared/i18n')
    expect(partOf('/r/.scratch/x/prototype/y/main.ts')).toBe('own:')
  })
})
