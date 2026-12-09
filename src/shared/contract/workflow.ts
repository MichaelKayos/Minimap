/** Vertrag für den Bereich Workflow-Board (.scratch/workflow-board/specs/ai-workflow.md). */
import * as v from 'valibot'
import { BACKLOG_SECTIONS, type BacklogSection } from '../workflow/backlog'
import { isEpicId, MAX_COLUMN_TITLE, MAX_COLUMNS, MAX_EPIC_DESCRIPTION, MAX_EPIC_TITLE, MAX_EPICS, MAX_PROMPT_TEMPLATE } from '../workflow/config'
import {
  columnColors,
  manualStatuses,
  MAX_TICKET_IMAGE_BYTES,
  MAX_TICKET_IMAGES,
  ticketImageTypes,
  triageStatuses,
  type BoardPreferences,
  type CreateResult,
  type EpicAssignment,
  type TicketImageFile,
  type WorkflowConfigState,
  type FeatureEditResult,
  type SunsetResult,
  type RootProblem,
  type TicketChange,
  type TicketWriteResult,
  type WorkflowConfig,
  type WorkflowSnapshot
} from '../workflow/model'
import {
  isTemplateId,
  MAX_TEMPLATE_DESCRIPTION,
  MAX_TEMPLATE_ID,
  MAX_TEMPLATE_NAME,
  MAX_TEMPLATE_PROMPT,
  templateEntries,
  type SeedEntry,
  type TemplateContent,
  type TemplateDeleteResult,
  type TemplateLists,
  type TemplateWriteResult
} from '../workflow/templates'
import { event, message, none, request, type } from './define'
import { filledPath, MAX_NAME, path, sessionId } from './values'

/** So viele Referenzen schickt die Oberfläche höchstens auf einmal. */
const MAX_REFERENCE_PATHS = 200
/** So viele Features ordnet die Oberfläche höchstens auf einmal einem Epic zu. */
const MAX_ASSIGNED_FEATURES = 1_000

const columnId = v.pipe(v.string(), v.maxLength(40))
const epicId = v.pipe(v.string(), v.check((id) => isEpicId(id)))
/** Die Zeile `epic:` einer `spec.md`: eine ID, oder leer für „kein Epic“. */
const epicOrNone = v.union([v.literal(''), epicId])
const text = (max: number): v.GenericSchema<string> => v.pipe(v.string(), v.maxLength(max))

const config: v.GenericSchema<WorkflowConfig> = v.object({
  root: path,
  columns: v.pipe(
    v.array(v.object({ id: columnId, title: text(MAX_COLUMN_TITLE), color: v.picklist(columnColors) })),
    v.maxLength(MAX_COLUMNS)
  ),
  mapping: v.object(Object.fromEntries(triageStatuses.map((status) => [status, columnId])) as Record<(typeof triageStatuses)[number], typeof columnId>),
  fallback: columnId,
  sessionTarget: columnId,
  prompt: text(MAX_PROMPT_TEMPLATE),
  ticketSession: v.boolean(),
  featureSession: v.boolean(),
  featurePrompt: text(MAX_PROMPT_TEMPLATE),
  boardPrompt: text(MAX_PROMPT_TEMPLATE),
  /** Dieselben Grenzen wie `normalizeConfig`, damit jede gelesene Konfiguration auch gespeichert werden kann. */
  epics: v.pipe(
    v.array(v.object({
      id: epicId,
      title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_EPIC_TITLE)),
      description: text(MAX_EPIC_DESCRIPTION)
    })),
    v.maxLength(MAX_EPICS)
  )
})

const index = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10_000))
/** Wie die Datei es nennt; kann leer sein. */
const criterionLabel = v.pipe(v.string(), v.maxLength(5_000))

const change: v.GenericSchema<TicketChange> = v.variant('kind', [
  v.object({ kind: v.literal('stage'), stage: columnId }),
  v.object({ kind: v.literal('criterion'), index, label: criterionLabel, checked: v.boolean() }),
  v.object({ kind: v.literal('addCriterion'), label: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(500)) }),
  v.object({ kind: v.literal('removeCriterion'), index, label: criterionLabel }),
  v.object({ kind: v.literal('resolve') }),
  v.object({ kind: v.literal('reopen') }),
  v.object({ kind: v.literal('archive') }),
  v.object({ kind: v.literal('restore') }),
  v.object({ kind: v.literal('addReference'), path: filledPath }),
  v.object({ kind: v.literal('removeReference'), path: filledPath }),
  v.object({ kind: v.literal('linkSession'), sessionId, stage: v.optional(columnId) }),
  v.object({ kind: v.literal('status'), status: v.picklist(manualStatuses) })
])

