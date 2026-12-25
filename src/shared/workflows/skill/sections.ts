import { serviceAction } from '../service'
import { MAX_DESCRIPTION_CHARS } from './check'
import { factsOf, type Fact } from '../facts'
import { triggerOf } from '../triggers'
import { compensatedBy } from './plan'
import { field, targetPhrase } from './phrases'
import {
  completionRules,
  definitionSettings,
  taskSettings,
  type DefinitionSettings,
  type SkillTaskSettings
} from './read'
import { code, plain } from './text'
import type { Render } from './types'

const MAX_DESCRIPTION = MAX_DESCRIPTION_CHARS

function occasions(r: Render): string {
  const name = r.doc.name.trim() || r.doc.id
  const trigger = triggerOf(r.doc)
  const manual = r.t.manual(name)
  if (!trigger || trigger.kind === 'manual') return manual
  if (trigger.kind === 'schedule') return r.t.or([r.t.schedule(trigger.minutes), manual])
  if (trigger.kind === 'completion') return r.t.or([r.t.completion(trigger.workflowId), manual])
  if (trigger.kind === 'git') return r.t.or([r.t.events.git, manual])
  // Ein Ereignis des Katalogs (architecture/129); `where` grenzt es ein, der Skill nennt nur den Namen.
  if (trigger.kind === 'event') return r.t.or([r.t.events.event(trigger.event), manual])
  return r.t.or([r.t.events[trigger.kind](trigger.path), manual])
}

/** `description`: was der Workflow tut und „Verwenden, wenn …“ aus dem Auslöser (S9), 1 bis 1024 Zeichen. */
export function description(r: Render): string {
  const settings = definitionSettings(r.doc)
  const when = plain(r.t.useWhen(occasions(r)), MAX_DESCRIPTION)
  const room = MAX_DESCRIPTION - Array.from(when).length - 1
  if (room < 16) return when
  const what = plain(settings.description?.trim() || r.t.describe(r.doc.name.trim() || r.doc.id), room)
  return what + ' ' + when
}

function bullets(title: string, items: string[]): string | undefined {
  return items.length ? '## ' + title + '\n\n' + items.map((item) => '- ' + item).join('\n') : undefined
}

export function inputsSection(r: Render): string | undefined {
  const fields = definitionSettings(r.doc).startFields.map((item) => field(r, { ...item, name: 'start.' + item.name }))
  if (!fields.length) return undefined
  return ['## ' + r.t.inputs, r.t.inputsIntro, fields.map((item) => '- ' + item).join('\n')].join('\n\n')
}

/** Rechte, Isolation und Budget als Grenzen (S9), für den Ablauf und für einen Schritt. */
export function limitItems(r: Render, settings: DefinitionSettings | SkillTaskSettings): string[] {
  const items: string[] = []
  if (settings.rights) items.push(r.t.rights[settings.rights])
  if (settings.isolation) items.push(r.t.isolation[settings.isolation])
  if (settings.budget?.tokens !== undefined) items.push(r.t.tokens(settings.budget.tokens))
  if (settings.budget?.cost !== undefined) items.push(r.t.cost(settings.budget.cost))
  return items
}

export function limitsSection(r: Render): string | undefined {
  return bullets(r.t.limits, limitItems(r, definitionSettings(r.doc)))
}

function factText({ t }: Render, fact: Fact, pull: string): string {
  switch (fact.kind) {
    case 'checks-passed':
      return t.facts.checks(pull)
    case 'draft':
      return t.facts.draft(pull, fact.draft)
    case 'label':
      return t.facts.label(pull, code(fact.label), !!fact.fresh)
    case 'review':
      return t.facts.review(pull, fact.verdict)
    case 'opened':
      return t.facts.opened(code(fact.branch), !!fact.draft)
  }
}

function rulesText(r: Render, step: Render['plan']['steps'][number], settings: SkillTaskSettings): string | undefined {
  const facts = factsOf(settings.completion)
  if (facts) {
    const texts = facts.conditions.map((fact) => factText(r, fact, code(facts.pull ?? '')))
    return r.t.facts.within(r.t.and(texts), facts.minutes)
  }
  const action = step.node.kind === 'service' ? serviceAction(step.node) : undefined
  const rules = completionRules(settings).map((rule) =>
    rule === 'artifact' && action?.kind === 'file' ? r.t.artifactAt(code(action.target)) : r.t.rules[rule]
  )
  return rules.length ? r.t.and(rules) : undefined
}

/** Abschlussregeln als Checkliste „Fertig, wenn“: Pflicht nur auf dem Hauptweg, ein Zweig nur, falls er läuft;
 * Schritte nur für Fehler oder Abbruch gehören nicht dazu. */
export function doneSection(r: Render): string | undefined {
  const items = r.plan.steps.flatMap((step) => {
    const rules =
      step.reach === 'error' || step.reach === 'cancel' ? undefined : rulesText(r, step, taskSettings(step.node))
    if (!rules) return []
    return ['[ ] ' + (step.always ? r.t.doneStep(step.number, rules) : r.t.doneStepIfRun(step.number, rules))]
  })
  return bullets(r.t.done, items)
}

function failureRules(r: Render, settings: SkillTaskSettings | DefinitionSettings, own?: SkillTaskSettings): string[] {
  const rules: string[] = []
  if (settings.retries) rules.push(r.t.retries(settings.retries))
  if (settings.timeout) rules.push(r.t.timeout(settings.timeout))
  for (const [key, phrase] of [
    ['onError', r.t.onError],
    ['onTimeout', r.t.onTimeout]
  ] as const) {
    const flow = own?.[key] === undefined ? undefined : r.plan.flow(own[key])
    if (flow) rules.push(phrase(targetPhrase(r, r.plan.target(flow))))
  }
  return rules
}

/** Fehler- und Zeitpfade, Versuche und Zeitlimit (S9); ohne eigene Regel anhalten und fragen. */
export function failureSection(r: Render): string | undefined {
  const all = failureRules(r, definitionSettings(r.doc))
  const items = [r.t.failureDefault]
  if (all.length) items.push(r.t.failureAll(all.join(' ')))
  for (const step of r.plan.steps) {
    const settings = taskSettings(step.node)
    const rules = failureRules(r, settings, settings)
    if (rules.length) items.push(r.t.failureStep(step.number, rules.join(' ')))
  }
  return bullets(r.t.failure, items)
}

/** Kompensation: was beim Abbrechen einen erledigten Dienst zurücknimmt. */
export function cancelSection(r: Render): string | undefined {
  const items = r.plan.steps.flatMap((step) => {
    const prior = compensatedBy(step.node)
    const done = prior === undefined ? undefined : r.plan.numberOf(prior)
    return done === undefined ? [] : [r.t.compensate(done, step.number)]
  })
  return bullets(r.t.cancel, items)
}
