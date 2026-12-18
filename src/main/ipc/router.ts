/**
 * Nimmt Anfragen und Nachrichten der Oberfläche an. Vor dem Handler prüft der
 * Router drei Dinge, in dieser Reihenfolge: Kommt es aus dem Hauptrahmen eines
 * Fensters der App? Nennt der Eintrag die Art der Verbindung in `clients`
 * (architecture/113; sonst `refused`)? Passt die Eingabe zum Vertrag? Sonst
 * läuft der Handler nicht. Der Handler bekommt die Eingabe und den Absender als
 * Verbindung (`Event['sender']`, eine `Connection`; architecture/112), auf die
 * Arten eingeschränkt, die der Eintrag nennt (`SenderFor`). Das Ergebnis prüft er
 * je nach Build (`../page/outgoing`): In Vitest wirft eine Abweichung, im
 * Entwicklungs- und E2E-Build kommt sie ins Protokoll.
 *
 * Jede Anfrage und jede Nachricht bekommt eine Kennung (architecture/120): Der
 * Router führt Prüfung und Handler in `withRequest` aus, und jede Zeile des
 * Protokolls, die währenddessen entsteht, trägt sie.
 *
 * Zwei Nähte führen hinein (architecture/114, ADR 0024): `RouterIpc` für die
 * Fenster (`ipcMain`) und `ConnectionIpc` für Verbindungen über Rahmen
 * (`serve`, `./frame-server`). Beide nehmen dieselben Handler und dieselben
 * Prüfungen; über Rahmen ist der Strom selbst die Prüfung des Absenders.
 */
import * as v from 'valibot'
import type { ClientsOf, Entry, MessageEntry, OutputOf, RequestEntry } from '../../shared/contract/define'
import { Failed, failureOf, ipcError } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { IpcEventLike, RouterIpc } from '../ports/app-shell'
import type { Connection, ConnectionOf } from '../ports/connection'
import type { ConnectionIpc } from '../ports/connection-ipc'
import { serveFrames, type FrameServerOptions } from './frame-server'
import { checkOutgoing } from '../page/outgoing'
import type { Disposable } from '../ports/disposable'
import { disposeAll } from '../lifecycle'

type Routed = RequestEntry<v.GenericSchema, unknown> | MessageEntry<v.GenericSchema>

/**
 * Die Verbindung, die der Handler des Eintrags `E` bekommt: der Absender des
 * Routers, eingeschränkt auf die Arten aus `clients` (architecture/113). Ein
 * Eintrag ohne `clients` gibt eine `WindowConnection`, auch an einem Router für
 * jede Verbindung; einer, der auch den Erweiterungs-Host nennt, nur eine `Connection`.
 */
type SenderFor<Sender extends Connection, E> = Sender & ConnectionOf<ClientsOf<E>>

/**
 * Die Handler eines Bereichs: je Anfrage und je Nachricht des Vertrags genau
 * einer, unter dem Namen des Eintrags; Ereignisse haben keinen. Fehlt einer,
 * scheitert der Übersetzer, ebenso bei einem Namen, den der Bereich nicht kennt.
 * Jeder bekommt die Verbindung `SenderFor<Sender, Eintrag>`; ein Handler, der
 * mehr verlangt (etwa eine `WindowConnection` für einen Eintrag, den auch der
 * Erweiterungs-Host rufen darf), scheitert auch.
 */
type AreaHandlers<C, Sender extends Connection> = {
  [K in keyof C as C[K] extends Routed ? K : never]: C[K] extends RequestEntry<infer In, infer Out>
    ? (input: v.InferOutput<In>, sender: SenderFor<Sender, C[K]>) => Out | Promise<Out>
    : C[K] extends MessageEntry<infer In>
      ? (input: v.InferOutput<In>, sender: SenderFor<Sender, C[K]>) => void | Promise<void>
      : never
}

export interface Router<Event extends IpcEventLike> {
  handle<E extends RequestEntry<v.GenericSchema, unknown>>(
    entry: E,
    handler: (
      input: v.InferOutput<E['input']>,
      sender: SenderFor<Event['sender'], E>
    ) => OutputOf<E> | Promise<OutputOf<E>>
  ): Disposable
  on<E extends MessageEntry<v.GenericSchema>>(
    entry: E,
    listener: (input: v.InferOutput<E['input']>, sender: SenderFor<Event['sender'], E>) => void | Promise<void>
  ): Disposable
  /**
   * Meldet einen ganzen Bereich des Vertrags an: `router.area(contract.git, { watchBranch: … })`.
   * Anfragen gehen an `handle`, Nachrichten an `on`; der Abbau meldet alle ab.
   */
  area<C extends Readonly<Record<string, Entry>>>(contract: C, handlers: AreaHandlers<C, Event['sender']>): Disposable
  /**
   * Nimmt Verbindungen über Rahmen an (architecture/114): jede, die `ipc`
   * anmeldet, mit denselben Handlern und Prüfungen wie über `RouterIpc`. Nur an
   * einem Router für jede Verbindung (`AppRouter`): Die Verbindungen haben keine Fenster.
   */
  serve(ipc: ConnectionIpc, options: FrameServerOptions): Disposable
}

