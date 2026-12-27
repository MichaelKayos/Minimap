/**
 * Vertrag der Arbeitsstände (M15, Tickets 49 und 50): Liste, Anlegen, Lesen, Historie, Ändern
 * je Eintrag und Entwürfe im Projekt des Ordners dieses Fensters. Den Ordner bestimmt der
 * Hauptprozess, nie die Oberfläche; ebenso den Urheber: Ein Fenster schreibt als Nutzer.
 * Navigation und Editor folgen mit Ticket 53, die Entscheidung über Konflikte mit Ticket 55.
 * Abschnittsrechte und Freigaben (Ticket 51) ändert nur der Nutzer; ihre Oberfläche folgt mit 54.
 */
import * as v from 'valibot'
import {
  ACCESS_REASONS,
  accessStateSchema,
  grantSchema,
  sectionRightSchema,
  type AccessState,
  type Grant
} from '../work-contexts/access'
import {
  draftSchema,
  ENTRY_LIMITS,
  entryChangeSchema,
  entrySchema,
  historyItemSchema,
  type HistoryItem,
  type WorkContextDraftState
} from '../work-contexts/entries'
import {
  idSchema,
  revisionSchema,
  UNCLEAR_CAUSES,
  WORK_CONTEXT_ACCESS_REASONS,
  WORK_CONTEXT_LIMITS,
  workContextRevisionSchema,
  workContextSchema,
  workContextSummarySchema,
  type WorkContext,
  type WorkContextAccess,
  type WorkContextRevision,
  type WorkContextSummary
} from '../work-contexts/model'
import {
  sectionChangeSchema,
  sectionKeySchema,
  sectionNameSchema,
  structureSchema,
  type SectionLayout
} from '../work-contexts/structure'
import { templateSchema } from '../work-contexts/templates'
import { lifecycleActionSchema } from '../work-contexts/lifecycle'
import { linkViewSchema, newLinkSchema, type LinkView } from '../work-contexts/links'
import { relinkChoicesSchema, relinkTargetSchema, type RelinkChoices } from '../work-contexts/relink'
import { assignmentPathSchema, assignmentSchema, type Assignment } from '../work-contexts/assignments'
import {
  comparisonSchema,
  milestoneNameSchema,
  milestoneSchema,
  restoreSelectionSchema,
  type Comparison,
  type Milestone
} from '../work-contexts/history'
import { acceptInputSchema, contributionsSchema, type Contributions } from '../work-contexts/suggestions'
import {
  attachRequestSchema,
  sessionLinkSchema,
  sessionLinksSchema,
  type SessionLinks
} from '../work-contexts/session-links'
import { event, none, request, schemaOf } from './define'

/**
 * Der Stand, den die Zustandskanäle der Arbeitskontexte tragen (architecture/138): wann der Kern die Änderung bestätigt
 * hat, in Millisekunden seit 1970. Eine Ansicht, die danach gelesen hat, kennt ihn schon; vorher war es ein reines
 * Signal unter `command`.
 */
export const confirmedAt = { at: v.pipe(v.number(), v.integer(), v.minValue(0)) }

/** Ein Ergebnis für ein Fenster mit den Gründen des Bestands und der Prüfung; auch für Quellen (63). */
export function access<T>(value: v.GenericSchema<unknown, T>) {
  return schemaOf<WorkContextAccess<T>>()(
    v.union([
      v.object({ value }),
      v.object({ reason: v.picklist(WORK_CONTEXT_ACCESS_REASONS) }),
      v.object({ reason: v.literal('relink'), cause: v.picklist(UNCLEAR_CAUSES) }),
      v.object({ reason: v.literal('denied'), cause: v.picklist(ACCESS_REASONS) })
    ])
  )
}
const summaries = access<WorkContextSummary[]>(v.array(workContextSummarySchema))
const structure = access<SectionLayout[]>(structureSchema)
const one = access<WorkContext>(workContextSchema)
const title = v.pipe(v.string(), v.maxLength(WORK_CONTEXT_LIMITS.title))
const entries = v.pipe(v.array(entrySchema), v.maxLength(ENTRY_LIMITS.entries))
const changes = v.pipe(v.array(entryChangeSchema), v.maxLength(ENTRY_LIMITS.entries))
const conflictIds = v.pipe(v.array(idSchema), v.maxLength(ENTRY_LIMITS.entries))
const draft = v.object({
  id: idSchema,
  base: revisionSchema,
  operationId: idSchema,
  title: v.optional(title),
  titleBase: v.optional(revisionSchema),
  changes,
  /**
   * Der Sicherungsstand der Zeile, den das Fenster zuletzt kannte (P1-7); ohne ihn darf es keine Zeile geben.
   * Weicht er ab, sicherte inzwischen ein anderes Fenster: `stale` statt Überschreiben.
   */
  known: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0)))
})

