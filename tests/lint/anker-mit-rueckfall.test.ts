// Kein `anchor(` und kein `anchor-name` im Renderer ohne Rückfall (technik/145): Wo CSS
// Anchor Positioning fehlt (Safari vor 27, WebKitGTK), setzt `placeWithoutAnchor` die Position.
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

it('jede Datei mit anchor( oder anchor-name ruft placeWithoutAnchor auf', () => {
  const uses = sources(root).filter(
    (file) => !file.endsWith('anchor-placement.ts') && /\banchor\(|\banchor-name\b/.test(readFileSync(file, 'utf8')),
  )
  expect(uses.length).toBeGreaterThan(0)
  expect(uses.filter((file) => !readFileSync(file, 'utf8').includes('placeWithoutAnchor'))).toEqual([])
})
