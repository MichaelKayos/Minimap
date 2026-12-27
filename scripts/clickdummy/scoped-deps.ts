/**
 * Was ein Clickdummy nicht mitschleppt (Clickdummy-Werkbank): In der App lädt Shiki jede seiner über 200 Sprachen erst
 * bei Bedarf. Die eine Datei von `clickdummy:build` legt jeden dynamischen Import in die Seite, so landeten alle
 * Sprachen darin, im Arbeits-Thread der Vorschau ein zweites Mal (rund 16 MB). Der Clickdummy färbt darum nur die
 * Sprachen aus `colored`; alle anderen kennt er weiter (Namen, Kurznamen, Endungen wie in der App), lädt für sie aber
 * eine leere Grammatik: Ihr Code steht ohne Farben da.
 */
import { bundledLanguagesInfo } from 'shiki/langs'
import type { Plugin } from 'vite'

/** Die Sprachen, die Clickdummies färben: was Beispieldaten und Tickets meist zeigen. */
const COLORED = [
  'typescript',
  'tsx',
  'javascript',
  'json',
  'jsonc',
  'markdown',
  'shellscript',
  'powershell',
  'vue',
  'css',
  'html',
  'yaml',
  'python',
  'diff'
]

const virtual = '\0minimap-clickdummy-shiki-langs'

/** Der Inhalt des Moduls, das `shiki/langs` ersetzt: dieselbe Form, echte Grammatiken nur für `colored`. */
export function shikiLanguagesModule(colored: readonly string[] = COLORED): string {
  const missing = colored.filter((id) => !bundledLanguagesInfo.some((info) => info.id === id))
  if (missing.length) throw new Error(`Shiki kennt diese Sprachen nicht: ${missing.join(', ')}`)
  const entries = bundledLanguagesInfo
    .map(({ id, name, aliases }) => {
      const info = JSON.stringify({ id, name, ...(aliases ? { aliases } : {}) })
      const load = colored.includes(id)
        ? `import(${JSON.stringify(`@shikijs/langs/${id}`)})`
        : `plain(${JSON.stringify(id)})`
      return `{ ...${info}, import: () => ${load} }`
    })
    .join(',\n')
  return `const plain = (id) => Promise.resolve({ default: [{ name: id, scopeName: 'source.' + id, patterns: [], repository: {} }] })
export const bundledLanguagesInfo = [${entries}]
export const bundledLanguagesBase = Object.fromEntries(bundledLanguagesInfo.map((i) => [i.id, i.import]))
export const bundledLanguagesAlias = Object.fromEntries(bundledLanguagesInfo.flatMap((i) => (i.aliases ?? []).map((a) => [a, i.import])))
export const bundledLanguages = { ...bundledLanguagesBase, ...bundledLanguagesAlias }
`
}

/** Ersetzt `shiki/langs` durch `shikiLanguagesModule()`, für Seite und Arbeits-Threads. */
export function scopedShikiLanguages(): Plugin {
  const code = shikiLanguagesModule()
  return {
    name: 'minimap-clickdummy-shiki-languages',
    enforce: 'pre',
    resolveId: (source) => (source === 'shiki/langs' ? virtual : null),
    load: (id) => (id === virtual ? code : null)
  }
}
