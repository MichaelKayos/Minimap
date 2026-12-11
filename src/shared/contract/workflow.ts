/** Vertrag für den Bereich Workflow-Board (.scratch/workflow-board/specs/ai-workflow.md). */
import * as v from 'valibot'
import type { FileProblem } from '../file-problem'
import {
  isEpicId,
  MAX_COLUMN_TITLE,
  MAX_COLUMNS,
  MAX_EPIC_DESCRIPTION,
  MAX_EPIC_TITLE,
  MAX_EPICS,
  MAX_WORKTREE_LOCATION,
  MAX_PROMPT_TEMPLATE
} from '../workflow/config'
import {
  columnColors,
  manualStatuses,
  MAX_TICKET_IMAGE_BYTES,
  MAX_TICKET_IMAGES,
  ticketImageTypes,
  triageStatuses,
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
  type PublishedWorkflowSnapshot
} from '../workflow/model'
import {
  isTemplateId,
  MAX_TEMPLATE_DESCRIPTION,
  MAX_TEMPLATE_ID,
  MAX_TEMPLATE_NAME,
  MAX_TEMPLATE_PROMPT,
  templateEntries,
  type SeedEntry,
  type SessionTemplate,
  type TemplateContent,
  type TemplateDeleteResult,
  type TemplateLists,
  type TemplateWriteResult
} from '../workflow/templates'
import { event, message, none, nothing, request, schemaOf } from './define'
import {
  bytes,
  entry,
  fileProblemFields,
  filledEntry,
  filledPath,
  MAX_NAME,
  paneId,
  path,
  revision,
  sessionId
} from './values'

/** So viele Referenzen schickt die Oberfläche höchstens auf einmal. */
const MAX_REFERENCE_PATHS = 200
/** So viele Features ordnet die Oberfläche höchstens auf einmal einem Epic zu. */
const MAX_ASSIGNED_FEATURES = 1_000

const columnId = v.pipe(v.string(), v.maxLength(40))
const epicId = v.pipe(
  v.string(),
  v.check((id) => isEpicId(id))
)
/** Die Zeile `epic:` einer `spec.md`: eine ID, oder leer für „kein Epic“. */
const epicOrNone = v.union([v.literal(''), epicId])
const text = (max: number): v.GenericSchema<string> => v.pipe(v.string(), v.maxLength(max))

const config = schemaOf<WorkflowConfig>()(
  v.object({
    root: path,
    columns: v.pipe(
      v.array(v.object({ id: columnId, title: text(MAX_COLUMN_TITLE), color: v.picklist(columnColors) })),
      v.maxLength(MAX_COLUMNS)
    ),
    mapping: v.object(
      Object.fromEntries(triageStatuses.map((status) => [status, columnId])) as Record<
        (typeof triageStatuses)[number],
        typeof columnId
      >
    ),
    fallback: columnId,
    sessionTarget: columnId,
    prompt: text(MAX_PROMPT_TEMPLATE),
    ticketSession: v.boolean(),
    featureSession: v.boolean(),
    featurePrompt: text(MAX_PROMPT_TEMPLATE),
    boardPrompt: text(MAX_PROMPT_TEMPLATE),
    /** Dieselben Grenzen wie `normalizeConfig`, damit jede gelesene Konfiguration auch gespeichert werden kann. */
    epics: v.pipe(
      v.array(
        v.object({
          id: epicId,
          title: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_EPIC_TITLE)),
          description: text(MAX_EPIC_DESCRIPTION)
        })
      ),
      v.maxLength(MAX_EPICS)
    ),
    worktreeDefault: v.boolean(),
    worktreeLocation: text(MAX_WORKTREE_LOCATION)
  })
)

const index = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10_000))
/** Wie die Datei es nennt; kann leer sein. */
const criterionLabel = v.pipe(v.string(), v.maxLength(5_000))

const change = schemaOf<TicketChange>()(
  v.variant('kind', [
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
    v.object({
      kind: v.literal('unlinkSession'),
      sessionIds: v.pipe(v.array(sessionId), v.minLength(1), v.maxLength(50))
    }),
    v.object({ kind: v.literal('status'), status: v.picklist(manualStatuses) })
  ])
)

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
const templateContent = schemaOf<TemplateContent>()(
  v.object({
    name: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MAX_TEMPLATE_NAME)),
    description: text(MAX_TEMPLATE_DESCRIPTION),
    entries: templateEntryList,
    defaults: templateEntryList,
    /** Fehlt: `sessionTarget` der Konfiguration; `''`: Das Ticket bleibt stehen. */
    target: v.optional(columnId),
    prompt: text(MAX_TEMPLATE_PROMPT)
  })
)

