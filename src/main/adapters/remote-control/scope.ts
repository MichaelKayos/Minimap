/** Was eine Anfrage vom Handy mitbringt, und wie sie antwortet; gemeinsam für Lesen (`reads.ts`) und Aufträge (`orders.ts`). */
import type { RemoteChat } from '../../ports/remote-control'
import type { pairing } from './identity'
import type { Outcomes } from './outcomes'

export type Devices = Awaited<ReturnType<typeof pairing>>
export type Finish = (status: number, data?: string | Buffer, kind?: string) => void
export interface RequestScope {
  token: string
  chat: RemoteChat
  devices: Devices
  finish: Finish
  patienceMs: number
  outcomes: Outcomes
  allowed(): boolean
}

/** Der Wert, oder nichts, wenn er nach `patienceMs` nicht da ist; die Arbeit läuft weiter. */
export async function soon<T>({ patienceMs }: RequestScope, work: Promise<T>): Promise<{ value: T } | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), patienceMs)
  })
  try {
    return await Promise.race([work.then((value) => ({ value })), late])
  } finally {
    clearTimeout(timer)
  }
}

/** Unterbrechen darf, wer Sessions starten oder laufende bedienen darf. */
export const mayInterrupt = ({ devices, token }: RequestScope) => devices.controls(token) || devices.starts(token)

/** Antwortet mit dem Gelesenen. Der Zugang kann während des Lesens enden: Dann geht nichts davon hinaus. */
export function reply({ allowed, finish }: RequestScope, value: unknown) {
  if (!allowed()) return finish(401)
  if (value === undefined) return finish(404)
  finish(200, JSON.stringify(value), 'application/json')
}
