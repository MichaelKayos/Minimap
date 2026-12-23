/**
 * Was der Erweiterungs-Host nach dem Verbinden tut (erweiterungen/12, Q12, Q20, Q23): holt die Haupt-Teile mit ihrem
 * geprüften Code vom Kern (`extension-host.parts`), baut je Instanz die API v1 über die Verbindung
 * (`createExtensionApi`, nichts sonst erreicht den Kern) und startet jede beim ersten Gebrauch: beim ersten Aufruf
 * oder beim ersten Ereignis aus `activation.events`, vorher, was sie nutzt (`./activation.ts`, erweiterungen/19). Vor jedem Code einer Erweiterung, auch vor ihren Ereignis-Handlern, sagt er dem Kern, wem ein
 * Absturz gälte (`enter`); ein Bündel, das nicht lädt oder dessen `activate` länger als `HOST_ACTIVATE_MS` braucht,
 * meldet er (`failed`), und wer es nutzt, startet nicht (Q22); die übrigen starten weiter. Aufrufe des eigenen
 * Vertrags (`called`) beantwortet er mit `reply`, nach den Schemas der Erweiterung (`lazyExtension.handle`); auf
 * `ping` antwortet er mit `alive`, solange keine Endlosschleife ihn hält. Aufrufe einer Fähigkeit des Kerns, die ein
 * Haupt-Teil anbietet (`capability`, erweiterungen/35), beantwortet `./capabilities.ts` nach den Schemas des Kerns.
 *
 * Nach einer Trennung wegen `slow-consumer` (ADR 0027) gibt der Kern einen Cursor (`extension-host.cursor`): Sind alle
 * bereitgelegt, liest der Host damit nach (`./events.ts`): Handler bekommen, was dazwischen kam, und Auslöser starten.
 *
 * Eingriffe (architecture/136): Ein Haupt-Teil meldet mit `api.workflows.intercept` je Ebene, die sein Manifest unter
 * `intercepts` erklärt, einen Handler an. Fragt der Kern (`intercept`), antwortet der Host mit `reply`: mit der Antwort
 * des Handlers (geprüft wird im Kern), `{ allow: true }`, wenn die Instanz für die Ebene keinen anmeldete, oder einem
 * Grund, wenn sie nicht läuft oder der Handler wirft. Vorher sagt er dem Kern, wem ein Absturz gälte (`enter`).
 *
 * Ohne Node und Electron: Den Code lädt `load` (im Prozess ein `import()`, `./index.ts`), den Transport gibt
 * `connectToCore`. Endet die Verbindung, gibt er alle Erweiterungen frei und nennt den Grund.
 */
import * as v from 'valibot'
import { createApi } from '../shared/contract/client'
import type { Transport } from '../shared/contract/client'
import { extensionHost } from '../shared/contract/extension-host'
import type { CloseReason } from '../shared/contract/frames'
import { createExtensionApi, type Repeat } from '../shared/extension-api/client'
import { HOST_ACTIVATE_MS } from '../shared/extension-api/host-process'
import { lazyExtension } from '../shared/extension-api/lazy'
import { readManifest, type ExtensionManifest } from '../shared/extension-api/manifest'
import type { InterceptHandler, InterceptLevel } from '../shared/extension-api/intercept'
import { hostActivation } from './activation'
import { capabilityAnswers } from './capabilities'
import { hostEvents, type HostEvents } from './events'

/** Eine begrüßte Verbindung, wie `connectToCore` sie gibt. */
interface HostSession {
  readonly transport: Transport
  readonly closed: Promise<CloseReason>
}

/** Ein Haupt-Teil, wie der Kern ihn schickt. */
interface MainPart {
  readonly key: string
  readonly code: string
}

type CoreApi = ReturnType<typeof createApi>

interface Running {
  readonly key: string
  readonly extension: ReturnType<typeof lazyExtension>
  /** Die Fähigkeiten aus ihrem Manifest (erweiterungen/35) und ihr Protokoll. */
  readonly offers: readonly string[]
  readonly log: { error(message: string): void }
  /** Die angemeldeten Eingreifer der Instanz, je Ebene (architecture/136). */
  readonly intercepts: Map<InterceptLevel, InterceptHandler<InterceptLevel>>
  dispose(): void
}

