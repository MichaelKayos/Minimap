/**
 * Die Clientseite im Erweiterungs-Host-Prozess (architecture/115, ADR 0024):
 * wartet auf die Übergabe des Kerns, eine Nachricht mit seiner Seite des
 * Kanalpaars und dem Build, und verbindet sich darüber mit `connectFrames`.
 * Den Elternport bekommt sie vom Einstieg (`./index.ts`); nur der kennt
 * `process.parentPort`.
 */
import * as v from 'valibot'
import { connectFrames, type FrameConnectResult } from '../shared/contract/frame-transport'
import { hostHandoverSchema, portStream, type MessagePortLike } from '../shared/contract/message-port'

/** Der Elternport eines `utilityProcess` (`process.parentPort`), so weit der Host ihn braucht. */
export interface ParentPortLike {
  once(event: 'message', listener: (event: { data: unknown; ports: readonly MessagePortLike[] }) => void): unknown
}

/** Verbindet mit dem Kern, sobald er übergibt; eine Übergabe ohne Port oder Build endet mit `invalid-frame`. */
export function connectToCore(parent: ParentPortLike): Promise<FrameConnectResult> {
  return new Promise((resolve) => {
    parent.once('message', ({ data, ports }) => {
      const [port] = ports
      const handover = v.safeParse(hostHandoverSchema, data)
      if (!port || !handover.success) {
        port?.close()
        resolve({ reason: 'invalid-frame' })
        return
      }
      resolve(connectFrames(portStream(port), { build: handover.output.build }))
    })
  })
}
