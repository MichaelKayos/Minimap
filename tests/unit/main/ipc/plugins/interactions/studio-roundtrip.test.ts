// Review B6 (Ticket 20/2): Rundweg eines Pakets mit mehreren Dateien. `toStudio` kopiert den Stand nach
// `.minimap/studio/imports/<Prototyp>/`; `offer` stellt genau diesen Ordner als Paket zur Entscheidung, mit Skript und
// Stil, nicht nur die HTML-Datei (die ohne app.js und style.css an der Veröffentlichungsprüfung scheiterte).
import { describe, expect, it } from 'vitest'
import type { EntryPath } from '@src/shared/brands'
import { ENV, SESSION, exchangeSetup } from './studio-exchange.testutil'

const encode = (text: string) => new TextEncoder().encode(text)
const page = {
  'index.html': '<script src="app.js"></script><link rel="stylesheet" href="style.css">',
  'app.js': 'document.body.dataset.ok = "1"',
  'style.css': 'body { color: red }'
}
const snapshot = {
  files: async () => new Map(Object.entries(page).map(([path, text]) => [path as EntryPath, encode(text)]))
}

/** Kopiert die Fassung ins Studio und reicht die Dateien der Kopie als Paketordner an die Entwürfe. */
async function copied() {
  const packages: Record<string, Record<string, string>> = {}
  const setup = await exchangeSetup({ snapshot, packages })
  const copy = await setup.exchange.toStudio(ENV, setup.source(), 1)
  if ('reason' in copy) throw new Error(copy.reason)
  const folder = `.minimap/studio/imports/${copy.prototypeId}`
  packages[folder] = Object.fromEntries(
    Object.keys(page).map((name) => [name, setup.project.text(`${folder}/${name}`)])
  )
  setup.assigned.set(copy.prototypeId, SESSION)
  return { ...setup, folder, prototypeId: copy.prototypeId }
}

describe('Rundweg Studio', () => {
  it('ein Paket mit Skript und Stil kommt vollständig als neue Frage zurück', async () => {
    const { core, exchange, folder, prototypeId, project } = await copied()
    const offered = await exchange.offer(ENV, prototypeId, 'rund')
    if ('reason' in offered) throw new Error(offered.reason)
    const created = core.controller.book().interactions[offered.interactionId]!
    expect(created.content).not.toHaveProperty('html')
    expect(created.content).toMatchObject({ package: folder, entry: 'index.html', answer: 'frame' })
    // Im genannten Ordner liegen alle drei Dateien der Fassung; dass der echte Entwurf sie dort nimmt, zeigt
    // interaction-package-drafts.test.ts.
    for (const [name, text] of Object.entries(page)) expect(project.text(`${folder}/${name}`)).toBe(text)
  })
})