/** Meldet für eine Instanz Eingreifer an: nur Ebenen aus `intercepts` des Manifests, einer je Ebene. */
function interceptsOf(manifest: ExtensionManifest, intercepts: Running['intercepts']) {
  return <L extends InterceptLevel>(level: L, handler: InterceptHandler<L>) => {
    if (!manifest.intercepts[level]) return { reason: 'not-declared' } as const
    const own = handler as InterceptHandler<InterceptLevel>
    intercepts.set(level, own)
    return () => {
      if (intercepts.get(level) === own) intercepts.delete(level)
    }
  }
}

/** Der Takt für `files.poll`: Der Prozess hat kein Fenster, das ihn beendet; das tut `dispose` der API. */
const repeat: Repeat = (tick, ms) => {
  const timer = setInterval(tick, ms)
  return () => clearInterval(timer)
}

/** `activate` höchstens `HOST_ACTIVATE_MS` lang; danach `timeout`. */
async function within<T>(activating: Promise<T>): Promise<T | { readonly reason: 'timeout' }> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<{ readonly reason: 'timeout' }>((resolve) => {
    timer = setTimeout(() => resolve({ reason: 'timeout' }), HOST_ACTIVATE_MS)
  })
  try {
    return await Promise.race([activating, late])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Legt die Haupt-Teile in der Folge des Kerns bereit, ohne sie zu starten (erweiterungen/19): je Teil seine API und
 * sein Bündel (`lazyExtension`); gestartet wird beim ersten Gebrauch (`./activation.ts`). Was der Kern mit `start`
 * schickt (lief vor dem Neustart, oder ihr `environment.opened` kam vor dem Host), steht in `atOnce`, in der Folge
 * des Kerns. Ein ungültiges Manifest ist `load-failed`.
 */
async function prepareAll(
  core: CoreApi,
  events: HostEvents,
  load: (part: MainPart) => Promise<unknown>,
  running: Map<string, Running>
): Promise<{ readonly activation: ReturnType<typeof hostActivation>; readonly atOnce: readonly string[] }> {
  const area = core.extensionHost
  const fail = (key: string) => {
    running.get(key)?.dispose()
    running.delete(key)
    area.failed({ key, reason: 'load-failed' })
  }
  // Ein Fehlschlag bleibt bereitliegend, aber `false`: Wer sie nutzt, startet so auch nicht (Q22).
  const activation = hostActivation(events, fail)
  const atOnce: string[] = []
  for (const part of await area.parts().catch(() => [])) {
    const read = readManifest(part.manifest)
    if ('reason' in read) {
      area.failed({ key: part.key, reason: 'load-failed' })
      continue
    }
    const { manifest } = read
    const enter = () => area.enter({ key: part.key })
    const gate = activation.gatedEvents(manifest.activation.events)
    const client = { extensionApi: core.extensionApi, extensionEvents: core.extensionEvents, events: gate }
    const intercepts: Running['intercepts'] = new Map()
    const intercept = interceptsOf(manifest, intercepts)
    // Das Statuswort des Haupt-Teils (erweiterungen/28): über den Kern an die Fenster der Instanz.
    const statusWords = manifest.contributes.status?.words ?? []
    const setStatus = (word: string | null) => area.status({ key: part.key, word })
    const made = createExtensionApi(
      client,
      {
        ...manifest,
        enter,
        intercept,
        statusWords,
        setStatus,
        diagnosticNames: manifest.diagnostics,
        diagnostic: (event) => area.diagnostic({ key: part.key, event })
      },
      repeat
    )
    const extension = lazyExtension(() => load(part), made.api)
    const dispose = () => (gate.close(), extension.dispose(), made.dispose(), intercepts.clear())
    running.set(part.key, {
      key: part.key,
      extension,
      offers: manifest.capabilities,
      log: made.api.logger,
      intercepts,
      dispose
    })
    activation.add(
      {
        key: part.key,
        manifest,
        async activate() {
          enter()
          const started = await within(extension.activate())
          return 'ready' in started || started.reason === 'disposed'
        }
      },
      gate
    )
    if (part.start) atOnce.push(part.key)
  }
  return { activation, atOnce }
}

/** Startet die Haupt-Teile und dient ihnen, bis die Verbindung endet; dann der Grund. */
export async function runHost(session: HostSession, load: (part: MainPart) => Promise<unknown>): Promise<CloseReason> {
  const core = createApi(session.transport)
  const area = core.extensionHost
  const running = new Map<string, Running>()

  area.onPing(() => area.alive())
  const events = hostEvents(core.events, true)
  // Bereitlegen wartet zuerst auf `parts`; die Handler unten stehen vor der ersten Nachricht.
  const prepared = prepareAll(core, events, load, running)
  const notRunning = (id: number) => area.reply({ call: id, answer: { reason: 'not-running' } })
  /** Der erste Aufruf startet sie (erweiterungen/19), danach geht er an ihren Handler. */
  async function answer(id: number, key: string, name: string, input: unknown): Promise<void> {
    const { activation } = await prepared
    if (!running.has(key) || !(await activation.activate(key))) return notRunning(id)
    const one = running.get(key)
    if (!one) return notRunning(id)
    area.enter({ key })
    const answered = await one.extension.handle(name, input)
    if (!('reason' in answered)) return area.reply({ call: id, answer: answered })
    area.reply({ call: id, answer: { reason: answered.reason === 'disposed' ? 'not-running' : answered.reason } })
  }
  area.onCalled((raw) => {
    const call = v.safeParse(extensionHost.called.value, raw)
    if (call.success) void answer(call.output.call, call.output.key, call.output.name, call.output.input)
  })
  const capability = capabilityAnswers({
    async instance(key) {
      await prepared
      const one = running.get(key)
      return one && { offers: one.offers, part: (name) => one.extension.part('capabilities', name), log: one.log }
    },
    activate: async (key) => (await prepared).activation.activate(key),
    enter: (key) => area.enter({ key }),
    reply: (call, answer) => area.reply({ call, answer })
  })
  area.onCapability((raw) => {
    const call = v.safeParse(extensionHost.capability.value, raw)
    if (call.success) capability(call.output)
  })

  area.onIntercept((raw) => {
    const asked = v.safeParse(extensionHost.intercept.value, raw)
    if (!asked.success) return
    const { call, key, level, step } = asked.output
    void answerIntercept(key, level, step).then((answer) => area.reply({ call, answer }))
  })
  /** Erst nach `activate` (erweiterungen/19): Vorher hat die Instanz ihre Eingreifer vielleicht nicht angemeldet. */
  async function answerIntercept(key: string, level: InterceptLevel, step: unknown) {
    const { activation } = await prepared
    if (!running.has(key) || !(await activation.activate(key))) return { reason: 'not-running' } as const
    const one = running.get(key)
    if (!one) return { reason: 'not-running' } as const
    const handler = one.intercepts.get(level)
    if (!handler) return { output: { allow: true } }
    area.enter({ key })
    try {
      return { output: await handler(step as never) }
    } catch {
      return { reason: 'failed' } as const
    }
  }

  const { activation, atOnce } = await prepared
  // Gleich zu starten (`start`) der Reihe nach und vor dem Nachlesen: Ihre Handler aus `activate` bekommen die Lücke.
  // Was solange live kommt, wartet ab der ersten Anmeldung, sonst brächte das Nachlesen es ein zweites Mal. Aufrufe warten darauf
  // nicht; ein hängendes `activate` hält nur die übrigen dieser Liste auf.
  for (const key of atOnce) await activation.activate(key)
  const resume = await area.cursor().catch(() => undefined)
  if (resume?.cursor) await events.catchUp(resume.cursor)
  else events.release()

  const reason = await session.closed
  for (const one of running.values()) one.dispose()
  running.clear()
  return reason
}
