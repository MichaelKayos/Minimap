// Messung für `--affected` (testarchitektur/71), nur mit MINIMAP_E2E_IMPACT=1: Hauptprozess und Fenster zählen von
// ihrem ersten Skript an, welche Funktionen laufen (V8 Precise Coverage). Der Hauptprozess über `node:inspector`
// im eigenen Prozess, jedes Fenster über `webContents.debugger`, angehängt, bevor es lädt (V8 stellt die Messung
// auch nach einem Wechsel des Renderer-Prozesses wieder her). Das Gerüst holt die Zahlen über
// `globalThis.__minimapImpact` ab (tests/e2e/support/impact.mjs); jedes Abholen setzt die Zähler zurück.
// Antwortet der Hauptprozess oder ein offenes Fenster beim Abholen nicht, zählt `lost`, und das Gerüst behandelt
// die Spec-Datei als ungemessen. Ein Fenster, das zwischen zwei Abholungen schließt, nimmt seine letzten Zahlen
// mit: Beim Schließen antwortet es nicht mehr („target closed while handling command“, gemessen in testarchitektur/71).
// Muss in main.ts vor allen anderen Modulen stehen.
import { app, type WebContents } from 'electron'
import { Session } from 'node:inspector'

type Covered = { url: string; functions: { functionName: string; ranges: { startOffset: number; count: number }[] }[] }
type Taken = { coverage: Covered[]; lost: number }

const START = ['Profiler.startPreciseCoverage', { callCount: true, detailed: false }] as const
/** So lange darf ein Fenster für seine Zahlen brauchen; ein schließendes antwortet womöglich nie. */
const WINDOW_TIMEOUT = 3_000

/** Nur der gebündelte Code der App, nur Funktionen, die liefen: Das hält die Antwort klein. */
function executed(result: Covered[]): Covered[] {
  return result
    .filter(({ url }) => url.startsWith('file:') || url.startsWith('app:'))
    .map(({ url, functions }) => ({
      url,
      functions: functions
        .filter(({ ranges }) => ranges[0] !== undefined && ranges[0].count > 0)
        .map(({ functionName, ranges }) => ({ functionName, ranges: ranges.slice(0, 1) }))
    }))
    .filter(({ functions }) => functions.length > 0)
}

function measure(): void {
  const session = new Session()
  session.connect()
  const post = <T>(method: string, params?: object): Promise<T> =>
    new Promise((done, fail) => {
      session.post(method, params ?? {}, (error, result) => (error ? fail(error) : done(result as T)))
    })
  void post('Profiler.enable')
  void post(...START)

  const windows = new Set<WebContents>()
  let lost = 0

  const fromWindow = async (contents: WebContents): Promise<Covered[] | undefined> => {
    try {
      const taken = contents.debugger.sendCommand('Profiler.takePreciseCoverage') as Promise<{ result: Covered[] }>
      const late = new Promise<undefined>((done) => setTimeout(() => done(undefined), WINDOW_TIMEOUT))
      const answer = await Promise.race([taken, late])
      return answer && executed(answer.result)
    } catch (error) {
      // Ein Fenster, das gerade schließt, nimmt seine Zahlen mit (siehe oben); alles andere ist verloren.
      return error instanceof Error && /closed/i.test(error.message) ? [] : undefined
    }
  }

  // Fremde Seiten im eingebauten Browser (Gäste) bleiben außen vor; sie hängen selbst einen Debugger an.
  app.on('web-contents-created', (_event, contents) => {
    if (contents.getType() !== 'window') return
    try {
      contents.debugger.attach('1.3')
    } catch {
      lost += 1
      return
    }
    windows.add(contents)
    void contents.debugger
      .sendCommand('Profiler.enable')
      .then(() => contents.debugger.sendCommand(...START))
      .catch(() => undefined)
    contents.once('destroyed', () => windows.delete(contents))
  })

  ;(globalThis as Record<string, unknown>)['__minimapImpact'] = async (): Promise<Taken> => {
    const { result } = await post<{ result: Covered[] }>('Profiler.takePreciseCoverage')
    const open = [...windows].filter((contents) => !contents.isDestroyed())
    const fromWindows = await Promise.all(open.map(fromWindow))
    const coverage = [...executed(result), ...fromWindows.flatMap((part) => part ?? [])]
    const taken = { coverage, lost: lost + fromWindows.filter((part) => part === undefined).length }
    lost = 0
    return taken
  }
}

if (process.env['MINIMAP_E2E_IMPACT'] === '1') measure()