/** Was die Prüfungen vor dem Handler ergeben: die geprüfte Eingabe oder der Grund der Abweisung. */
type Admission = { readonly input: unknown } | { readonly rejected: Error }

/** Die Eingabe steht im einzigen Argument. Ohne Argument ist sie `undefined`. */
function checked(channel: string, schema: v.GenericSchema, args: unknown[]): Admission {
  const result = v.safeParse(schema, args[0])
  if (args.length > 1 || !result.success) {
    // Ohne den empfangenen Wert: Die Meldung kommt ins Protokoll, und eine
    // Eingabe kann Inhalt sein, etwa Text für ein Terminal.
    const text = messages().failures.router
    const issue = result.success
      ? text.tooManyArguments
      : result.issues
          .map((item) => text.expected(v.getDotPath(item) ?? undefined, item.expected ?? item.type))
          .join('; ')
    return { rejected: new Error(text.invalidInput(channel, issue)) }
  }
  return { input: result.output }
}

/** Führt `run` als Vorgang mit der Kennung `id` aus (`createRequestContext` in `../diagnostics`). */
type WithRequest = <T>(id: string, run: () => T) => T

/** Kurz genug zum Lesen, lang genug, dass sie sich in einem Protokoll nicht wiederholt. */
const requestId = (): string => crypto.randomUUID().slice(0, 8)

