/**
 * Die Startzeit im Protokoll (performance/03): eine Zeile `start` mit den Abschnitten
 * ab Start des Hauptprozesses, jeder in Millisekunden. Nur beim ersten Fenster
 * eines Prozesses; nichts verlässt den Rechner.
 *
 * - `ready`: Electron meldet „bereit“.
 * - `window`: das erste Fenster ist erzeugt.
 * - `first-paint`: das erste Bild der Oberfläche (die Messung `measureStartup`).
 * - `usable`: die Oberfläche ist bedienbar (`stores/start-report.ts`).
 *
 * Die Oberfläche meldet ihre Zeiten als Zeitpunkte in Millisekunden seit 1970,
 * der Hauptprozess rechnet sie auf seine Zeitachse um. Das ist ein Wert pro Rechner
 * und genau genug für eine Zahl in Millisekunden.
 */
import type { StartReport } from '../../shared/contract/app'
import type { Logger } from '../ports/logger'

/** Die Uhr des Prozesses: Beginn und jetzt, beides in Millisekunden seit 1970. */
export interface StartClock {
  origin: number
  now(): number
}

export const processStartClock: StartClock = {
  origin: performance.timeOrigin,
  now: () => performance.timeOrigin + performance.now()
}

export function createStartReport(log: Pick<Logger, 'info'>, clock: StartClock) {
  const since = (at: number): number => Math.max(0, Math.round(at - clock.origin))
  let readyAt: number | undefined
  let windowAt: number | undefined
  /** Das erste Fenster; `undefined`, solange keines bekannt ist. Dann gilt die erste Meldung. */
  let firstPage: number | undefined
  let written = false

  return {
    /** Electron ist bereit. */
    ready(): void {
      readyAt = since(clock.now())
    },
    /** Das erste Fenster ist erzeugt; `pageId` ist seine Seite, soweit bekannt. */
    window(pageId?: number): void {
      windowAt = since(clock.now())
      firstPage = pageId
    },
    /** Die Oberfläche eines Fensters meldet ihre Zeitpunkte; nur die erste Meldung des ersten Fensters kommt ins Protokoll. */
    rendered(pageId: number, report: StartReport): void {
      if (written || readyAt === undefined || windowAt === undefined) return
      if (firstPage !== undefined && pageId !== firstPage) return
      written = true
      log.info('start', {
        ready: readyAt,
        window: windowAt,
        'first-paint': since(report.firstPaint),
        usable: since(report.usable)
      })
    }
  }
}

export type StartReporter = ReturnType<typeof createStartReport>
