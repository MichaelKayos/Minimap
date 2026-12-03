/** Leitet die Aufrufe der Oberfläche aus dem Vertrag ab. */
import type { GenericSchema } from 'valibot'
import { ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  ApiOf,
  EventEntry,
  MessageEntry,
  RequestEntry
} from '../shared/contract/define'

type Entry = RequestEntry<GenericSchema, unknown> | MessageEntry<GenericSchema> | EventEntry<unknown>

/** Ein Bereich des Vertrags als Objekt für `window.minimap`. */
export function apiOf<C extends Record<string, Entry>>(contract: C): ApiOf<C> {
  const api: Record<string, unknown> = {}
  for (const [name, entry] of Object.entries(contract)) {
    const { channel } = entry
    switch (entry.kind) {
      case 'request':
        api[name] = (...input: unknown[]) => ipcRenderer.invoke(channel, ...input)
        break
      case 'message':
        api[name] = (...input: unknown[]) => ipcRenderer.send(channel, ...input)
        break
      case 'event':
        api[`on${name[0]?.toUpperCase()}${name.slice(1)}`] = (listener: (value: unknown) => void) => {
          const handler = (_event: IpcRendererEvent, value: unknown): void => listener(value)
          ipcRenderer.on(channel, handler)
          return () => ipcRenderer.removeListener(channel, handler)
        }
        break
    }
  }
  return api as ApiOf<C>
}
