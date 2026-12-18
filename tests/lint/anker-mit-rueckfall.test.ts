// Kein `anchor(`, `anchor-name`, `position-anchor` oder `position-area` im Renderer ohne Rückfall
// (user-interface/08): Wo CSS Anchor Positioning fehlt (Safari vor 27, WebKitGTK), setzt
// `placeWithoutAnchor` die Position. Verlangt wird ein echter Aufruf, kein Wort im Kommentar.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const root = join(process.cwd(), 'src/renderer/src')

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.(vue|ts|css)$/.test(entry.name) ? [path] : []
  })
}

/** Entfernt Block-, Zeilen- und HTML-Kommentare, damit ein Wort darin nichts erfüllt. */
function withoutComments(text: string): string {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1')
}

const usesAnchor = /\banchor\(|\banchor-name\b|\bposition-anchor\b|\bposition-area\b/
const callsFallback = /\bplaceWithoutAnchor\s*\(/

function lacksFallback(text: string): boolean {
  const code = withoutComments(text)
  return usesAnchor.test(code) && !callsFallback.test(code)
}

it('jede Datei mit Anker-CSS ruft placeWithoutAnchor auf', () => {
  const files = sources(root).filter((file) => !file.endsWith('anchor-placement.ts'))
  expect(files.filter((file) => usesAnchor.test(withoutComments(readFileSync(file, 'utf8')))).length).toBeGreaterThan(0)
  expect(files.filter((file) => lacksFallback(readFileSync(file, 'utf8')))).toEqual([])
  // Liest den ganzen Quellbaum: Unter voller Last von `npm run check` reichen 5 s nicht.
}, 30_000)

it('erkennt fehlenden Aufruf, auch bei Kommentar und bei position-anchor allein', () => {
  expect(
    lacksFallback(
      '<script>// placeWithoutAnchor\nimport { placeWithoutAnchor } from "x"</script><style>.a{ anchor-name: --a }</style>'
    )
  ).toBe(true)
  expect(lacksFallback('<style>.m { position-anchor: --x; position-area: bottom }</style>')).toBe(true)
  expect(lacksFallback('<style>.m { top: anchor(bottom) }</style><script>/* placeWithoutAnchor( */</script>')).toBe(
    true
  )
  expect(
    lacksFallback(
      '<style>.m { top: anchor(bottom) }</style><script>placeWithoutAnchor(a, b, { align: "start" })</script>'
    )
  ).toBe(false)
})
