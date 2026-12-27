/**
 * Regeln von „Neues Feature“ ohne Vue: Ordnername und Pfadvorschau, was die
 * Eingabe unzulässig macht, ob schon etwas getippt ist (dann fragt Schließen
 * erst), was das Ergebnis des Hauptprozesses für den Dialog heißt und wie die
 * Anfragen aussehen.
 */
import { fileProblemMessage } from '../errors/readable-error'
import { folderSlug } from '../../../shared/workflow/new-markdown'
import type { CreateResult } from '../../../shared/workflow/model'
import { FEATURE_SLUG, isReservedName } from '../../../shared/workflow/paths'
import type { PromptSubject } from '../../../shared/workflow/prompt'

export interface FeatureFields {
  title: string
  slug: string
  /** Der Ordnername wurde von Hand geändert; sonst folgt er dem Namen. */
  slugEdited: boolean
  description: string
}

/** Der Ordnername, wie er gilt: der getippte, sonst der aus dem Namen. */
export function shownSlug(fields: Pick<FeatureFields, 'title' | 'slug' | 'slugEdited'>): string {
  return fields.slugEdited ? fields.slug : folderSlug(fields.title)
}

/** Was unter „Ergebnis“ steht: die Dateien, die entstehen werden. */
export function resultPath(root: string, slug: string): string {
  return `${root}/${slug || '…'}/spec.md · issues/`
}

/** Warum der Ordnername nicht geht; leer ist er kein Fehler (das Pflichtfeld meldet es). */
export function slugProblemOf(slug: string): 'invalid' | 'reserved' | undefined {
  if (!slug) return undefined
  if (!FEATURE_SLUG.test(slug)) return 'invalid'
  if (isReservedName(slug)) return 'reserved'
  return undefined
}

/** Ist etwas getippt, das beim Schließen verloren ginge? */
export function typedAnything(fields: FeatureFields): boolean {
  return !!fields.title.trim() || !!fields.description.trim() || fields.slugEdited
}

/** Darf angelegt werden? */
export function canCreateFeature(fields: FeatureFields, busy: boolean): boolean {
  const slug = shownSlug(fields)
  return !busy && !!fields.title.trim() && !!slug && !slugProblemOf(slug)
}

/** Das Feature, wie es entstehen wird, für die Vorschau der Vorlage: mit dem Ticket „Erstes Konzept“. */
export function featureSubject(root: string, fields: FeatureFields, firstTicketTitle: string): PromptSubject {
  const path = `${root}/${shownSlug(fields)}`
  return {
    kind: 'feature',
    feature: {
      title: fields.title.trim(),
      path,
      description: fields.description.trim(),
      ticket: `${path}/issues/01-${folderSlug(firstTicketTitle)}.md`
    }
  }
}

/** Die Anfrage an den Hauptprozess. */
export function createFeatureRequest(fields: FeatureFields, complete: boolean, startSession: boolean, epic?: string) {
  return {
    slug: shownSlug(fields),
    title: fields.title.trim(),
    description: fields.description.trim(),
    complete,
    startSession,
    ...(epic ? { epic } : {})
  }
}

/** Was ein Ergebnis, das nicht „angelegt“ ist, dem Dialog sagt; der Text kommt aus dem Katalog. */
type FeatureFailure =
  | { kind: 'exists' }
  | { kind: 'reserved' }
  | { kind: 'invalidRoot' }
  | { kind: 'invalidName' }
  | { kind: 'partial'; message: string; created: string[] }

/**
 * Was nach dem Anlegen an die Session geht (aus `use-feature-create.ts`, infrastructure/27): Titel und
 * Beschreibung ohne Rand, Ort und Ticket des neuen Features, ob gleich gestartet wird und mit welcher Vorlage.
 */
export function featureStartRequest<Choice>(
  fields: Pick<FeatureFields, 'title' | 'description'>,
  created: Extract<CreateResult, { kind: 'created' }>,
  startSession: boolean,
  choice: Choice
) {
  return {
    title: fields.title.trim(),
    path: created.path,
    description: fields.description.trim(),
    ticket: created.ticket,
    startSession,
    choice
  }
}

export function featureFailure(result: Exclude<CreateResult, { kind: 'created' }>): FeatureFailure {
  if (result.kind === 'exists') return { kind: 'exists' }
  if (result.kind === 'failed') return { kind: 'partial', message: fileProblemMessage(result), created: result.created }
  if (result.reason === 'reserved') return { kind: 'reserved' }
  return result.reason === 'root' ? { kind: 'invalidRoot' } : { kind: 'invalidName' }
}

/** Die Texte, die `featureFailureText` braucht: aus dem Katalog (`workflow.newFeature`, `workflow.ticket.writeFailed`). */
interface FailureTexts {
  exists: string
  reserved: string
  invalidRoot: string
  invalidName: string
  partial: (created: string[]) => string
  writeFailed: (message: string) => string
}

/** Der Text zu einem Ergebnis, das nicht „angelegt“ ist (infrastructure/24, vorher ein `switch` im Dialog). */
export function featureFailureText(result: Exclude<CreateResult, { kind: 'created' }>, texts: FailureTexts): string {
  const failure = featureFailure(result)
  switch (failure.kind) {
    case 'exists':
      return texts.exists
    case 'reserved':
      return texts.reserved
    case 'invalidRoot':
      return texts.invalidRoot
    case 'invalidName':
      return texts.invalidName
    case 'partial':
      return `${texts.writeFailed(failure.message)} ${texts.partial(failure.created)}`
  }
}

/** Nach einem Teilzustand: „Fehlendes ergänzen“ ist sinnvoll, wenn schon etwas entstand. */
export function offersComplete(result: Exclude<CreateResult, { kind: 'created' }>): boolean {
  return result.kind === 'failed' && result.created.length > 0
}
