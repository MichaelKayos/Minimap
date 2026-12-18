// Kein `anchor(`, `anchor-name`, `position-anchor` oder `position-area` im Renderer ohne Rückfall
// (user-interface/08): Wo CSS Anchor Positioning fehlt (Safari vor 27, WebKitGTK), setzt
// `placeWithoutAnchor` die Position. Verlangt wird ein echter Aufruf, kein Wort im Kommentar.
import { expect, it } from 'vitest'
import { rendererSources } from './quellen'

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
  const files = rendererSources.filter(({ file }) => !file.endsWith('anchor-placement.ts'))
  expect(files.some(({ text }) => usesAnchor.test(withoutComments(text)))).toBe(true)
  expect(files.filter(({ text }) => lacksFallback(text)).map(({ file }) => file)).toEqual([])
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
