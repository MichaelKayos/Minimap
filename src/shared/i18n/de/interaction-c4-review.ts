/** Prüfung einer Architekturansicht und Auftrag an die Session (agent-driven-interactions/52). */
import type { EvidenceState } from '../../interactions/c4/evidence'
import type { C4FindingKind } from '../../interactions/c4/findings'
import type { INTERACTION_REASONS } from '../../interactions/reasons'

export const interactionC4Review = {
  open: 'Prüfung',
  loading: 'Wird geprüft …',
  count: (count: number) => (count === 1 ? '1 Hinweis' : `${count} Hinweise`),
  revisions: (model: string, copy: string | undefined) =>
    copy === undefined
      ? `Modell ${model.slice(0, 9)} · ohne Kopie`
      : `Modell ${model.slice(0, 9)} · Kopie ${copy.slice(0, 9)}`,
  revision: (revision: string) => `Stand ${revision.slice(0, 9)}`,
  evidenceHeading: 'Belege',
  findingsHeading: 'Hinweise',
  view: 'Sicht',
  evidence: {
    evidenced: 'Belegt',
    assumption: 'Annahme',
    unchecked: 'Ungeprüft',
    missing: 'Beleg fehlt',
    stale: 'Beleg veraltet'
  } satisfies Record<EvidenceState, string>,
  kinds: {
    assumption: 'Quelle fehlt',
    missing_evidence: 'Beleg fehlt',
    stale_evidence: 'Beleg veraltet',
    unchecked_path: 'Pfad ungeprüft',
    unused_element: 'In keiner Sicht',
    hidden_relation: 'Beziehung nirgends gezeigt',
    vague_action: 'Aktion unklar',
    large_view: 'Sicht zu groß',
    relation_cycle: 'Zyklus'
  } satisfies Record<C4FindingKind, string>,
  reach: 'Erreichbarkeit laut Modell',
  downstream: 'Erreicht',
  upstream: 'Erreicht von',
  none: 'Keine',
  steps: (count: number) => (count === 1 ? '1 Schritt' : `${count} Schritte`),
  note: 'Anmerkung',
  orderText: 'Auftrag',
  prepare: 'Auftrag prüfen',
  previewTitle: 'Auftrag prüfen',
  orderView: (title: string) => `Sicht ${title}`,
  orderVersion: (version: number, revision: string) => `Version ${version} · Stand ${revision.slice(0, 9)}`,
  toSession: 'An die Session dieser Seite',
  send: 'Auftrag senden',
  cancel: 'Abbrechen',
  status: { sent: 'Gesendet', repeated: 'Schon gesendet' },
  failed: {
    invalid_input: 'Auswahl ungültig',
    conflict: 'Neuere Version',
    closed: 'Seite geschlossen',
    expired: 'Seite abgelaufen',
    unauthorized: 'Nicht erlaubt',
    unsupported: 'Nicht verfügbar',
    unavailable: 'Nicht verfügbar'
  } satisfies Partial<Record<(typeof INTERACTION_REASONS)[number], string>>,
  failedOther: 'Nicht gesendet'
}

export type InteractionC4ReviewMessages = typeof interactionC4Review