// Was der Hauptprozess schickt: nur der Aufbau, ohne die Grenzen der Eingaben.

const rootProblem = schemaOf<RootProblem>()(v.picklist(['invalid', 'outside', 'missing', 'not-folder', 'unreadable']))

const ticket = v.object({
  path: entry,
  feature: v.string(),
  number: v.string(),
  title: v.string(),
  description: v.string(),
  type: v.string(),
  status: v.string(),
  statusText: v.string(),
  stage: v.string(),
  blockedBy: v.array(v.string()),
  criteria: v.array(v.object({ checked: v.boolean(), label: v.string() })),
  references: v.array(v.string()),
  sessions: v.array(sessionId),
  archivedFrom: v.string(),
  resolvedFrom: v.string(),
  sunsetFrom: v.string(),
  sections: v.array(v.object({ heading: v.string(), body: v.string() })),
  comments: v.string(),
  markdown: v.string(),
  hash: v.string(),
  /** Der Worktree, aus dem diese Fassung stammt (worktree-management/12). */
  worktree: v.optional(v.string())
})

const snapshot = schemaOf<PublishedWorkflowSnapshot>()(
  v.object({
    revision,
    root: v.string(),
    problem: v.optional(rootProblem),
    features: v.array(
      v.object({
        id: v.string(),
        path: entry,
        title: v.string(),
        description: v.string(),
        hasSpec: v.boolean(),
        hasMap: v.boolean(),
        hasIssues: v.boolean(),
        sunset: v.boolean(),
        sunsetReason: v.string(),
        epic: v.string(),
        sessions: v.array(sessionId),
        specHash: v.string()
      })
    ),
    tickets: v.array(ticket),
    unreadable: v.array(v.string())
  })
)

/** Die Konfiguration mit den Grenzen von `config`: Was der Hauptprozess liest, ist normalisiert (`normalizeConfig`). */
const configState = schemaOf<WorkflowConfigState>()(
  v.object({
    config,
    source: v.picklist(['repo', 'local']),
    hash: v.optional(v.string()),
    problem: v.optional(v.picklist(['invalid', 'version']))
  })
)

const failed = v.object({ kind: v.literal('failed'), ...fileProblemFields })

const ticketWriteResult = schemaOf<TicketWriteResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), ticket }),
    v.object({ kind: v.literal('changed'), ticket: v.optional(ticket) }),
    v.object({
      kind: v.literal('refused'),
      reason: v.picklist([
        'blocked',
        'criteria',
        'closed',
        'column',
        'triage',
        'outside',
        'unsupported',
        'gone',
        'limit',
        'sunset'
      ])
    }),
    failed
  ])
)

const createResult = schemaOf<CreateResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('created'), path: v.string(), ticket: v.optional(v.string()) }),
    v.object({ kind: v.literal('exists'), path: v.string() }),
    v.object({ kind: v.literal('invalid'), reason: v.picklist(['name', 'reserved', 'root', 'sunset', 'image']) }),
    v.object({ kind: v.literal('failed'), ...fileProblemFields, created: v.array(v.string()) })
  ])
)

const ticketImageFile = schemaOf<TicketImageFile>()(
  v.union([
    v.object({ kind: v.literal('image'), mimeType: v.picklist(ticketImageTypes), data: bytes }),
    v.object({ kind: v.picklist(['missing', 'refused', 'tooLarge']) })
  ])
)

const featureEditResult = schemaOf<FeatureEditResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved') }),
    v.object({ kind: v.literal('changed') }),
    v.object({ kind: v.literal('refused'), reason: v.picklist(['outside', 'gone']) }),
    failed
  ])
)

const sunsetResult = schemaOf<SunsetResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), tickets: v.number() }),
    v.object({ kind: v.literal('refused'), reason: v.picklist(['outside', 'gone']) }),
    v.object({ kind: v.literal('failed'), ...fileProblemFields, tickets: v.number() })
  ])
)

