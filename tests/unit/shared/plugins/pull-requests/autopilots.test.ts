/**
 * Die Vorlagen „Umsetzen“, „Review“ und „Retro“ (workflows/77): gültig, über BPMN tragbar, ohne eigene Aktion von
 * Minimap an GitHub, und der Auftrag im Wortlaut.
 */
import { describe, expect, it } from 'vitest'
import { autopilotTemplates } from '@src/shared/plugins/pull-requests/autopilots'
import { terminalArgument } from '@src/shared/prompts/encode/terminal'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { fillReferences } from '@src/shared/workflows/bindings'
import { readBpmn, writeBpmn } from '@src/shared/workflows/bpmn'
import { taskEffect } from '@src/shared/workflows/effects'
import { triggerOf } from '@src/shared/workflows/triggers'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

const values: Record<string, string> = { 'start.pr': '42', 'start.branch': 'feature/login', 'start.base': 'main' }
const all = (['de', 'en'] as const).flatMap((language) =>
  autopilotTemplates(language, catalogueTexts(language)).map((template) => ({ language, ...template }))
)

it('gibt es in beiden Sprachen, in der Folge der Phasen', () => {
  expect(all.map(({ language, name }) => language + ' ' + name)).toEqual([
    'de Umsetzen',
    'de Review',
    'de Retro',
    'en Implement',
    'en Review',
    'en Retro'
  ])
})

it.each(all.filter(({ id }) => id === 'review'))(
  'Review ($language) prüft jede Regel der Definition of Done und den Abstand zur Basis',
  ({ definition }) => {
    const prompt = String(definition.nodes.find(({ kind }) => kind === 'prompt')?.settings?.['prompt'])
    expect(prompt).toContain('DEFINITION_OF_DONE.md')
    expect(prompt).toContain('git rev-list --count HEAD..')
  }
)

describe.each(all)('$language $name', ({ language, id, definition }) => {
  it('besteht die Modellprüfung und übersteht BPMN', () => {
    expect(validateWorkflow(definition)).toMatchObject({ canPublish: true, findings: [] })
    const written = writeBpmn(definition)
    if ('reason' in written) throw new Error(written.reason)
    const back = readBpmn(written.text)
    if ('reason' in back) throw new Error(back.reason)
    expect(back.definition).toMatchObject({ name: definition.name, settings: definition.settings })
    expect(triggerOf(back.definition)).toEqual(triggerOf(definition))
    expect(back.definition.nodes.map(({ settings }) => settings)).toEqual(definition.nodes.map((node) => node.settings))
    expect(validateWorkflow(back.definition)).toMatchObject({ canPublish: true })
  })

  it('ist ein Agentenschritt mit neuer Session, der höchstens den Arbeitsordner ändert; Minimap selbst tut nichts', () => {
    const tasks = definition.nodes.filter(({ kind }) => kind !== 'start' && kind !== 'end')
    expect(tasks.map(({ kind }) => kind)).toEqual(['prompt'])
    expect(tasks.map((node) => taskEffect(definition, node))).toMatchObject([
      { right: 'prompt', target: 'new', level: 'workspace', secretRefs: [] }
    ])
  })

  it('schickt genau diesen Auftrag, ohne den Pull Request zu mergen', () => {
    const prompt = String(definition.nodes.find(({ kind }) => kind === 'prompt')?.settings?.['prompt'])
    const filled = fillReferences(prompt, (name) =>
      Object.hasOwn(values, name) ? { value: values[name] ?? '' } : { reason: 'unknown' }
    )
    if ('reason' in filled) throw new Error(filled.reason)
    expect(terminalArgument(filled.text)).toEqual({ value: filled.text })
    expect(filled.text).toContain(catalogueTexts(language)('block.pull-request'))
    expect(filled.text).not.toMatch(/gh pr (merge|close)|gh issue close|--auto\b/)
    expectGolden(`workflow/autopilot-${id}.${language}.txt`, filled.text)
  })
})