/** `log` bekommt jede abgewiesene Anfrage und jeden Fehler eines Handlers ohne Art. Die Eingabe selbst steht nicht darin. */
export function createRouter<Event extends IpcEventLike>(
  ipc: RouterIpc<Event>,
  isAppFrame: (event: Event) => boolean,
  log: (operation: string, error: unknown) => void,
  /** Ein Handler für eine Nachricht ist gescheitert: Die Verbindung, von der sie kam, bekommt einen Hinweis. */
  onMessageFailed: (sender: Event['sender'], error: unknown) => void = () => {},
  /** Der Kontext der Vorgänge; ohne ihn tragen die Zeilen keine Kennung. */
  withRequest: WithRequest = (_id, run) => run()
): Router<Event> {
  /** Art der Verbindung (vor der Eingabe, ohne sie zu lesen), dann Eingabe. */
  function admitKind(entry: Routed, sender: Connection, args: unknown[]): Admission {
    const { channel } = entry
    const { kind } = sender
    if (!entry.clients.includes(kind)) {
      return { rejected: new Failed('refused', messages().failures.router.refusedClient(channel, kind)) }
    }
    return checked(channel, entry.input, args)
  }

  /** Über `RouterIpc`: erst der Absender, dann wie über Rahmen. */
  function admit(entry: Routed, event: Event, args: unknown[]): Admission {
    if (!isAppFrame(event)) return { rejected: new Error(messages().failures.router.unknownSender(entry.channel)) }
    return admitKind(entry, event.sender, args)
  }

  /** Ein Handler nach den Prüfungen: Eingabe und Absender sind geprüft. */
  type Handler = (input: unknown, sender: Event['sender']) => unknown

  /**
   * Die Wege über Rahmen, je Kanal. Die Verbindung wird erst nach `admitKind`
   * zum Absender des Handlers: `clients` des Eintrags lässt nur Arten durch,
   * deren Typ `SenderFor` dem Handler zusagt.
   */
  const streamRequests = new Map<string, (sender: Connection, input: unknown) => Promise<unknown>>()
  const streamMessages = new Map<string, (sender: Connection, input: unknown) => void>()

  const router: Router<Event> = {
    area(contract, handlers) {
      // Die Handler hat der Übersetzer gegen den Bereich geprüft; hier nur noch nachschlagen.
      const byName: Readonly<Record<string, unknown>> = handlers
      const routed = Object.entries(contract).flatMap(([name, entry]) => {
        if (entry.kind === 'event') return []
        const handler = byName[name]
        if (typeof handler !== 'function') throw new Error(`Kein Handler für ${entry.channel}.`)
        return [{ entry, handler: handler as Handler }]
      })
      // Eine Nachricht behält ihr `Promise`: Lehnt es ab, meldet `on` das wie sonst.
      const registered = routed.map(({ entry, handler }) =>
        entry.kind === 'request' ? handleChecked(entry, handler) : onChecked(entry, handler)
      )
      return disposeAll(registered, { error: log })
    },
    // Die Art der Verbindung prüft `admit`: Erst danach hat der Absender den Typ, den der Handler erwartet.
    handle: (entry, handler) => handleChecked(entry, handler as Handler),
    on: (entry, listener) => onChecked(entry, listener as Handler),
    serve: (connections, options) =>
      serveFrames(
        connections,
        {
          request: (channel, sender, input) => streamRequests.get(channel)?.(sender, input),
          message: (channel, sender, input) => {
            const receive = streamMessages.get(channel)
            receive?.(sender, input)
            return receive !== undefined
          }
        },
        options,
        log
      )
  }

  function handleChecked(entry: RequestEntry<v.GenericSchema, unknown>, handler: Handler): Disposable {
    const { channel } = entry
    ipc.handle(channel, (event, ...args) =>
      withRequest(requestId(), () => answer(event.sender, admit(entry, event, args)))
    )
    streamRequests.set(channel, (sender, input) =>
      withRequest(requestId(), () => answer(sender as Event['sender'], admitKind(entry, sender, [input])))
    )
    async function answer(sender: Event['sender'], admitted: Admission) {
      if ('rejected' in admitted) {
        log(`Anfrage ${channel}`, admitted.rejected)
        // Auch eine Ablehnung kommt mit Markierung an: eine fremde Art als `refused`, sonst `unexpected`.
        throw ipcError(admitted.rejected)
      }
      let output
      try {
        output = await handler(admitted.input, sender)
      } catch (error) {
        // Ein Fehler mit Art behält sie über IPC (U3), jeder andere kommt als
        // `unexpected` an: Die Oberfläche liest jede Ablehnung mit `remoteFailure`.
        // Einen ohne Art protokolliert der Router (reliability/09); die Oberfläche
        // zeigt dafür einen allgemeinen Satz und den rohen Text nur unter „Details“.
        if (failureOf(error).kind === 'unexpected') log(`Anfrage ${channel}`, error)
        throw ipcError(error)
      }
      // Nach dem Handler, nicht in seinem `try`: Wirft die Prüfung (Vitest), ist
      // das kein Fehler des Handlers, und ein Test sieht ihn ohne Markierung.
      checkOutgoing(entry, output, (problem) => log(`Anfrage ${channel}`, problem))
      return output
    }
    return {
      dispose: () => {
        ipc.removeHandler(channel)
        streamRequests.delete(channel)
      }
    }
  }

  function onChecked(entry: MessageEntry<v.GenericSchema>, listener: Handler): Disposable {
    const { channel } = entry
    /** `notify`: der Hinweis im Fenster, wenn der Handler scheitert; eine Verbindung ohne Fenster hat keins. */
    const receive = (sender: Event['sender'], admitted: Admission, notify: boolean): void => {
      if ('rejected' in admitted) {
        // Eine Nachricht hat niemanden, der auf einen Fehler wartet.
        log(`Nachricht ${channel}`, admitted.rejected)
        return
      }
      // Eine Nachricht hat niemanden, der auf einen Fehler wartet: Wirft der Handler
      // oder lehnt er ab, protokolliert der Router und meldet es dem Fenster.
      // Das Protokoll wirft nicht (`diagnostics/logger.ts`); auch ein gescheiterter Hinweis steht darin (architecture/120).
      const failed = (error: unknown): void => {
        log(`Nachricht ${channel}`, error)
        if (!notify) return
        try {
          onMessageFailed(sender, error)
        } catch (reporting) {
          log(`Hinweis ${channel}`, reporting)
        }
      }
      try {
        const result: unknown = listener(admitted.input, sender)
        if (result instanceof Promise) result.catch(failed)
      } catch (error) {
        failed(error)
      }
    }
    const tagged = (event: Event, ...args: unknown[]): void =>
      withRequest(requestId(), () => receive(event.sender, admit(entry, event, args), true))
    ipc.on(channel, tagged)
    streamMessages.set(channel, (sender, input) =>
      withRequest(requestId(), () => receive(sender as Event['sender'], admitKind(entry, sender, [input]), false))
    )
    return {
      dispose: () => {
        ipc.removeListener(channel, tagged)
        streamMessages.delete(channel)
      }
    }
  }

  return router
}
