/**
 * Baustein „Plattform“: wählt die Umsetzung für das laufende System. Nur hier
 * steht `process.platform` im Hauptprozess.
 */
import { pathPlatformFor, type PathPlatform } from '../../../shared/path-containment'
import type { HostPlatform } from '../../ports/host-platform'
import { macPlatform } from './darwin'
import { linuxPlatform } from './linux'
import { windowsPlatform } from './win32'

/** Andere Systeme bekämen sonst still die Variante für macOS. */
export function platformFor(id: string): HostPlatform {
  if (id === 'win32') return windowsPlatform
  if (id === 'darwin') return macPlatform
  if (id === 'linux') return linuxPlatform
  throw new Error(`Minimap läuft nur unter macOS, Windows und Linux, nicht unter „${id}“.`)
}

export const platform: HostPlatform = platformFor(process.platform)

/** Wie das laufende System Pfade vergleicht (`folders.isInside`, Abgleich der Sessions). */
export const pathPlatform: PathPlatform = pathPlatformFor(process.platform)
