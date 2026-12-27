/**
 * Die Speicherbereinigung von V8 für `setup-dom.ts` (infrastructure/27). Ohne Isolation lebt ein Worker über viele
 * Testdateien, und V8 räumt erst spät auf: Gemessen wuchs `dom` mit 8 Workern auf 6,8 GB statt 1,8 GB mit Isolation,
 * obwohl nach einer vollen Bereinigung je Worker nur 150 bis 210 MB lebten (kein Leck). Eine Bereinigung nach jeder
 * Datei hielt die Spitze bei 3,1 GB. `gc` gibt es nur mit `--expose-gc`; der Schalter lässt sich zur Laufzeit setzen
 * und gilt dann für neue Kontexte.
 */
declare const process: { getBuiltinModule(id: 'node:v8' | 'node:vm'): unknown }

interface V8 {
  setFlagsFromString(flags: string): void
}
interface Vm {
  runInNewContext(code: string): unknown
}

export function garbageCollector(): () => void {
  ;(process.getBuiltinModule('node:v8') as V8).setFlagsFromString('--expose-gc')
  const gc = (process.getBuiltinModule('node:vm') as Vm).runInNewContext('gc')
  if (typeof gc !== 'function') throw new Error('gc fehlt trotz --expose-gc')
  return () => gc()
}