const sessionTemplate = schemaOf<SessionTemplate>()(
  v.object({
    id: v.string(),
    origin: v.picklist(['repo', 'local', 'builtin']),
    name: v.string(),
    description: v.string(),
    entries: v.array(v.picklist(templateEntries)),
    defaults: v.array(v.picklist(templateEntries)),
    target: v.optional(v.string()),
    prompt: v.string(),
    hash: v.optional(v.string())
  })
)

const templateLists = schemaOf<TemplateLists>()(
  v.object({
    repo: v.array(sessionTemplate),
    local: v.array(sessionTemplate),
    invalid: v.array(v.object({ origin: templateOrigin, file: v.string() }))
  })
)

const templateWriteResult = schemaOf<TemplateWriteResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), template: sessionTemplate }),
    v.object({ kind: v.literal('changed') }),
    v.object({ kind: v.literal('exists') }),
    v.object({ kind: v.literal('refused') }),
    failed
  ])
)

const templateDeleteResult = schemaOf<TemplateDeleteResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('deleted') }),
    v.object({ kind: v.literal('missing') }),
    v.object({ kind: v.literal('changed') }),
    v.object({ kind: v.literal('refused') }),
    failed
  ])
)

const seedEntries = schemaOf<SeedEntry[]>()(
  v.array(
    v.object({
      id: v.string(),
      action: v.picklist(['create', 'skip']),
      reason: v.exactOptional(v.picklist(['exists', 'refused', 'failed'])),
      problem: v.exactOptional(v.object(fileProblemFields))
    })
  )
)

/**
 * Eine Session, die mit einem Ticket verknüpft werden soll; `stage`: die
 * Spalte, in die es dabei wechselt. Mit `feature` (sessions/54) ist `path` der
 * Ordner eines Features und die Session soll ans Feature selbst.
 */
export interface PendingLink {
  /** Die Marke `SessionId`, wie das Schema `sessionId` sie liest. */
  sessionId: v.InferOutput<typeof sessionId>
  path: string
  stage?: string | undefined
  feature?: true | undefined
}

export type SaveConfigResult =
  | { kind: 'saved'; state: WorkflowConfigState }
  | { kind: 'invalid'; problem: RootProblem }
  /**
   * `.minimap/workflow.json` hat sich seit dem gelesenen Stand geändert, ist
   * entstanden oder verschwunden. Nichts ist geschrieben; `state` ist der neue Stand.
   */
  | { kind: 'changed'; state: WorkflowConfigState }
  | ({ kind: 'failed' } & FileProblem)

/** Ergebnis von „Im Repository speichern“. */
type StoreInRepoResult =
  | { kind: 'saved'; state: WorkflowConfigState }
  /** Es gibt `.minimap/workflow.json` schon; sie bleibt, wie sie ist. */
  | { kind: 'exists'; state: WorkflowConfigState }
  /** `.scratch` führt über einen Verweis aus dem Ordner hinaus. */
  | { kind: 'refused' }
  | ({ kind: 'failed' } & FileProblem)

const pendingLinks = schemaOf<PendingLink[]>()(
  v.array(
    v.object({
      sessionId,
      path: v.string(),
      stage: v.optional(v.string()),
      feature: v.optional(v.literal(true))
    })
  )
)

const saveConfigResult = schemaOf<SaveConfigResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), state: configState }),
    v.object({ kind: v.literal('invalid'), problem: rootProblem }),
    v.object({ kind: v.literal('changed'), state: configState }),
    failed
  ])
)

const storeInRepoResult = schemaOf<StoreInRepoResult>()(
  v.variant('kind', [
    v.object({ kind: v.literal('saved'), state: configState }),
    v.object({ kind: v.literal('exists'), state: configState }),
    v.object({ kind: v.literal('refused') }),
    failed
  ])
)