export const workContexts = {
  /** Die Stände des Projekts; `relink`, wenn der Ordner erst manuell zuzuordnen ist. */
  list: request('work-contexts.list', { in: none, out: summaries, reads: true }),
  /** Legt einen Stand mit seiner ersten Revision an; dieselbe Vorgangs-ID legt nur einmal an. */
  create: request('work-contexts.create', {
    in: v.object({
      operationId: idSchema,
      title,
      entries,
      purpose: v.optional(v.literal('package')),
      template: v.optional(templateSchema)
    }),
    out: one
  }),
  /** Der bestätigte Inhalt mit offenen Konflikten. */
  read: request('work-contexts.read', { in: v.object({ id: idSchema }), out: one, reads: true }),
  revision: request('work-contexts.revision', {
    in: v.object({ id: idSchema, revision: revisionSchema }),
    out: access<WorkContextRevision>(workContextRevisionSchema),
    reads: true
  }),
  history: request('work-contexts.history', {
    in: v.object({ id: idSchema }),
    out: access<HistoryItem[]>(v.array(historyItemSchema)),
    reads: true
  }),
  /**
   * Ändert gegen die gelesene Revision (`base`) und führt je Eintrag zusammen; Widersprüche
   * bleiben als Konflikt. Mit `draftId` entfällt der bestätigte Entwurf in derselben Transaktion.
   */
  update: request('work-contexts.update', {
    in: v.object({
      id: idSchema,
      operationId: idSchema,
      base: revisionSchema,
      title: v.optional(title),
      titleBase: v.optional(revisionSchema),
      changes,
      draftId: v.optional(idSchema),
      /** Konflikte, die diese Änderung entscheidet, und abgelehnte, die sie wieder öffnet (55). */
      resolve: v.optional(conflictIds),
      reopen: v.optional(conflictIds)
    }),
    out: one
  }),
  drafts: request('work-contexts.drafts', {
    in: v.object({ id: idSchema }),
    out: access<WorkContextDraftState[]>(v.array(draftSchema)),
    reads: true
  }),
  saveDraft: request('work-contexts.save-draft', {
    in: v.object({ id: idSchema, draft }),
    out: access<WorkContextDraftState>(draftSchema)
  }),
  discardDraft: request('work-contexts.discard-draft', {
    in: v.object({ id: idSchema, draftId: idSchema }),
    out: access<true>(v.literal(true))
  }),
  /** Abschnittsrechte und alle Freigaben eines Stands, auch widerrufene (Ticket 51). */
  access: request('work-contexts.access', {
    in: v.object({ id: idSchema }),
    out: access<AccessState>(accessStateSchema),
    reads: true
  }),
  /** Setzt die Rechte eines Abschnitts; andere Abschnitte und andere Stände bleiben unverändert. */
  setSectionRight: request('work-contexts.set-section-right', {
    in: v.object({ id: idSchema, right: sectionRightSchema }),
    out: access<AccessState>(accessStateSchema)
  }),
  /**
   * Gibt einen Stand einer Session frei. Session, Anbieterinstanz, Agent und Konto bestimmt der
   * Hauptprozess; ohne nachgewiesene Identität `denied` mit `unclear-identity`.
   */
  grant: request('work-contexts.grant', {
    in: v.object({
      id: idSchema,
      session: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      scope: grantSchema.entries.scope,
      use: grantSchema.entries.use
    }),
    out: access<Grant>(grantSchema)
  }),
  /** Widerruft endgültig; auch offene Vorschauen und Sessions verlieren den Zugriff vor der nächsten Aktion. */
  revoke: request('work-contexts.revoke', {
    in: v.object({ id: idSchema, grantId: idSchema }),
    out: access<Grant>(grantSchema)
  }),
  /** Die Abschnitte eines Stands in ihrer Reihenfolge, mit Name, Sichtbarkeit und Grundkontext (Ticket 54). */
  structure: request('work-contexts.structure', { in: v.object({ id: idSchema }), out: structure, reads: true }),
  /** Umbenennen, Aus- und Einblenden, Grundkontext; Inhalt, Art und Rechte bleiben. */
  setSection: request('work-contexts.set-section', {
    in: v.object({ id: idSchema, change: sectionChangeSchema }),
    out: structure
  }),
  moveSection: request('work-contexts.move-section', {
    in: v.object({
      id: idSchema,
      section: sectionKeySchema,
      position: v.pipe(v.number(), v.safeInteger(), v.minValue(0))
    }),
    out: structure
  }),
  /** Ein eigener Abschnitt; er beginnt privat und ohne Automatik. */
  addSection: request('work-contexts.add-section', {
    in: v.object({ id: idSchema, name: sectionNameSchema }),
    out: structure
  }),
  /** Das Archiv des Projekts, nur für sich durchsuchbar; `list` zeigt die übrigen (Ticket 57). */
  archive: request('work-contexts.archive', { in: none, out: summaries, reads: true }),
  /** Pausieren, Fortsetzen, Abschließen, Archivieren, Wiederherstellen; ohne neue Revision. */
  setState: request('work-contexts.set-state', {
    in: v.object({ id: idSchema, action: lifecycleActionSchema }),
    out: one
  }),
  /** Die Verknüpfungen mit ihrem Zustand in der Arbeitskopie dieses Fensters. */
  links: request('work-contexts.links', {
    in: v.object({ id: idSchema }),
    out: access<LinkView[]>(v.array(linkViewSchema)),
    reads: true
  }),
  link: request('work-contexts.link', {
    in: v.object({ id: idSchema, link: newLinkSchema }),
    out: access<LinkView>(linkViewSchema)
  }),
  unlink: request('work-contexts.unlink', {
    in: v.object({ id: idSchema, linkId: idSchema }),
    out: access<true>(v.literal(true))
  }),
  /** Übernimmt die heutige Fassung einer geänderten Datei. */
  confirmLink: request('work-contexts.confirm-link', {
    in: v.object({ id: idSchema, linkId: idSchema }),
    out: access<LinkView>(linkViewSchema)
  }),
  /** Die Projekte zur Wahl, wenn der Ordner dieses Fensters unklar zugeordnet ist. */
  relinkChoices: request('work-contexts.relink-choices', {
    in: none,
    out: access<RelinkChoices>(relinkChoicesSchema),
    reads: true
  }),
  /** Bindet den Ordner ausdrücklich an ein bekanntes oder neues Projekt. */
  relink: request('work-contexts.relink', {
    in: v.object({ target: relinkTargetSchema }),
    out: access<true>(v.literal(true))
  }),
  /** Erst nach der bestätigten Transaktion: Zustand oder Verknüpfungen eines Stands haben sich geändert. */
  lifecycleChanged: event('work-contexts.lifecycle-changed', v.object({ id: idSchema, ...confirmedAt }), {
    role: 'state'
  }),
  /** Ein Ordner wurde neu zugeordnet: Listen neu laden. */
  relinked: event('work-contexts.relinked', v.object(confirmedAt), { role: 'state' }),
  /** Erst nach der bestätigten Transaktion: Die Struktur eines Stands hat sich geändert. */
  structureChanged: event('work-contexts.structure-changed', v.object({ id: idSchema, ...confirmedAt }), {
    role: 'state'
  }),
  /** Die Meilensteine eines Stands (Ticket 56), älteste Revision zuerst. */
  milestones: request('work-contexts.milestones', {
    in: v.object({ id: idSchema }),
    out: access<Milestone[]>(v.array(milestoneSchema)),
    reads: true
  }),
  /** Benennt eine Revision als Meilenstein oder benennt ihn um. */
  mark: request('work-contexts.mark', {
    in: v.object({ id: idSchema, revision: revisionSchema, name: milestoneNameSchema }),
    out: access<Milestone[]>(v.array(milestoneSchema))
  }),
  /** Zwei beliebige Fassungen samt Urheber und Zeitpunkt, nach den heutigen Rechten gefiltert. */
  compare: request('work-contexts.compare', {
    in: v.object({ id: idSchema, from: revisionSchema, to: revisionSchema }),
    out: access<Comparison>(comparisonSchema),
    reads: true
  }),
  /**
   * Bringt die gewählten Einträge (ohne Auswahl den ganzen Inhalt) auf die Fassung `from`, als neue
   * Revision auf der gesehenen `base`; seither geänderte Einträge werden zum Konflikt.
   */
  restore: request('work-contexts.restore', {
    in: v.object({
      id: idSchema,
      operationId: idSchema,
      base: revisionSchema,
      from: revisionSchema,
      selection: restoreSelectionSchema
    }),
    out: one
  }),
  /** Erst nach der bestätigten Transaktion: Die Meilensteine eines Stands haben sich geändert. */
  milestonesChanged: event('work-contexts.milestones-changed', v.object({ id: idSchema, ...confirmedAt }), {
    role: 'state'
  }),
  /** Erst nach der bestätigten Transaktion: Rechte oder Freigaben eines Stands haben sich geändert. */
  accessChanged: event('work-contexts.access-changed', v.object({ id: idSchema, ...confirmedAt }), { role: 'state' }),
  /**
   * Alle Zuordnungen von Ständen und Arbeitskopien des Projekts (Ticket 75), mit dem heutigen Zustand
   * der Arbeitskopie; Editor und Worktree-Ansicht lesen daraus ihre Richtung.
   */
  assignments: request('work-contexts.assignments', {
    in: none,
    out: access<Assignment[]>(v.array(assignmentSchema)),
    reads: true
  }),
  /** Ordnet einen Stand der Arbeitskopie unter `path` zu; der Hauptprozess bestimmt und prüft sie. */
  assign: request('work-contexts.assign', {
    in: v.object({ id: idSchema, path: assignmentPathSchema }),
    out: access<true>(v.literal(true))
  }),
  unassign: request('work-contexts.unassign', {
    in: v.object({ id: idSchema, checkoutId: idSchema }),
    out: access<true>(v.literal(true))
  }),
  /** Erst nach der bestätigten Transaktion: Zuordnungen des Projekts haben sich geändert. */
  assignmentsChanged: event('work-contexts.assignments-changed', v.object(confirmedAt), { role: 'state' }),
  /**
   * Sessions und Stände des Projekts mit Startort, heutiger Rolle, vorbereitetem Anhang und den
   * Verwendungen des Grundkontexts (Ticket 58); der Reiter „Sessions“ und der Chat lesen daraus.
   */
  sessions: request('work-contexts.sessions', {
    in: none,
    out: access<SessionLinks>(sessionLinksSchema),
    reads: true
  }),
  /**
   * Macht den Stand zum einzigen Schreibziel einer nativen Session dieses Ordners, mit oder ohne
   * vorbereiteten Anhang. Instanz und Konto bestimmt der Hauptprozess; übermittelt wird nichts.
   */
  attachSession: request('work-contexts.attach-session', {
    in: attachRequestSchema,
    out: access<true>(v.literal(true))
  }),
  /** Entfernt Anhang und Schreibziel; Startort und frühere Verwendungen bleiben. */
  detachSession: request('work-contexts.detach-session', {
    in: v.object({ session: sessionLinkSchema.entries.session }),
    out: access<true>(v.literal(true))
  }),
  /** Erst nach der bestätigten Transaktion: Beziehungen oder Verwendungen von Sessions haben sich geändert. */
  sessionsChanged: event('work-contexts.sessions-changed', v.object(confirmedAt), { role: 'state' }),
  /** Erst nach der bestätigten Transaktion: Ein Stand hat eine neue Revision. */
  changed: event('work-contexts.changed', v.object({ id: idSchema, revision: revisionSchema }), { role: 'state' }),
  /** Offene Vorschläge der Agenten und die Herkunft der heutigen Fassungen (Ticket 61); nur für den Nutzer. */
  contributions: request('work-contexts.contributions', {
    in: v.object({ id: idSchema }),
    out: access<Contributions>(contributionsSchema),
    reads: true
  }),
  /** Nimmt einen Vorschlag an, unverändert oder kombiniert; Basis, Zustand und Rechte werden erneut geprüft. */
  acceptSuggestion: request('work-contexts.accept-suggestion', {
    in: v.object({ id: idSchema, suggestionId: idSchema, ...acceptInputSchema.entries }),
    out: one
  }),
  /** Lehnt einen Vorschlag ab; der Inhalt bleibt unverändert. */
  rejectSuggestion: request('work-contexts.reject-suggestion', {
    in: v.object({ id: idSchema, suggestionId: idSchema }),
    out: access<true>(v.literal(true))
  }),
  /** Nimmt eine Ablehnung zurück. */
  reopenSuggestion: request('work-contexts.reopen-suggestion', {
    in: v.object({ id: idSchema, suggestionId: idSchema }),
    out: access<true>(v.literal(true))
  }),
  /** Erst nach der bestätigten Transaktion: Vorschläge eines Stands kamen hinzu oder wurden entschieden. */
  suggestionsChanged: event('work-contexts.suggestions-changed', v.object({ id: idSchema, ...confirmedAt }), {
    role: 'state'
  })
}
