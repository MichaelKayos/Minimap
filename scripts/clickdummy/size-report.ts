/**
 * Was eine gebaute Clickdummy-Datei groß macht (Clickdummy-Werkbank): je Paket oder Ordner der Anteil am Skript der
 * Seite und der Arbeits-Threads, für die größten dazu die Kette der Importe vom Clickdummy aus. `build.mjs` druckt sie und
 * lässt den Build über dem Budget scheitern.
 */
import type { Plugin } from 'vite'

export interface SizePart {
  /** `npm:<paket>` oder `src:<ordner>`, `kit:` für die Werkbank, `own:` für den Clickdummy selbst. */
  key: string
  bytes: number
  /** Vom Clickdummy bis hierher, je Glied ein Schlüssel wie oben. */
  chain: string[]
}

/** Der Schlüssel eines Moduls: Paket unter node_modules, sonst die ersten Ordner unter src/. */
export function partOf(id: string): string {
  const path = id.replaceAll('\\', '/').replace(/[?#].*$/, '')
  const npm = /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)
  if (npm) return `npm:${npm[1]}`
  // Nach dem letzten `/src/`: `components/settings`, `shared/i18n`, höchstens zwei Ordner.
  const src = /\/src\/((?!.*\/src\/)[^/]+(?:\/[^/.]+)?)/.exec(path)
  if (src) return `src:${src[1]}`
  if (path.includes('/scripts/clickdummy/')) return 'kit:'
  if (path.includes('/prototype/')) return 'own:'
  return path.startsWith('\0') ? 'virtual:' : `other:${path.split('/').slice(-2).join('/')}`
}

/**
 * Die Messung eines Builds. Vite lädt vite.config.ts in eigener Fassung, build.mjs liest das Ergebnis darum über
 * `globalThis`: Seite und Arbeits-Threads schreiben in dieselbe Messung.
 */
interface Measurement {
  bytes: Map<string, number>
  chains: Map<string, string[]>
}
const store = globalThis as { __minimapClickdummySizes?: Measurement }

/** Beginnt eine neue Messung; vor jedem Build. */
export function resetSizes(): void {
  store.__minimapClickdummySizes = { bytes: new Map(), chains: new Map() }
}

/** Die Teile der letzten Messung, größte zuerst. */
export function measuredSizes(): SizePart[] {
  const measurement = store.__minimapClickdummySizes
  if (!measurement) return []
  return [...measurement.bytes]
    .map(([key, size]) => ({ key, bytes: size, chain: measurement.chains.get(key) ?? [] }))
    .sort((a, b) => b.bytes - a.bytes)
}

/** Misst die Module eines Builds, für Seite und Arbeits-Threads je eine Instanz. */
export function sizeReport(): Plugin {
  return {
    name: 'minimap-clickdummy-size-report',
    apply: 'build',
    generateBundle(_options, bundle) {
      const chainOf = (id: string): string[] => {
        const seen = new Set<string>()
        const keys: string[] = []
        let current: string | undefined = id
        while (current && !seen.has(current) && keys.length < 12) {
          seen.add(current)
          const key = partOf(current)
          if (keys.at(-1) !== key) keys.push(key)
          if (key === 'own:') break
          current = this.getModuleInfo(current)?.importers[0] ?? this.getModuleInfo(current)?.dynamicImporters[0]
        }
        return keys.reverse()
      }
      const measurement = (store.__minimapClickdummySizes ??= { bytes: new Map(), chains: new Map() })
      const { bytes, chains } = measurement
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        for (const [id, module] of Object.entries(output.modules)) {
          const key = partOf(id)
          bytes.set(key, (bytes.get(key) ?? 0) + module.renderedLength)
          if (!chains.has(key)) chains.set(key, chainOf(id))
        }
      }
    }
  }
}