export const workflow = {
  /**
   * Das Fenster zeigt den Workflow seiner Umgebung. Der Stand kommt über
   * `snapshot`, danach bei jeder Änderung im Basisordner. Dort vorher anmelden.
   * Scheitert das Lesen der Konfiguration, lehnt die Anfrage ab; kein Stand kommt.
   */
  show: request('workflow.show', { in: none, out: nothing, reads: true }),
  snapshot: event('workflow.snapshot', snapshot),
  /**
   * Die Einstellungen der Umgebung dieses Fensters und woher sie kommen:
   * `.minimap/workflow.json` im Ordner (`repo`) oder die lokale (workflow-board/41).
   */
  config: request('workflow.config', { in: none, out: configState, reads: true }),
  /**
   * Speichert sie, wenn der Basisordner taugt; sonst kommt der Grund. Kommt
   * die Konfiguration aus dem Repository, schreibt die App die Datei, aber nur,
   * wenn sie noch den Stand `hash` hat (den aus `WorkflowConfigState`).
   */
  saveConfig: request('workflow.save-config', {
    in: v.object({ config, hash: v.optional(configHash) }),
    out: saveConfigResult
  }),
  /** Legt `.minimap/workflow.json` aus der lokalen Konfiguration an. Eine vorhandene bleibt. */
  storeConfigInRepo: request('workflow.store-config-in-repo', { in: none, out: storeInRepoResult }),
  /** Die Einstellungen haben sich geändert: aus einem anderen Fenster derselben Umgebung oder in `.minimap/workflow.json`. */
  configChanged: event('workflow.config-changed', configState),
  /** Prüft einen Basisordner, ohne zu speichern. `null`: taugt. */
  checkRoot: request('workflow.check-root', { in: path, out: v.nullable(rootProblem), reads: true }),
  /** Ändert ein Ticket, wenn die Datei noch den Stand `hash` hat. */
  update: request('workflow.update', {
    in: v.object({ path: filledEntry, hash: text(128), change }),
    out: ticketWriteResult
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
    out: createResult
  }),
  /**
   * Ein Bild, das ein Ticket verlinkt, für die Details: `src` wie im Markdown,
   * relativ zum Ordner des Tickets (`assets/03-x-1.png`).
   */
  ticketImage: request('workflow.ticket-image', {
    in: v.object({ ticket: filledPath, src: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1_000)) }),
    out: ticketImageFile,
    reads: true
  }),
  /**
   * Eine Ticketdatei, deren Fassung aus einem Worktree gilt, mit dem Programm des
   * Systems öffnen (worktree-management/12); seit worktree-management/23 nur noch
   * „Im Standardprogramm öffnen“ in deren Vorschau (`showTicketCopy`).
   * Welche Datei, bestimmt der Hauptprozess, nie die Seite. `main`: Es gilt die
   * im Hauptordner, die Seite zeigt sie selbst; `failed`: Das System öffnete sie nicht.
   */
  openTicketFile: request('workflow.open-ticket-file', {
    in: v.object({ path: filledPath }),
    out: v.object({ kind: v.picklist(['main', 'opened', 'failed']) })
  }),
  /**
   * „Datei öffnen“ eines Tickets, dessen Fassung aus einem Worktree gilt
   * (worktree-management/23): zeigt diese Datei nur lesend in der Vorschau des
   * Feldes `slot`; ihr Inhalt kommt wie bei `preview.show` über
   * `preview.update`, beendet wird mit `preview.show` ohne Pfad. Welcher Ordner
   * gilt, bestimmt der Hauptprozess, nie die Seite. `shown` nennt den Ordner
   * des Worktrees, aus dem er liest (für den Titel); `main`: Es gilt keine Kopie
   * mehr, das Feld zeigt nichts; `stale`: Das Feld hat inzwischen anderes
   * gemeldet, die Anfrage gilt nicht mehr.
   */
  showTicketCopy: request('workflow.show-ticket-copy', {
    in: v.object({ slot: paneId, path: filledEntry }),
    out: v.variant('kind', [
      v.object({ kind: v.literal('shown'), worktree: filledPath }),
      v.object({ kind: v.picklist(['main', 'stale']) })
    ]),
    reads: true
  }),
  /**
   * Klick auf ein Bild eines Tickets, dessen Fassung aus einem Worktree gilt
   * (worktree-management/12): öffnet das Bild aus deren Ordner mit dem Programm
   * des Systems. `src` wie bei `ticketImage`; die Datei bestimmt der
   * Hauptprozess. `main` und `failed` wie bei `openTicketFile`; `failed` auch,
   * wenn das Bild dort nicht als Bild im Ordner liegt.
   */
  openTicketImage: request('workflow.open-ticket-image', {
    in: v.object({ ticket: filledPath, src: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1_000)) }),
    out: v.object({ kind: v.picklist(['main', 'opened', 'failed']) })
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
    out: createResult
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
    out: featureEditResult
  }),
  /**
   * Verknüpft eine Session mit dem Feature selbst (sessions/54): ergänzt
   * `sessions:` in seiner `spec.md` oder legt sie an. Ohne `hash`: Die
   * Verknüpfung ergänzt nur und gilt für den Stand beim Schreiben.
   */
  linkFeatureSession: request('workflow.link-feature-session', {
    in: v.object({ feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)), sessionId }),
    out: featureEditResult
  }),
  /**
   * Löst eine Session vom Feature selbst (sessions/55): entfernt ihre IDs
   * (heutige und frühere) aus `sessions:` der `spec.md`; ohne `hash`, wie das Verknüpfen.
   */
  unlinkFeatureSession: request('workflow.unlink-feature-session', {
    in: v.object({
      feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      sessionIds: v.pipe(v.array(sessionId), v.minLength(1), v.maxLength(50))
    }),
    out: featureEditResult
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
    out: schemaOf<EpicAssignment[]>()(v.array(v.object({ feature: v.string(), result: featureEditResult })))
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
    out: sunsetResult
  }),
  /**
   * Verknüpfungen von Sessions mit Tickets, die nach dem Start scheiterten.
   * Der Hauptprozess hält sie je Umgebung, bis sie gelingen oder verworfen
   * werden: So überstehen sie ein Neuladen des Fensters und gelten in allen
   * Fenstern der Umgebung (nicht über einen Neustart der App).
   */
  pendingLinks: request('workflow.pending-links', { in: none, out: pendingLinks, reads: true }),
  rememberLink: message('workflow.remember-link', {
    in: v.object({
      sessionId,
      path: filledPath,
      stage: v.optional(columnId),
      feature: v.optional(v.literal(true))
    })
  }),
  forgetLink: message('workflow.forget-link', { in: v.object({ sessionId }) }),
  /** Die gescheiterten Verknüpfungen haben sich geändert, auch aus einem anderen Fenster. */
  pendingLinksChanged: event('workflow.pending-links-changed', pendingLinks),
  /**
   * Die Session-Vorlagen der Umgebung dieses Fensters: aus `.minimap/templates/`
   * und aus `templates/` im Benutzerdatenordner, noch nicht zusammengeführt
   * (`mergeTemplates`). Danach kommen Änderungen über `templatesChanged`;
   * beobachtet wird ab `show`.
   */
  templates: request('workflow.templates', { in: none, out: templateLists, reads: true }),
  /** Die Vorlagen haben sich geändert: von außen, aus einem anderen Fenster oder durch eigenes Schreiben. */
  templatesChanged: event('workflow.templates-changed', templateLists),
  /**
   * Schreibt eine Vorlage nach `<id>.md` im Repository (`repo`) oder lokal.
   * `hash`: `null` legt nur an und überschreibt nie; ein Kennzeichen schreibt nur
   * über diesen gelesenen Stand; ohne wird ersetzt.
   */
  saveTemplate: request('workflow.save-template', {
    in: v.object({
      origin: templateOrigin,
      id: templateId,
      template: templateContent,
      hash: v.optional(v.nullable(text(128)))
    }),
    out: templateWriteResult
  }),
  /** Löscht eine Vorlage; mit `hash` nur, wenn die Datei noch diesen Stand hat. */
  deleteTemplate: request('workflow.delete-template', {
    in: v.object({ origin: templateOrigin, id: templateId, hash: v.optional(text(128)) }),
    out: templateDeleteResult
  }),
  /**
   * Der eingebaute Satz (`builtinTemplates`, mit den alten Prompts der
   * Konfiguration) als Dateien: `plan` sagt nur, was `seed` täte, und schreibt
   * nichts; `seed` legt an, was es noch nicht gibt, überschreibt nie und
   * schreibt nicht durch Verweise aus dem Ordner hinaus. Je Vorlage `create`
   * oder `skip` mit Grund (`SeedEntry`). Danach kommt `templatesChanged`.
   */
  planTemplates: request('workflow.plan-templates', {
    in: v.object({ origin: templateOrigin }),
    out: seedEntries,
    reads: true
  }),
  seedTemplates: request('workflow.seed-templates', { in: v.object({ origin: templateOrigin }), out: seedEntries }),
  /** Gibt es diese Dateien? Für Referenzen, deren Datei fehlt. */
  existing: request('workflow.existing', {
    in: v.pipe(v.array(path), v.maxLength(MAX_REFERENCE_PATHS)),
    out: v.record(v.string(), v.boolean()),
    reads: true
  })
}
