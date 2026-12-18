/**
 * Nimmt Anfragen und Nachrichten der Oberfläche an. Vor dem Handler prüft der
 * Router zwei Dinge: Kommt es aus dem Hauptrahmen eines Fensters der App? Passt
 * die Eingabe zum Vertrag? Sonst läuft der Handler nicht. Das Ergebnis prüft er
 * je nach Build (`../page/outgoing`): In Vitest wirft eine Abweichung, im
 * Entwicklungs- und E2E-Build kommt sie ins Protokoll.
 *
 * Jede Anfrage und jede Nachricht bekommt eine Kennung (architecture/120): Der
 * Router führt Prüfung und Handler in `withRequest` aus, und jede Zeile des
 * Protokolls, die währenddessen entsteht, trägt sie.
 */
import * as v from 'valibot'
import type { Entry, MessageEntry, OutputOf, RequestEntry } from '../../shared/contract/define'
import { failureOf, ipcError } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { IpcEventLike, RouterIpc } from '../ports/app-shell'
import { checkOutgoing } from '../page/outgoing'
import type { Disposable } from '../ports/disposable'
import { disposeAll } from '../lifecycle'

/**
 * Die Handler eines Bereichs: je Anfrage und je Nachricht des Vertrags genau
 * einer, unter dem Namen des Eintrags; Ereignisse haben keinen. Fehlt einer,
 * scheitert der Übersetzer, ebenso bei einem Namen, den der Bereich nicht kennt.
 */
type AreaHandlers<C, Sender> = {
  [
    K in keyof C as C[K] extends RequestEntry<v.GenericSchema, unknown> | MessageEntry<v.GenericSchema> ? K : never
  ]: C[K] extends RequestEntry<infer In, infer Out>
    ? (input: v.InferOutput<In>, sender: Sender) => Out | Promise<Out>
    : C[K] extends MessageEntry<infer In>
      ? (input: v.InferOutput<In>, sender: Sender) => void | Promise<void>
      : never
}

export interface Router<Event extends IpcEventLike> {
  handle<E extends RequestEntry<v.GenericSchema, unknown>>(
    entry: E,
    handler: (input: v.InferOutput<E['input']>, sender: Event['sender']) => OutputOf<E> | Promise<OutputOf<E>>
  ): Disposable
  on<E extends MessageEntry<v.GenericSchema>>(
    entry: E,
    listener: (input: v.InferOutput<E['input']>, sender: Event['sender']) => void | Promise<void>
  ): Disposable
  /**
   * Meldet einen ganzen Bereich des Vertrags an: `router.area(contract.git, { watchBranch: … })`.
   * Anfragen gehen an `handle`, Nachrichten an `on`; der Abbau meldet alle ab.
   */
  area<C extends Readonly<Record<string, Entry>>>(contract: C, handlers: AreaHandlers<C, Event['sender']>): Disposable
}

/** Die Eingabe steht im einzigen Argument. Ohne Argument ist sie `undefined`. */
function checked<In extends v.GenericSchema>(channel: string, schema: In, args: unknown[]): v.InferOutput<In> {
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
    throw new Error(text.invalidInput(channel, issue))
  }
  return result.output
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
  /** Ein Handler für eine Nachricht ist gescheitert: Das Fenster, von dem sie kam, bekommt einen Hinweis. */
  onMessageFailed: (sender: Event['sender'], error: unknown) => void = () => {},
  /** Der Kontext der Vorgänge; ohne ihn tragen die Zeilen keine Kennung. */
  withRequest: WithRequest = (_id, run) => run()
): Router<Event> {
  function admit<In extends v.GenericSchema>(
    channel: string,
    schema: In,
    event: Event,
    args: unknown[]
  ): v.InferOutput<In> {
    if (!isAppFrame(event)) throw new Error(messages().failures.router.unknownSender(channel))
    return checked(channel, schema, args)
  }

  const router: Router<Event> = {
    area(contract, handlers) {
      // Die Handler hat der Übersetzer gegen den Bereich geprüft; hier nur noch nachschlagen.
      const byName = handlers as Record<string, (input: unknown, sender: Event['sender']) => void | Promise<void>>
      const routed = Object.entries(contract).flatMap(([name, entry]) => {
        if (entry.kind === 'event') return []
        const handler = byName[name]
        if (!handler) throw new Error(`Kein Handler für ${entry.channel}.`)
        return [{ entry, handler }]
      })
      // Eine Nachricht behält ihr `Promise`: Lehnt es ab, meldet `on` das wie sonst.
      const registered = routed.map(({ entry, handler }) =>
        entry.kind === 'request' ? router.handle(entry, handler) : router.on(entry, handler)
      )
      return disposeAll(registered, { error: log })
    },
    handle(entry, handler) {
      const { channel } = entry
      ipc.handle(channel, (event, ...args) => withRequest(requestId(), () => answer(event, args)))
      async function answer(event: Event, args: unknown[]) {
        let input
        try {
          input = admit(channel, entry.input, event, args)
        } catch (error) {
          log(`Anfrage ${channel}`, error)
          // Auch eine Ablehnung kommt mit Markierung an, als `unexpected`.
          throw ipcError(error)
        }
        let output
        try {
          output = await handler(input, event.sender)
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
      return { dispose: () => ipc.removeHandler(channel) }
    },
    on(entry, listener) {
      const { channel } = entry
      const receive = (event: Event, ...args: unknown[]): void => {
        let input
        try {
          input = admit(channel, entry.input, event, args)
        } catch (error) {
          // Eine Nachricht hat niemanden, der auf einen Fehler wartet.
          log(`Nachricht ${channel}`, error)
          return
        }
        // Eine Nachricht hat niemanden, der auf einen Fehler wartet: Wirft der Handler
        // oder lehnt er ab, protokolliert der Router und meldet es dem Fenster.
        // Das Protokoll wirft nicht (`diagnostics/logger.ts`); auch ein gescheiterter Hinweis steht darin (architecture/120).
        const failed = (error: unknown): void => {
          log(`Nachricht ${channel}`, error)
          try {
            onMessageFailed(event.sender, error)
          } catch (reporting) {
            log(`Hinweis ${channel}`, reporting)
          }
        }
        try {
          const result: unknown = listener(input, event.sender)
          if (result instanceof Promise) result.catch(failed)
        } catch (error) {
          failed(error)
        }
      }
      const tagged = (event: Event, ...args: unknown[]): void => withRequest(requestId(), () => receive(event, ...args))
      ipc.on(channel, tagged)
      return { dispose: () => ipc.removeListener(channel, tagged) }
    }
  }
  return router
}
