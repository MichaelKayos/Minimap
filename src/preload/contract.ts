/** Leitet Aufrufe der Oberfläche aus dem Vertrag ab. */
import type { GenericSchema } from 'valibot'
import { ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  EventEntry,
  InputOf,
  OutputOf,
  RequestEntry,
  ValueOf
} from '../shared/contract/define'

/** Ohne Eingabe ohne Argument. */
type Arguments<E> = undefined extends InputOf<E> ? [] : [input: InputOf<E>]

export function invoker<E extends RequestEntry<GenericSchema, unknown>>(
  entry: E
): (...input: Arguments<E>) => Promise<OutputOf<E>> {
  return (...input) => ipcRenderer.invoke(entry.channel, ...input)
}

/** Meldet jedes Ereignis. Gibt eine Funktion zum Abmelden zurück. */
export function listener<E extends EventEntry<unknown>>(
  entry: E
): (listener: (value: ValueOf<E>) => void) => () => void {
  return (listener) => {
    const handler = (_event: IpcRendererEvent, value: ValueOf<E>): void => listener(value)
    ipcRenderer.on(entry.channel, handler)
    return () => ipcRenderer.removeListener(entry.channel, handler)
  }
}
