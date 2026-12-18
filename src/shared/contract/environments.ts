/** Vertrag für den Bereich Umgebungen. */
import * as v from 'valibot'
import type { RecentEnvironment } from '../environment'
import { event, none, nothing, request, schemaOf } from './define'
import { filledPath, requestId } from './values'

const recentEnvironments = schemaOf<RecentEnvironment[]>()(
  v.array(
    v.object({
      name: v.string(),
      path: v.string(),
      openedAt: v.number(),
      missing: v.exactOptional(v.literal(true))
    })
  )
)

export const environments = {
  /** Die Startseite darf ein Projekt aus der Liste oder über den Ordnerdialog wählen. */
  transferDraft: request('environments.transfer-draft', {
    in: v.strictObject({
      path: v.nullable(filledPath),
      keepOpen: v.exactOptional(v.literal(true)),
      text: v.pipe(
        v.string(),
        v.maxLength(100000),
        v.check((value) => value.trim().length > 0)
      )
    }),
    out: v.picklist(['accepted', 'busy', 'unavailable', 'cancelled'])
  }),
  /** Signal ohne Auftrag. Auch ein gerade erst geladenes Ziel fragt einmal von sich aus nach. */
  draftAvailable: event('environments.draft-available', nothing),
  takeDraft: request('environments.take-draft', {
    in: none,
    out: v.nullable(v.object({ requestId, text: v.string() }))
  }),
  answerDraft: request('environments.answer-draft', {
    in: v.strictObject({ requestId, accepted: v.boolean() }),
    out: v.boolean()
  }),
  /** Die zuletzt geöffneten Umgebungen, neueste zuerst. */
  recent: request('environments.recent', { in: none, out: recentEnvironments, reads: true }),
  /** Lässt einen Ordner wählen und öffnet ihn wie `open`. */
  choose: request('environments.choose', { in: none, out: nothing, reads: true }),
  /**
   * Öffnet die Umgebung an diesem Pfad oder holt ihr Fenster nach vorn. Danach
   * schließt sich das fragende Fenster, außer es zeigt die Umgebung selbst.
   */
  open: request('environments.open', { in: filledPath, out: nothing, reads: true }),
  /**
   * Wie `open`, aber das fragende Fenster bleibt offen (Umschalter der
   * Titelzeile, app-rahmen/29). Es fragt dabei nichts.
   */
  openBeside: request('environments.open-beside', { in: filledPath, out: nothing, reads: true }),
  /** Wie `choose`, aber das fragende Fenster bleibt offen. */
  chooseBeside: request('environments.choose-beside', { in: none, out: nothing, reads: true }),
  /**
   * Nimmt die Umgebung an diesem Pfad aus der Liste der zuletzt geöffneten.
   * Der Ordner und ein offenes Fenster bleiben.
   */
  forget: request('environments.forget', { in: filledPath, out: nothing }),
  /** Nimmt einen eben entfernten Eintrag mit seiner Zeit zurück („Rückgängig“). */
  restore: request('environments.restore', {
    // Nur der Pfad: Die Zeit kennt der Hauptprozess, er holt nur eben Entferntes zurück.
    in: v.object({ path: filledPath }),
    out: nothing
  }),
  /** Jede neue Liste der zuletzt geöffneten Umgebungen. */
  recentChanged: event('environments.recent-changed', recentEnvironments)
}
