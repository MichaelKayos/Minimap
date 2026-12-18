/**
 * Der echte Erweiterungs-Host (`runHost`, erweiterungen/12) an einem Ende eines MessagePorts, für Rundläufe mit dem
 * echten Kern in einem Test (erweiterungen/16). Die Bündel kommen als Module aus dem Test statt als Code: `load`
 * gibt je Haupt-Teil das Modul unter seinem `code`.
 */
import { connectFrames } from '@src/shared/contract/frame-transport'
import { portStream } from '@src/shared/contract/message-port'
import { runHost } from '@src/extension-host/run'
import type { NodePortMain } from './node-port'

/** Verbindet über `port` mit dem Kern und startet die Haupt-Teile, die er schickt, aus `modules`. */
export async function hostOver(port: NodePortMain, build: string, modules: Readonly<Record<string, unknown>>) {
  const connected = await connectFrames(portStream(port), { build })
  if ('reason' in connected) throw new Error(connected.reason)
  return runHost(connected, async ({ code }) => ({ default: modules[code] }))
}
