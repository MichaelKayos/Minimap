/**
 * Die Zuordnung eines Imports (Spec anforderungen-importieren, Entscheidungen 3
 * und 4): welche Felder was bedeuten, welcher Typ auf welche Stufe fällt und
 * welcher Status auf welchen Triage-Status. Dazu die Vorbelegung nach dem
 * Namen, ohne Groß- und Kleinschreibung, und das Schema, mit dem eine
 * gespeicherte Zuordnung gelesen wird (Entscheidung 11).
 */
import * as v from 'valibot'
import { ticketTypes, triageStatuses, type TriageStatus } from '../model'

/** Die Stufen, auf die ein Typ fallen kann; `skip`: nicht importieren. */
export const importLevels = ['epic', 'feature', 'ticket', 'skip'] as const
type ImportLevel = (typeof importLevels)[number]

export type ImportTicketType = (typeof ticketTypes)[number]

/** Die Namen der Felder in der Frontmatter der Quelle. */
export interface ImportFields {
  type: string
  parent: string
  status: string
  title: string
  description: string
  order: string
  /** Felder für `source_id`, das erste mit Wert gilt. */
  sourceId: string[]
}

export const defaultImportFields: ImportFields = {
  type: 'type',
  parent: 'parent',
  status: 'status',
  title: 'title',
  description: 'description',
  order: 'order',
  sourceId: ['pbl-id', 'id']
}

/** Wohin ein Typ fällt; `ticketType` nur für Tickets, Vorgabe `task`. */
export interface ImportTypeTarget {
  level: ImportLevel
  ticketType?: ImportTicketType | undefined
}

export interface ImportMapping {
  fields: ImportFields
  /** Je Typwert, wie er in der Quelle steht. Fehlt einer, gilt die Vorbelegung. */
  types: Record<string, ImportTypeTarget>
  /** Je Statuswert, wie er in der Quelle steht (leer: ohne Status). Fehlt einer, gilt die Vorbelegung. */
  statuses: Record<string, TriageStatus>
}

const fieldName = v.pipe(v.string(), v.trim(), v.minLength(1))

/** Prüft Feldnamen: nicht leer, ohne Leerraum außen. */
export const importFieldsSchema = v.object({
  type: fieldName,
  parent: fieldName,
  status: fieldName,
  title: fieldName,
  description: fieldName,
  order: fieldName,
  sourceId: v.array(fieldName)
})

const typeTargetSchema = v.object({ level: v.picklist(importLevels), ticketType: v.optional(v.picklist(ticketTypes)) })

/** Prüft eine Zuordnung vor dem Plan: Feldnamen ohne Leerraum außen. */
export const importMappingSchema = v.object({
  fields: importFieldsSchema,
  types: v.record(v.string(), typeTargetSchema),
  statuses: v.record(v.string(), v.picklist(triageStatuses))
})

/** Höchstens so viele Typen und so viele Status nimmt eine Zuordnung (Vertrag und Einstellungen). */
export const MAX_IMPORT_VALUES = 500
/** So lang darf ein Typ- oder Statuswert in einer Zuordnung sein. */
export const MAX_IMPORT_VALUE_LENGTH = 1000
const boundedField = v.pipe(v.string(), v.minLength(1), v.maxLength(200))
const boundedValue = v.pipe(v.string(), v.maxLength(MAX_IMPORT_VALUE_LENGTH))

/** Die Felder mit Grenzen und ohne Umformung (`importFieldsSchema` trimmt). */
export const boundedImportFieldsSchema = v.object({
  type: boundedField,
  parent: boundedField,
  status: boundedField,
  title: boundedField,
  description: boundedField,
  order: boundedField,
  sourceId: v.pipe(v.array(boundedField), v.maxLength(10))
})

/**
 * Eine Zuordnung mit Grenzen und ohne Umformung: für den Vertrag
 * (`workflow-import.*`) und die gemerkte Zuordnung in den Einstellungen, die
 * keine Umformung erlauben. Getrimmt wird beim Lesen (`trimmedFields`), geprüft
 * noch einmal im Plan (`importMappingSchema`).
 */
export const boundedImportMappingSchema = v.object({
  fields: boundedImportFieldsSchema,
  types: v.pipe(v.record(boundedValue, typeTargetSchema), v.maxEntries(MAX_IMPORT_VALUES)),
  statuses: v.pipe(v.record(boundedValue, v.picklist(triageStatuses)), v.maxEntries(MAX_IMPORT_VALUES))
})

/** Feldnamen ohne Leerraum außen; ein danach leerer fällt auf die Vorgabe zurück. */
export function trimmedFields(fields: ImportFields): ImportFields {
  const trim = (key: Exclude<keyof ImportFields, 'sourceId'>) => fields[key].trim() || defaultImportFields[key]
  return {
    type: trim('type'),
    parent: trim('parent'),
    status: trim('status'),
    title: trim('title'),
    description: trim('description'),
    order: trim('order'),
    sourceId: fields.sourceId.map((key) => key.trim()).filter(Boolean)
  }
}

const key = (value: string): string => value.trim().toLowerCase()

const TICKET_TYPES: Readonly<Record<string, ImportTicketType>> = {
  pbi: 'task',
  userstory: 'task',
  story: 'task',
  task: 'task',
  issue: 'bug',
  bug: 'bug'
}

/** Vorbelegung eines Typs (Entscheidung 3). */
export function defaultTypeTarget(type: string): ImportTypeTarget {
  const name = key(type)
  if (name === 'epic') return { level: 'epic' }
  if (name === 'feature') return { level: 'feature' }
  const ticketType = Object.hasOwn(TICKET_TYPES, name) ? TICKET_TYPES[name] : undefined
  return ticketType ? { level: 'ticket', ticketType } : { level: 'skip' }
}

const STATUSES: Readonly<Record<string, TriageStatus>> = {
  done: 'resolved',
  closed: 'resolved',
  resolved: 'resolved',
  removed: 'wontfix',
  rejected: 'wontfix',
  'in progress': 'claimed',
  'in test': 'ready-for-human',
  'in review': 'ready-for-human',
  ready: 'ready-for-agent'
}

/** Vorbelegung eines Status (Entscheidung 4); Leerraum im Wert zählt als ein Leerzeichen. */
export function defaultImportStatus(status: string): TriageStatus {
  const name = key(status).replace(/\s+/g, ' ')
  return (Object.hasOwn(STATUSES, name) ? STATUSES[name] : undefined) ?? 'needs-triage'
}

/** Die Stufe eines Typs nach der Zuordnung; ohne Typ: nicht importieren. */
export function typeTarget(mapping: ImportMapping, type: string): ImportTypeTarget {
  if (!type) return { level: 'skip' }
  return (Object.hasOwn(mapping.types, type) ? mapping.types[type] : undefined) ?? defaultTypeTarget(type)
}

/** Der Triage-Status eines Werts nach der Zuordnung. */
export function statusTarget(mapping: ImportMapping, status: string): TriageStatus {
  return (Object.hasOwn(mapping.statuses, status) ? mapping.statuses[status] : undefined) ?? defaultImportStatus(status)
}
