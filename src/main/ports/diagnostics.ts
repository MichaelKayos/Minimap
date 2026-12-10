/**
 * Port „Aufzeichnung“ (technik/169): eine Performance-Aufzeichnung über
 * „Hilfe → Aufzeichnung starten“. Umgesetzt in `adapters/electron/diagnostics.ts`.
 */
import type { PlatformId } from './host-platform'

export interface Diagnostics {
  /** Der Ordner der Absturzberichte von Chromium (technik/183). */
  crashFolder(): string
  /** Schaltet die Absturzberichte ein, nur lokal, ohne Ziel zum Hochladen; vor `ready`. */
  startCrashReports(): void
  /** Der Ordner der Aufzeichnungen. */
  diagnosticFolder(): string
  /** Läuft gerade eine Aufzeichnung? */
  diagnosticsRecording(): boolean
  startDiagnostics(host: PlatformId): Promise<void>
  stopDiagnostics(): Promise<void>
  /**
   * Ein Schritt beim Beenden der App (`app/quit-flow.ts`): Läuft eine
   * Aufzeichnung, wird sie gespeichert. Ohne Aufzeichnung `undefined`.
   */
  finishDiagnostics(): Promise<void> | undefined
}
