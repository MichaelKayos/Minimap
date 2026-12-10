// Vite-Plugin für den Build der Oberfläche: Es schreibt je Einstieg `.vite/entry-report-<name>.json` neben
// die Dateien in out/renderer (für die Seite `index`, für die Arbeits-Threads `render.worker` und
// `search.worker`). Der Bericht misst, was der Build wirklich liefert (codebase-quality/74): wie viele Bytes
// der Einstieg samt seiner statischen Importe vor dem ersten Bild lädt, welche Pakete darin stecken und welche
// Pakete insgesamt gebündelt sind. `scripts/quality/entry-budget.mjs` liest ihn und prüft das Budget und die
// Liste der gebündelten Pakete gegen den Build, statt eine eigene zu pflegen.

/** Name des Pakets, aus dem ein Modul stammt: `…/node_modules/@a/b/x.js` → `@a/b`; sonst undefined. */
function packageOf(id) {
  const parts = id.split(/[\\/]node_modules[\\/]/)
  if (parts.length < 2) return undefined
  const [first, second] = parts.at(-1).split(/[\\/]/)
  return first.startsWith('@') ? `${first}/${second}` : first
}

const packagesOf = (chunks) =>
  [...new Set(chunks.flatMap((chunk) => chunk.moduleIds.map(packageOf)).filter((name) => name !== undefined))].sort()

/** Der Bericht zu einem Bündel (`bundle` von `generateBundle`); `undefined`, wenn es keinen Einstieg hat. */
export function entryReport(bundle) {
  const chunks = Object.values(bundle).filter((item) => item.type === 'chunk')
  const entry = chunks.find((chunk) => chunk.isEntry)
  if (!entry) return undefined
  // Der Einstieg und alles, was er statisch importiert (nicht `import()`), lädt vor dem ersten Bild.
  const eager = new Map([[entry.fileName, entry]])
  for (const chunk of eager.values()) {
    for (const name of chunk.imports) {
      const next = bundle[name]
      if (next?.type === 'chunk') eager.set(name, next)
    }
  }
  const eagerChunks = [...eager.values()]
  return {
    name: entry.name,
    entry: entry.fileName,
    eagerBytes: eagerChunks.reduce((sum, chunk) => sum + Buffer.byteLength(chunk.code), 0),
    eagerPackages: packagesOf(eagerChunks),
    bundledPackages: packagesOf(chunks)
  }
}

export function entryReportPlugin() {
  return {
    name: 'minimap-entry-report',
    generateBundle(_options, bundle) {
      const report = entryReport(bundle)
      if (report) {
        this.emitFile({
          type: 'asset',
          fileName: `.vite/entry-report-${report.name}.json`,
          source: JSON.stringify(report, null, 2)
        })
      }
    }
  }
}
