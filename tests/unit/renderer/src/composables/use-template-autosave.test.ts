import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, shallowRef } from 'vue'
import type { TemplateEntry } from '@src/shared/workflow/templates'
import { SAVE_DELAY_MS } from '@src/renderer/src/composables/use-save-soon'
import { useTemplateAutosave } from '@src/renderer/src/composables/use-template-autosave'
import type { useTemplateDrafts } from '@src/renderer/src/composables/use-template-drafts'
import { reportError } from '@src/renderer/src/errors/report-error'
import type { SeedChoice, TemplateDraft } from '@src/renderer/src/workflow/template-form'
import { mountWithApp } from '@tests/unit/mount'

// Wann der Abschnitt „Workflow › Vorlagen“ speichert (app-rahmen/90), mit einem Entwurf aus Refs statt Dateien.
vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.mocked(reportError).mockClear()
})
afterEach(() => vi.useRealTimers())

type Drafts = ReturnType<typeof useTemplateDrafts>

/** Ein Entwurf wie `useTemplateDrafts`: `save` ohne Wahl fragt nach den Vorgaben, solange `firstFile` gilt. */
function fakeDrafts(options: { firstFile?: boolean } = {}) {
  let firstFile = options.firstFile ?? false
  const draft = shallowRef<TemplateDraft>({ name: 'A' } as TemplateDraft)
  const fake = {
    draft,
    dirty: ref(false),
    problem: ref<string>(),
    conflict: ref<'save' | 'outside'>(),
    seedAsk: ref<TemplateEntry[]>(),
    busy: ref(false),
    failure: ref<string>(),
    selected: ref<string>('a'),
    saves: [] as (SeedChoice | undefined)[],
    /** Was `save` vor dem Schreiben abwartet. */
    gate: Promise.resolve(),
    save: vi.fn(async (choice?: SeedChoice) => {
      if (firstFile && choice === undefined) return void (fake.seedAsk.value = ['ticket'])
      fake.seedAsk.value = undefined
      fake.busy.value = true
      await fake.gate
      fake.saves.push(choice)
      firstFile = false
      fake.dirty.value = false
      fake.busy.value = false
    }),
    choose: vi.fn(),
    request: vi.fn(),
    openNew: vi.fn()
  }
  return fake
}

function setup(drafts: ReturnType<typeof fakeDrafts>) {
  let autosave: ReturnType<typeof useTemplateAutosave> | undefined
  const Probe = defineComponent({
    setup() {
      autosave = useTemplateAutosave(drafts as unknown as Drafts)
      return () => h('div')
    }
  })
  const { wrapper } = mountWithApp(Probe)
  return { wrapper, autosave: autosave! }
}

/** Eine Eingabe: der Entwurf ist neu und geändert. */
async function type(drafts: ReturnType<typeof fakeDrafts>, name: string): Promise<void> {
  drafts.draft.value = { name } as TemplateDraft
  drafts.dirty.value = true
  await flushPromises()
}

async function afterDelay(): Promise<void> {
  vi.advanceTimersByTime(SAVE_DELAY_MS)
  await flushPromises()
}

describe('useTemplateAutosave: Frage nach den Vorgaben beim Verlassen (Entscheidung 18)', () => {
  it('ist die Frage offen, speichert das Verlassen nur diese Vorlage: „Nein“', async () => {
    const drafts = fakeDrafts({ firstFile: true })
    const { wrapper } = setup(drafts)
    await type(drafts, 'B')
    await afterDelay()
    expect(drafts.seedAsk.value).toBeDefined()
    wrapper.unmount()
    await flushPromises()
    expect(drafts.saves).toEqual(['no'])
  })

  it('nach „Abbrechen“ speichert das Verlassen nichts und legt keine Vorgaben an, auch mit einer Eingabe danach', async () => {
    const drafts = fakeDrafts({ firstFile: true })
    const { wrapper, autosave } = setup(drafts)
    await type(drafts, 'B')
    await afterDelay()
    autosave.decline()
    expect(drafts.seedAsk.value).toBeUndefined()
    await type(drafts, 'BC')
    wrapper.unmount()
    await flushPromises()
    expect(drafts.saves).toEqual([])
    expect(reportError).not.toHaveBeenCalled()
  })

  it('nach „Abbrechen“ stellt eine neue Eingabe die Frage nach der Frist wieder; offen beim Verlassen: „Nein“', async () => {
    const drafts = fakeDrafts({ firstFile: true })
    const { wrapper, autosave } = setup(drafts)
    await type(drafts, 'B')
    await afterDelay()
    autosave.decline()
    await type(drafts, 'BC')
    await afterDelay()
    expect(drafts.seedAsk.value).toBeDefined()
    wrapper.unmount()
    await flushPromises()
    expect(drafts.saves).toEqual(['no'])
  })
})

describe('useTemplateAutosave: ein Schreiben, das auf ein anderes wartet (Review)', () => {
  it('fällt die Frist, während Löschen oder Anlegen läuft, schreibt es danach', async () => {
    const drafts = fakeDrafts()
    setup(drafts)
    drafts.busy.value = true
    await type(drafts, 'B')
    await afterDelay()
    expect(drafts.save).not.toHaveBeenCalled()
    drafts.busy.value = false
    await flushPromises()
    expect(drafts.saves).toEqual([undefined])
  })
})

describe('useTemplateAutosave: was beim Verlassen ungeschrieben bleibt, steht im Protokoll (Review)', () => {
  it('ein Konflikt hält die Änderung auf: ein Eintrag', async () => {
    const drafts = fakeDrafts()
    const { wrapper } = setup(drafts)
    await type(drafts, 'B')
    drafts.conflict.value = 'outside'
    wrapper.unmount()
    await flushPromises()
    expect(drafts.save).not.toHaveBeenCalled()
    expect(reportError).toHaveBeenCalledExactlyOnceWith('Vorlage speichern', 'conflict')
  })

  it('eine abgelehnte Vorlage: der Grund', async () => {
    const drafts = fakeDrafts()
    drafts.save.mockImplementation(async () => void (drafts.failure.value = 'Datei gesperrt'))
    const { wrapper } = setup(drafts)
    await type(drafts, 'B')
    wrapper.unmount()
    await flushPromises()
    expect(reportError).toHaveBeenCalledExactlyOnceWith('Vorlage speichern', 'Datei gesperrt')
  })

  it('ohne Änderung kein Eintrag', async () => {
    const drafts = fakeDrafts()
    const { wrapper } = setup(drafts)
    wrapper.unmount()
    await flushPromises()
    expect(drafts.save).not.toHaveBeenCalled()
    expect(reportError).not.toHaveBeenCalled()
  })
})
