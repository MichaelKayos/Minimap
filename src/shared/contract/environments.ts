/** Vertrag für den Bereich Umgebungen. */
import * as v from 'valibot'
import type { RecentEnvironment } from '../environment'
import { event, none, request, type } from './define'
import { filledPath } from './values'

export const environments = {
  /** Die zuletzt geöffneten Umgebungen, neueste zuerst. */
  recent: request('environments.recent', { in: none, out: type<RecentEnvironment[]>() }),
  /** Lässt einen Ordner wählen und öffnet ihn wie `open`. */
  choose: request('environments.choose', { in: none, out: type<void>() }),
  /**
   * Öffnet die Umgebung an diesem Pfad oder holt ihr Fenster nach vorn. Danach
   * schließt sich das fragende Fenster, außer es zeigt die Umgebung selbst.
   */
  open: request('environments.open', { in: filledPath, out: type<void>() }),
  /**
   * Wie `open`, aber das fragende Fenster bleibt offen (Umschalter der
   * Titelzeile, app-rahmen/29). Es fragt dabei nichts.
   */
  openBeside: request('environments.open-beside', { in: filledPath, out: type<void>() }),
  /** Wie `choose`, aber das fragende Fenster bleibt offen. */
  chooseBeside: request('environments.choose-beside', { in: none, out: type<void>() }),
  /**
   * Nimmt die Umgebung an diesem Pfad aus der Liste der zuletzt geöffneten.
   * Der Ordner und ein offenes Fenster bleiben.
   */
  forget: request('environments.forget', { in: filledPath, out: type<void>() }),
  /** Nimmt einen eben entfernten Eintrag mit seiner Zeit zurück („Rückgängig“). */
  restore: request('environments.restore', {
    // Nur der Pfad: Die Zeit kennt der Hauptprozess, er holt nur eben Entferntes zurück.
    in: v.object({ path: filledPath }),
    out: type<void>()
  }),
  /** Jede neue Liste der zuletzt geöffneten Umgebungen. */
  recentChanged: event('environments.recent-changed', type<RecentEnvironment[]>())
}