/** Ein Bild für ein neues Bug-Ticket: Typ und Bytes, je höchstens `MAX_TICKET_IMAGE_BYTES`. */
const image = v.object({
  type: v.picklist(ticketImageTypes),
  data: v.pipe(
    v.instance(Uint8Array),
    v.check((data) => data.byteLength > 0 && data.byteLength <= MAX_TICKET_IMAGE_BYTES)
  )
})

/** Das Kennzeichen eines gelesenen Stands von `.minimap/workflow.json`. */
const configHash = text(128)

/** Eine Session-Vorlage: ID (Dateiname), Ort und Inhalt (session-templates/03). */
const templateId = v.pipe(v.string(), v.maxLength(MAX_TEMPLATE_ID), v.check(isTemplateId))
const templateOrigin = v.picklist(['repo', 'local'])
const templateEntryList = v.pipe(v.array(v.picklist(templateEntries)), v.maxLength(templateEntries.length))
const templateContent: v.GenericSchema<TemplateContent> = v.object({
  name: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_TEMPLATE_NAME)),
  description: text(MAX_TEMPLATE_DESCRIPTION),
  entries: templateEntryList,
  defaults: templateEntryList,
  /** Fehlt: `sessionTarget` der Konfiguration; `''`: Das Ticket bleibt stehen. */
  target: v.optional(columnId),
  prompt: text(MAX_TEMPLATE_PROMPT)
})

/** Eine Session, die mit einem Ticket verknüpft werden soll; `stage`: die Spalte, in die es dabei wechselt. */
export interface PendingLink {
  sessionId: string
  path: string
  stage?: string | undefined
}

export type SaveConfigResult =
  | { kind: 'saved'; state: WorkflowConfigState }
  | { kind: 'invalid'; problem: RootProblem }
  /**
   * `.minimap/workflow.json` hat sich seit dem gelesenen Stand geändert, ist
   * entstanden oder verschwunden. Nichts ist geschrieben; `state` ist der neue Stand.
   */
  | { kind: 'changed'; state: WorkflowConfigState }
  | { kind: 'failed'; message: string }

/** Ergebnis von „Im Repository speichern“. */
type StoreInRepoResult =
  | { kind: 'saved'; state: WorkflowConfigState }
  /** Es gibt `.minimap/workflow.json` schon; sie bleibt, wie sie ist. */
  | { kind: 'exists'; state: WorkflowConfigState }
  /** `.scratch` führt über einen Verweis aus dem Ordner hinaus. */
  | { kind: 'refused' }
  | { kind: 'failed'; message: string }

