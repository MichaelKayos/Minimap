/**
 * Baustein „Plattform“: wählt die Umsetzung für das laufende System. Nur hier
 * steht `process.platform` im Hauptprozess.
 */
import type { HostPlatform } from '../../ports/host-platform'
import { macPlatform } from './darwin'
import { windowsPlatform } from './win32'

/** Andere Systeme bekämen sonst still die Variante für macOS. */
export function platformFor(id: string): HostPlatform {
  if (id === 'win32') return windowsPlatform
  if (id === 'darwin') return macPlatform
  throw new Error(`Minimap läuft nur unter macOS und Windows, nicht unter „${id}“.`)
}

export const platform: HostPlatform = platformFor(process.platform)