// Der gewählte Clickdummy für serve.mjs und build.mjs (user-interface/14, 16): das Ziel aus den Argumenten nach `--`. Ein
// fehlendes Ziel, ein fehlender Ordner oder Einstieg endet mit einer Meldung und Exit 1. Den Einstieg liest
// vite.config.ts aus MINIMAP_CLICKDUMMY_ENTRY.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { clickdummyTarget } from '../lib/clickdummy-target.mjs'

/** Der Wurzelordner des Repos. */
export const root = resolve(import.meta.dirname, '..', '..')

/** Der Ordner und Einstieg des gewählten Clickdummys; setzt MINIMAP_CLICKDUMMY_ENTRY. */
export function chosenClickdummy() {
  const target = clickdummyTarget(process.argv.slice(2), root, existsSync)
  if (!target.ok) {
    console.error(target.message)
    process.exit(1)
  }
  process.env['MINIMAP_CLICKDUMMY_ENTRY'] = target.entry
  return target
}
