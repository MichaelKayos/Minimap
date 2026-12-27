/**
 * Gemeinsames der Tests von `ConfigTemplatesTab` (Abschnitt „Workflow › Vorlagen“, app-rahmen/90): Dateien im
 * Speicher wie der Hauptprozess, Einhängen, Fundstellen und die Frist des Speicherns.
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { SeedEntry, SessionTemplate, TemplateFileOrigin } from '@src/shared/workflow/templates'
import { SAVE_DELAY_MS } from '@src/renderer/src/composables/use-save-soon'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import ConfigTemplatesTab from '@src/renderer/src/components/workflow/ConfigTemplatesTab.vue'
import { seedWorkflow, templateFile } from './test-support'
import { useWorkflowTemplatesStore } from '@src/renderer/src/stores/workflow-templates'

type Workflow = ReturnType<typeof seedWorkflow>['workflow']

/** Wartet auf die Antworten; die Frist ist unecht (`useFakeTimers` nur für `setTimeout`). */
export const settle = flushPromises

/** Nur die Frist unecht machen: `flushPromises` wartet weiter mit `setImmediate`. */
export function useSaveDelayTimers(): void {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
  afterEach(() => vi.useRealTimers())
}

/** Die Frist ablaufen lassen und die Antworten abwarten. */
export async function afterDelay(): Promise<void> {
  vi.advanceTimersByTime(SAVE_DELAY_MS)
  await flushPromises()
}

/** Die Dateien im Speicher: schreibt wie der Hauptprozess und meldet den neuen Stand wie `templatesChanged`. */
function fakeFiles(workflow: Workflow, existing: SessionTemplate[] = []) {
  const files = new Map<string, SessionTemplate>(
    existing.map((template) => [`${template.origin}:${template.id}`, template])
  )
  let counter = 0
  const publish = (): void => {
    const of = (origin: TemplateFileOrigin) => [...files.values()].filter((file) => file.origin === origin)
    useWorkflowTemplatesStore().templateLists = { repo: of('repo'), local: of('local'), invalid: [] }
  }
  publish()
  return {
    files,
    outside(origin: TemplateFileOrigin, id: string, fields: Partial<SessionTemplate>): void {
      const key = `${origin}:${id}`
      files.set(key, { ...files.get(key)!, ...fields, hash: `h${++counter}` })
      publish()
    },
    handlers: {
      saveTemplate: vi.fn(
        ({
          origin,
          id,
          template,
          hash
        }: {
          origin: TemplateFileOrigin
          id: string
          template: Partial<SessionTemplate>
          hash?: string | null
        }) => {
          const current = files.get(`${origin}:${id}`)
          if (hash === null && current) return Promise.resolve({ kind: 'exists' as const })
          if (typeof hash === 'string' && current?.hash !== hash) return Promise.resolve({ kind: 'changed' as const })
          const saved = {
            ...templateFile(id, { origin }),
            ...template,
            id,
            origin,
            hash: `h${++counter}`
          } as SessionTemplate
          files.set(`${origin}:${id}`, saved)
          publish()
          return Promise.resolve({ kind: 'saved' as const, template: saved })
        }
      ),
      deleteTemplate: vi.fn(({ origin, id, hash }: { origin: TemplateFileOrigin; id: string; hash?: string }) => {
        const current = files.get(`${origin}:${id}`)
        if (!current) return Promise.resolve({ kind: 'missing' as const })
        if (hash !== undefined && current.hash !== hash) return Promise.resolve({ kind: 'changed' as const })
        files.delete(`${origin}:${id}`)
        publish()
        return Promise.resolve({ kind: 'deleted' as const })
      }),
      planTemplates: vi.fn(({ origin }: { origin: TemplateFileOrigin }) =>
        Promise.resolve(planOf(workflow, files, origin))
      ),
      seedTemplates: vi.fn(({ origin }: { origin: TemplateFileOrigin }) => {
        const entries = planOf(workflow, files, origin)
        for (const entry of entries) {
          if (entry.action === 'create')
            files.set(`${origin}:${entry.id}`, {
              ...useWorkflowTemplatesStore().builtinTemplates.find(({ id }) => id === entry.id)!,
              origin,
              hash: `h${++counter}`
            })
        }
        publish()
        return Promise.resolve(entries)
      })
    }
  }
}

function planOf(workflow: Workflow, files: Map<string, SessionTemplate>, origin: TemplateFileOrigin): SeedEntry[] {
  return useWorkflowTemplatesStore().builtinTemplates.map(
    ({ id }) =>
      (files.has(`${origin}:${id}`) ? { id, action: 'skip', reason: 'exists' } : { id, action: 'create' }) as SeedEntry
  )
}

export function mountTab(existing: SessionTemplate[] = []) {
  const seeded = seedWorkflow()
  const files = fakeFiles(seeded.workflow, existing)
  const notice = vi.spyOn(useNoticesStore(seeded.pinia), 'showNotice').mockImplementation(() => undefined)
  const mounted = mountWithApp(ConfigTemplatesTab, {
    pinia: seeded.pinia,
    api: { workflow: files.handlers as never },
    attach: true
  })
  return { ...mounted, ...seeded, files: files.files, outside: files.outside, notice }
}

export type Wrapper = ReturnType<typeof mountTab>['wrapper']
export const items = (wrapper: Wrapper) => wrapper.findAll('.template-list .template-item')
export const itemNamed = (wrapper: Wrapper, name: string) =>
  items(wrapper).find((item) => item.get('.item-name').text() === name)!
export const named = (wrapper: Wrapper, text: string) => wrapper.findAll('button').find((b) => b.text() === text)
export const field = (wrapper: Wrapper, caption: string) =>
  wrapper.findAll('label.field').find((label) => label.get('.caption').text().startsWith(caption))!
export const prompt = (wrapper: Wrapper) => wrapper.get('#template-prompt')
export const entryRow = (wrapper: Wrapper, name: string) =>
  wrapper.findAll('.entry-row').find((row) => row.get('.entry-toggle').text() === name)!

export async function startNewTemplate(
  wrapper: Wrapper,
  name: string,
  origin: 'repo' | 'local' = 'repo'
): Promise<void> {
  await named(wrapper, 'Neue Vorlage')!.trigger('click')
  // `setValue` verlässt das Feld auch (`change`): Erst jetzt steht die ID fest.
  await field(wrapper, 'Name').get('input').setValue(name)
  await field(wrapper, 'Gespeichert').get('select').setValue(origin)
}