export const workflow = {
  /**
   * Das Fenster zeigt den Workflow seiner Umgebung. Der Stand kommt über
   * `snapshot`, danach bei jeder Änderung im Basisordner. Dort vorher anmelden.
   * Scheitert das Lesen der Konfiguration, lehnt die Anfrage ab; kein Stand kommt.
   */
  show: request('workflow.show', { in: none, out: type<void>() }),
  snapshot: event('workflow.snapshot', type<WorkflowSnapshot>()),
  /**
   * Die Einstellungen der Umgebung dieses Fensters und woher sie kommen:
   * `.minimap/workflow.json` im Ordner (`repo`) oder die lokale (workflow-board/41).
   */
  config: request('workflow.config', { in: none, out: type<WorkflowConfigState>() }),
  /**
   * Speichert sie, wenn der Basisordner taugt; sonst kommt der Grund. Kommt
   * die Konfiguration aus dem Repository, schreibt die App die Datei, aber nur,
   * wenn sie noch den Stand `hash` hat (den aus `WorkflowConfigState`).
   */
  saveConfig: request('workflow.save-config', {
    in: v.object({ config, hash: v.optional(configHash) }),
    out: type<SaveConfigResult>()
  }),
  /** Legt `.minimap/workflow.json` aus der lokalen Konfiguration an. Eine vorhandene bleibt. */
  storeConfigInRepo: request('workflow.store-config-in-repo', { in: none, out: type<StoreInRepoResult>() }),
  /** Die Einstellungen haben sich geändert: aus einem anderen Fenster derselben Umgebung oder in `.minimap/workflow.json`. */
  configChanged: event('workflow.config-changed', type<WorkflowConfigState>()),
  /**
   * „Nur offene“, Board oder Liste und die letzte Wahl „Danach gleich eine
   * Session starten“ je Dialog: gilt für alle Boards, gemerkt in den
   * Einstellungen des Nutzers.
   */
  preferences: request('workflow.preferences', { in: none, out: type<BoardPreferences>() }),
  setPreferences: message('workflow.set-preferences', {
    in: v.partial(v.object({
      openOnly: v.boolean(),
      layout: v.picklist(['board', 'list']),
      ticketSession: v.boolean(),
      bugSession: v.boolean()
    }))
  }),
  /** Die Wahl hat sich geändert, auch in einem anderen Fenster. */
  preferencesChanged: event('workflow.preferences-changed', type<BoardPreferences>()),
  /**
   * Die eingeklappten Abschnitte des Feature Backlogs je Umgebung (workflow-board/49,
   * Entscheidung 5), gemerkt in den Einstellungen des Nutzers (technik/144); leer, solange nichts gewählt ist.
   */
  backlogCollapsed: request('workflow.backlog-collapsed', { in: none, out: type<Record<string, BacklogSection[]>>() }),
  /** Der Nutzer hat in dieser Umgebung einen Abschnitt des Feature Backlogs auf- oder zugeklappt. */
  setBacklogCollapsed: message('workflow.set-backlog-collapsed', {
    in: v.strictObject({
      environment: v.pipe(v.string(), v.minLength(1), v.maxLength(1000)),
      sections: v.pipe(v.array(v.picklist(BACKLOG_SECTIONS)), v.maxLength(BACKLOG_SECTIONS.length))
    })
  }),
  /** Prüft einen Basisordner, ohne zu speichern. `null`: taugt. */
  checkRoot: request('workflow.check-root', { in: path, out: type<RootProblem | null>() }),
  /** Ändert ein Ticket, wenn die Datei noch den Stand `hash` hat. */
  update: request('workflow.update', {
    in: v.object({ path: filledPath, hash: text(128), change }),
    out: type<TicketWriteResult>()
  }),
  createTicket: request('workflow.create-ticket', {
    in: v.object({
      feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(200)),
      type: v.pipe(v.string(), v.regex(/^[a-z][a-z-]{0,30}$/)),
      description: text(5_000),
      /** Die Angaben eines Bugs: je ein Abschnitt im Ticket, dazu Kriterien für die Behebung. */
      bug: v.optional(v.object({ actual: text(5_000), expected: text(5_000), steps: text(5_000) })),
      /** Nur mit `bug`: Bilder für „Was passiert“, etwa Screenshots (workflow-board/42). */
      images: v.optional(v.pipe(v.array(image), v.maxLength(MAX_TICKET_IMAGES)))
    }),
    out: type<CreateResult>()
  }),
  /**
   * Ein Bild, das ein Ticket verlinkt, für die Details: `src` wie im Markdown,
   * relativ zum Ordner des Tickets (`assets/03-x-1.png`).
   */
  ticketImage: request('workflow.ticket-image', {
    in: v.object({ ticket: filledPath, src: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1_000)) }),
    out: type<TicketImageFile>()
  }),
  /** `complete`: Einen vorhandenen Ordner nur um Fehlendes ergänzen. */
  createFeature: request('workflow.create-feature', {
    in: v.object({
      slug: v.pipe(v.string(), v.maxLength(60)),
      title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_NAME)),
      description: text(2_000),
      complete: v.optional(v.boolean()),
      /** Ersetzt für dieses Feature die Einstellung `featureSession`: das Ticket „Erstes Konzept“ und eine Session dazu. */
      startSession: v.optional(v.boolean()),
      /** Das Epic des neuen Features: kommt als `epic:` in die `spec.md` (workflow-board/50). */
      epic: v.optional(epicId)
    }),
    out: type<CreateResult>()
  }),
  /** Name und Beschreibung eines Features in `spec.md`, wenn sie noch den Stand `hash` hat. */
  editFeature: request('workflow.edit-feature', {
    in: v.object({
      feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      hash: text(128),
      title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_NAME)),
      description: text(2_000),
      /** Fehlt: `epic:` bleibt, wie es ist; leer entfernt die Zeile (workflow-board/50). */
      epic: v.optional(epicOrNone)
    }),
    out: type<FeatureEditResult>()
  }),
  /**
   * Setzt `epic:` in der `spec.md` von Features (`epic` leer: entfernt es) und
   * sonst nichts, je Feature nur über den gelesenen Stand `hash`. Das Ergebnis
   * sagt je Feature, was geschah (workflow-board/50).
   */
  assignEpic: request('workflow.assign-epic', {
    in: v.object({
      epic: epicOrNone,
      features: v.pipe(
        v.array(v.object({ feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)), hash: text(128) })),
        v.maxLength(MAX_ASSIGNED_FEATURES)
      )
    }),
    out: type<EpicAssignment[]>()
  }),
  /**
   * Stellt ein Feature ein (`reason`, auch leer) oder belebt es wieder (ohne):
   * Offene Tickets werden dabei `wontfix` und merken ihren Status in
   * `sunset_from`, `spec.md` bekommt den Status. Beim Wiederbeleben setzt
   * `restoreTickets` diese Tickets auf ihren Status zurück.
   */
  sunsetFeature: request('workflow.sunset-feature', {
    in: v.object({
      feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      reason: v.optional(text(500)),
      restoreTickets: v.optional(v.boolean())
    }),
    out: type<SunsetResult>()
  }),
  /**
   * Verknüpfungen von Sessions mit Tickets, die nach dem Start scheiterten.
   * Der Hauptprozess hält sie je Umgebung, bis sie gelingen oder verworfen
   * werden: So überstehen sie ein Neuladen des Fensters und gelten in allen
   * Fenstern der Umgebung (nicht über einen Neustart der App).
   */
  pendingLinks: request('workflow.pending-links', { in: none, out: type<PendingLink[]>() }),
  rememberLink: message('workflow.remember-link', {
    in: v.object({ sessionId, path: filledPath, stage: v.optional(columnId) })
  }),
  forgetLink: message('workflow.forget-link', { in: v.object({ sessionId }) }),
  /** Die gescheiterten Verknüpfungen haben sich geändert, auch aus einem anderen Fenster. */
  pendingLinksChanged: event('workflow.pending-links-changed', type<PendingLink[]>()),
  /**
   * Die Session-Vorlagen der Umgebung dieses Fensters: aus `.minimap/templates/`
   * und aus `templates/` im Benutzerdatenordner, noch nicht zusammengeführt
   * (`mergeTemplates`). Danach kommen Änderungen über `templatesChanged`;
   * beobachtet wird ab `show`.
   */
  templates: request('workflow.templates', { in: none, out: type<TemplateLists>() }),
  /** Die Vorlagen haben sich geändert: von außen, aus einem anderen Fenster oder durch eigenes Schreiben. */
  templatesChanged: event('workflow.templates-changed', type<TemplateLists>()),
  /**
   * Schreibt eine Vorlage nach `<id>.md` im Repository (`repo`) oder lokal.
   * `hash`: `null` legt nur an und überschreibt nie; ein Kennzeichen schreibt nur
   * über diesen gelesenen Stand; ohne wird ersetzt.
   */
  saveTemplate: request('workflow.save-template', {
    in: v.object({ origin: templateOrigin, id: templateId, template: templateContent, hash: v.optional(v.nullable(text(128))) }),
    out: type<TemplateWriteResult>()
  }),
  /** Löscht eine Vorlage; mit `hash` nur, wenn die Datei noch diesen Stand hat. */
  deleteTemplate: request('workflow.delete-template', {
    in: v.object({ origin: templateOrigin, id: templateId, hash: v.optional(text(128)) }),
    out: type<TemplateDeleteResult>()
  }),
  /**
   * Der eingebaute Satz (`builtinTemplates`, mit den alten Prompts der
   * Konfiguration) als Dateien: `plan` sagt nur, was `seed` täte, und schreibt
   * nichts; `seed` legt an, was es noch nicht gibt, überschreibt nie und
   * schreibt nicht durch Verweise aus dem Ordner hinaus. Je Vorlage `create`
   * oder `skip` mit Grund (`SeedEntry`). Danach kommt `templatesChanged`.
   */
  planTemplates: request('workflow.plan-templates', { in: v.object({ origin: templateOrigin }), out: type<SeedEntry[]>() }),
  seedTemplates: request('workflow.seed-templates', { in: v.object({ origin: templateOrigin }), out: type<SeedEntry[]>() }),
  /** Gibt es diese Dateien? Für Referenzen, deren Datei fehlt. */
  existing: request('workflow.existing', {
    in: v.pipe(v.array(path), v.maxLength(MAX_REFERENCE_PATHS)),
    out: type<Record<string, boolean>>()
  })
}
