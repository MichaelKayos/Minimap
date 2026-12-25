/**
 * Zusammenbau der App: Aus den Bausteinen von außen (Plattform, Dateien, Wächter,
 * CLI, PTY, App-Daten, Fenster, Menüs, Aufzeichnung) und der Hülle (`ports/app-shell.ts`) entsteht
 * der Hauptprozess. `compose` importiert keinen Adapter (architecture/92): Die echten
 * Bausteine baut `app/host-parts.ts`; `main/index.ts` nimmt sie, der E2E-Einstieg
 * ersetzt einzelne davon, der Unit-Test alle. Kein anderes Modul holt sich ein
 * fertiges Plattform-Objekt.
 *
 * Gebaut wird in Phasen (`phases/`, prozesse-und-zusammenbau/03): Jede bekommt die Ergebnisse der früheren als
 * Parameter. Was erst später entsteht und doch gebraucht wird, steht mit seinem Grund in `phases/late-parts.ts`.
 *
 * Was der Zusammenbau anmeldet, gibt er beim Abbau wieder frei (architecture/64):
 * Routen, Ereignisse der Hülle, Rechte und die eigenen Zuhörer, dazu die
 * Zuhörer des Menüs, die Zeitgeber der Sessions und den PTY-Helfer (architecture/81).
 * Alles steht in einer Liste (`lifecycle.ts`, architecture/89); das Beenden der App
 * leitet seine Schritte daraus ab und endet mit dem Abbau. Die Reihenfolge der Phasen ist darum
 * auch die des Abbaus, rückwärts (`tests/unit/main/app/compose-abbau.test.ts`).
 */
import type { AppIpcEvent } from '../ipc/sender'
import type { AppShell } from '../ports/app-shell'
import { appEntry, prepareProcess } from './app-entry'
import type { AppParts } from './app-parts'
import { startHeadless, type HeadlessRun } from './headless'
import { composeBase } from './phases/base'
import { lateParts } from './phases/late-parts'
import { composeProviderPhase } from './phases/providers'
import { composeSurface } from './phases/surface'
import { composeWindowPhase } from './phases/windows'
import { composeWorkPhase } from './phases/work'
import type { StartFailure } from './start-failure'

export const { compose, composeHeadless } = appEntry(build)

function build(parts: AppParts, shell: AppShell<AppIpcEvent>, failure: StartFailure, headless?: HeadlessRun) {
  const setup = prepareProcess(parts, shell, failure, headless)
  if (setup.locked) return setup.lifecycle
  const start = { parts, shell, failure, headless, late: lateParts() }
  const base = composeBase(start, setup)
  const core = composeProviderPhase(start, base)
  const window = composeWindowPhase(start, base, core)
  const work = composeWorkPhase(start, base, core, window)
  if (headless && base.local) {
    const { language, log } = base
    const { boardConfig, scopeOf, board } = core
    const { claudeStatus, sessions, gitService, autopilot } = work
    const context = { shell, language, claudeStatus, boardConfig, files: parts.files, log, scopeOf }
    startHeadless(headless, base.local, context, { sessions, worktrees: gitService.headless, board, autopilot })
    return setup.lifecycle
  }
  composeSurface(start, base, core, window, work)
  return setup.lifecycle
}
