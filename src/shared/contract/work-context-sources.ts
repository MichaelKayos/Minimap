/**
 * Vertrag der Wissensquellen (M15, Ticket 63; D12, D14, D33, D54). Die Oberfläche nennt nur die
 * Session ihres Fensters und die Quelle; Projekt, Instanz, Agent und Konto bestimmt der Hauptprozess.
 * Verknüpfen und Bestätigen übermitteln nichts: Erst der nächste gesendete Auftrag nimmt eine
 * bestätigte Auswahl mit, erst seine Annahme belegt die Fassung als verwendet.
 */
import * as v from 'valibot'
import { idSchema } from '../work-contexts/model'
import {
  sourceChoiceSchema,
  sourcePreviewSchema,
  sourceSelectionSchema,
  sourcesViewSchema,
  type SourcePreview,
  type SourcesView
} from '../work-contexts/sources'
import { event, request } from './define'
import { access, confirmedAt } from './work-contexts'

const session = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const source = v.object({ session, contextId: idSchema })
const done = access<true>(v.literal(true))

export const workContextSources = {
  /** Quellen, Verwendungen und wählbare Stände aller Projekte für eine Session dieses Fensters. */
  list: request('work-context-sources.list', {
    in: v.object({ session }),
    out: access<SourcesView>(sourcesViewSchema),
    reads: true
  }),
  /** Die heute lesbaren Abschnitte der maßgeblichen Fassung; vorausgewählt ist nichts. */
  preview: request('work-context-sources.preview', {
    in: source,
    out: access<SourcePreview>(sourcePreviewSchema),
    reads: true
  }),
  /** Verknüpft mit Vorbelegung nach Zustand: aktiv dynamisch, sonst fest (D33). */
  link: request('work-context-sources.link', { in: source, out: done }),
  choose: request('work-context-sources.choose', {
    in: v.object({ ...source.entries, choice: sourceChoiceSchema }),
    out: done
  }),
  /** Entfernt die Quelle und widerruft ihre Freigabe; Verwendungen bleiben belegt. */
  unlink: request('work-context-sources.unlink', { in: source, out: done }),
  revoke: request('work-context-sources.revoke', { in: source, out: done }),
  /** Bestätigt die gesehene Auswahl und gibt die Quelle für diese Session frei. */
  prepare: request('work-context-sources.prepare', {
    in: v.object({ ...source.entries, selection: sourceSelectionSchema }),
    out: done
  }),
  /** Erst nach der bestätigten Transaktion: Quellen oder Verwendungen einer Session haben sich geändert. */
  changed: event('work-context-sources.changed', v.object({ session, ...confirmedAt }), { role: 'state' })
}
