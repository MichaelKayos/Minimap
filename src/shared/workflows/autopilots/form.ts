/** Der Dialog „Autopilot einrichten“ als Daten: Aus Name, Auslöser und Workflow wird eine Definition (workflows/76). */
import * as v from 'valibot'
import { sameJson } from '../../interactions/canonical-json'
import { newestPublished } from '../newest-version'
import type { WorkflowDefinition } from '../model'
import { definitionSettingsSchema, type WorkflowField } from '../settings'
import { fittingPayload } from '../trigger-inputs'
import { triggerOf, triggerSchema, type Trigger } from '../triggers'
import { asObject } from '../../util/as-object'
import type { Entry } from './library'

export interface AutopilotForm {
  readonly name: string
  readonly trigger: Trigger
  /** Woher die Schritte kommen: eine veröffentlichte Fassung oder eine Vorlage. */
  readonly source: WorkflowDefinition
  /** So viele Läufe arbeiten höchstens zugleich (workflows/74); er steht in der Aktivierung, nicht in der Fassung. */
  readonly parallel?: number
  /** Starts am Tag; nur an Pull Requests (workflows/86). */
  readonly startsPerDay?: number
  /** „Vorhandene aufnehmen“; fehlt es, bleibt, was die Aktivierung sagt. */
  readonly existing?: boolean
}

export function startFields({ settings }: Pick<WorkflowDefinition, 'settings'>): WorkflowField[] {
  const parsed = v.safeParse(definitionSettingsSchema, settings ?? {})
  return parsed.success ? parsed.output.startFields : []
}

/** Behält jede Zuordnung, die noch passt, und ergänzt gleichnamige: Ein Startfeld `number` bekommt `number`. */
export function withInputs(trigger: Trigger, source: WorkflowDefinition | undefined): Trigger {
  if (trigger.kind !== 'event') return trigger
  const { inputs: before = {}, ...rest } = trigger
  const inputs: Record<string, string> = {}
  for (const field of source ? startFields(source) : []) {
    const fitting = fittingPayload(trigger.event, field)
    const known = before[field.name]
    // Die Nutzlast einer Erweiterung kennt nur sie.
    if (known && (fitting.includes(known) || trigger.event.startsWith('ext.'))) inputs[field.name] = known
    else if (fitting.includes(field.name)) inputs[field.name] = field.name
  }
  return Object.keys(inputs).length ? { ...rest, inputs } : rest
}

/** Pflichtfelder ohne Vorgabe, die das Ereignis nicht füllt: Mit ihnen startet nichts. */
export function missingFields({ trigger, source }: Pick<AutopilotForm, 'trigger' | 'source'>): string[] {
  return missingInputs(trigger, source.settings)
}

/** Dasselbe ohne Definition, nur mit ihren Einstellungen. */
export function missingInputs(trigger: Trigger, settings: unknown): string[] {
  const inputs = (trigger.kind === 'event' && trigger.inputs) || {}
  return startFields({ settings: asObject(settings) })
    .filter((field) => field.required && field.default === undefined && !inputs[field.name])
    .map(({ name }) => name)
}

/** Ein geänderter Auslöser; passt er zu keinem Ereignis des Katalogs, bleibt der vorige. */
export function patchTrigger(trigger: Trigger, patch: Record<string, unknown>): Trigger {
  const next = Object.fromEntries(Object.entries({ ...trigger, ...patch }).filter(([, value]) => value !== undefined))
  const parsed = v.safeParse(triggerSchema, next)
  return parsed.success ? parsed.output : trigger
}

function withTrigger(definition: WorkflowDefinition, trigger: Trigger): WorkflowDefinition {
  if (sameJson(triggerOf(definition), trigger)) return definition
  const nodes = definition.nodes.map((node) =>
    node.kind === 'start' && !node.parentId ? { ...node, settings: { ...node.settings, trigger } } : node
  )
  return { ...definition, nodes }
}

/** Der Entwurf des Autopiloten mit eigener Kennung, ohne Fassung und nicht archiviert. */
export function buildDefinition({ name, trigger, source }: AutopilotForm, id: string): WorkflowDefinition {
  const { version: _version, settings = {}, ...rest } = source
  const { archived: _archived, ...kept } = settings
  return withTrigger({ ...rest, id, name: name.trim(), ...(Object.keys(kept).length && { settings: kept }) }, trigger)
}

/** Was zählt, wenn zwei Stände verglichen werden: ohne Fassung, Archiv und die Bindung der Aufrufe beim Veröffentlichen. */
function content({ version: _version, settings = {}, nodes, ...rest }: WorkflowDefinition): unknown {
  const { archived: _archived, ...kept } = settings
  const bare = nodes.map(({ settings: own = {}, ...node }) => {
    const { calledFile: _file, ...values } = own
    return { ...node, settings: values }
  })
  return { ...rest, settings: kept, nodes: bare }
}

export const sameContent = (a: WorkflowDefinition, b: WorkflowDefinition): boolean => sameJson(content(a), content(b))

/** Der Name der nächsten Fassung; er ordnet sich hinter die neueste (`newestPublished`). */
export function nextVersion(items: readonly Entry[], id: string): string {
  const newest = newestPublished(items, id)?.version
  if (!newest) return 'v1'
  const [, before = '', digits] = /^(.*?)(\d{1,12})$/.exec(newest) ?? []
  return digits ? before + (Number(digits) + 1) : newest + '-2'
}
