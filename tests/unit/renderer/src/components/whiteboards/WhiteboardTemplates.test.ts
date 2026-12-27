import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { contract } from '@src/shared/contract'
import type {
  WhiteboardGroupResult,
  WhiteboardLibrary,
  WhiteboardTransferPreviewResult
} from '@src/shared/contract/whiteboard-library'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useWhiteboardCreateDialogStore } from '@src/renderer/src/stores/whiteboard-create-dialog'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useCanvasDocumentsStore } from '@src/renderer/src/stores/canvas-documents'
import { useWhiteboardTemplatesStore } from '@src/renderer/src/stores/whiteboard-templates'
import WhiteboardsOverview from '@src/renderer/src/components/whiteboards/WhiteboardsOverview.vue'
import WhiteboardsPanel from '@src/renderer/src/components/whiteboards/WhiteboardsPanel.vue'

/** Vorlagen verwalten: sichern, öffnen, umbenennen, entfernen (whiteboard-vorlagen/01). */

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ''
})

const library: WhiteboardLibrary = {
  scope: 'project',
  boards: [{ id: 'plan', path: 'docs/plan.canvas', name: 'Plan', archived: false }],
  groups: [],
  templates: [
    { id: 't-retro', name: 'Retro', path: '.minimap/whiteboards/templates/Retro.canvas' },
    { id: 't-start', name: 'Start', path: '.minimap/whiteboards/templates/Start.canvas' }
  ],
  views: {},
  truncated: false
}

const layout: WhiteboardTransferPreviewResult = {
  ok: true,
  text: JSON.stringify({
    nodes: [
      { id: 'a', type: 'text', text: 'Ziele', x: 0, y: 0, width: 200, height: 80 },
      { id: 'b', type: 'text', text: '', x: 240, y: 0, width: 200, height: 80 }
    ],
    edges: []
  }),
  hash: 'h1',
  replaced: [{ id: 'b', kind: 'file', label: 'notiz.md' }]
}

function mount(
  component: typeof WhiteboardsOverview | typeof WhiteboardsPanel,
  refused?: WhiteboardGroupResult,
  answer: () => WhiteboardTransferPreviewResult | Promise<WhiteboardTransferPreviewResult> = () => layout
) {
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.library, () => library)
  const saved = vi.fn((): WhiteboardGroupResult => refused ?? { ok: true, id: 't-neu' })
  const renamed = vi.fn(({ id }: { id: string }): WhiteboardGroupResult => ({ ok: true, id }))
  const removed = vi.fn(({ id }: { id: string }): WhiteboardGroupResult => ({ ok: true, id }))
  const preview = vi.fn(answer)
  api.answer(contract.whiteboardLibrary.previewTemplate, preview)
  api.answer(contract.whiteboardLibrary.saveTemplate, saved)
  api.answer(contract.whiteboardLibrary.renameTemplate, renamed)
  api.answer(contract.whiteboardLibrary.removeTemplate, removed)
  const { wrapper } = mountWithApp(component, { api, attach: true })
  mounted = wrapper
  return { wrapper, saved, renamed, removed, preview }
}

const dialog = () => document.querySelector<HTMLDialogElement>('dialog.whiteboard-template')
const confirmButton = () => dialog()!.querySelector<HTMLButtonElement>('button.confirm')!

async function type(name: string): Promise<void> {
  const input = dialog()!.querySelector<HTMLInputElement>('input')!
  input.value = name
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function submit(): Promise<void> {
  dialog()!.querySelector('form')!.dispatchEvent(new Event('submit'))
  await flushPromises()
}

async function menuEntry(label: string): Promise<void> {
  const entry = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
    item.textContent?.includes(label)
  )
  entry!.click()
  await flushPromises()
}

async function showTemplates(wrapper: ReturnType<typeof mount>['wrapper']): Promise<void> {
  useWhiteboardTemplatesStore().show()
  await flushPromises()
  expect(wrapper.find('.whiteboard-templates').exists()).toBe(true)
}

describe('Als Vorlage sichern', () => {
  it('sichert ein Board über das Kachelmenü unter dem gewählten Namen und zeigt danach die Vorlagen', async () => {
    const { wrapper, saved } = mount(WhiteboardsOverview)
    await flushPromises()

    await wrapper.get('.board-tile[data-id="plan"]').trigger('contextmenu')
    await menuEntry('Als Vorlage sichern …')
    expect(dialog()!.querySelector('h1')?.textContent).toBe('Als Vorlage sichern')
    expect(dialog()!.querySelector('input')!.value).toBe('Plan')
    await type('Planung')
    await submit()

    expect(saved).toHaveBeenCalledWith({ scope: 'project', path: 'docs/plan.canvas', name: 'Planung' })
    expect(dialog()).toBeNull()
    expect(useWhiteboardTemplatesStore().shown).toBe(true)
    expect(wrapper.findAll('.template-tile').map((tile) => tile.text())).toEqual(['Retro', 'Start'])
  })

  it('zeigt vor dem Sichern das Layout mit Platzhaltern und die ersetzten Bezüge', async () => {
    const { wrapper, saved, preview } = mount(WhiteboardsOverview)
    await flushPromises()
    await wrapper.get('.board-tile[data-id="plan"]').trigger('contextmenu')
    await menuEntry('Als Vorlage sichern …')

    expect(preview).toHaveBeenCalledWith({ scope: 'project', path: 'docs/plan.canvas' })
    const box = dialog()!.querySelector('.preview-box')!
    expect(box.getAttribute('aria-label')).toBe('Vorschau')
    expect(box.textContent).toContain('Ziele')
    expect(box.textContent).toContain('1 Verweis wird neutral')
    expect([...box.querySelectorAll('.replaced li')].map((item) => item.textContent?.trim())).toEqual([
      'Datei · notiz.md'
    ])
    expect(saved).not.toHaveBeenCalled()
  })

  it('sichert erst, wenn die Vorschau da ist, auch mit Enter', async () => {
    let arrive: (result: WhiteboardTransferPreviewResult) => void = () => {}
    const { wrapper, saved } = mount(WhiteboardsOverview, undefined, () => new Promise((done) => (arrive = done)))
    await flushPromises()
    await wrapper.get('.board-tile[data-id="plan"]').trigger('contextmenu')
    await menuEntry('Als Vorlage sichern …')

    expect(confirmButton().disabled).toBe(true)
    await submit()
    expect(saved).not.toHaveBeenCalled()
    arrive(layout)
    await flushPromises()
    await submit()
    expect(saved).toHaveBeenCalledOnce()
  })

  it('nennt den Grund, wenn sich das Board nicht lesen lässt, und sperrt das Sichern', async () => {
    const { wrapper } = mount(WhiteboardsOverview, undefined, () => ({ reason: 'missing' }))
    await flushPromises()
    await wrapper.get('.board-tile[data-id="plan"]').trigger('contextmenu')
    await menuEntry('Als Vorlage sichern …')
    expect(dialog()!.querySelector('[role="alert"]')?.textContent).not.toBe('')
    expect(confirmButton().disabled).toBe(true)
  })

  it('schreibt vorher den offenen Entwurf des Boards; bleibt er ungeschrieben, sichert es nichts und sagt warum', async () => {
    const { wrapper, saved, preview } = mount(WhiteboardsOverview)
    const settle = vi.spyOn(useCanvasDocumentsStore(), 'settle').mockResolvedValueOnce(false)
    await flushPromises()
    await wrapper.get('.board-tile[data-id="plan"]').trigger('contextmenu')
    await menuEntry('Als Vorlage sichern …')
    expect(settle).toHaveBeenCalledWith({ scope: 'project', path: 'docs/plan.canvas' })
    expect(preview).not.toHaveBeenCalled()
    expect(dialog()!.textContent).toContain('Ungespeicherte Änderungen am Board')
    await submit()
    expect(saved).not.toHaveBeenCalled()

    dialog()!.querySelector<HTMLButtonElement>('.actions .button.quiet')!.click()
    await flushPromises()
    await wrapper.get('.board-tile[data-id="plan"]').trigger('contextmenu')
    await menuEntry('Als Vorlage sichern …')
    await submit()
    expect(saved).toHaveBeenCalledOnce()
  })

  it('sperrt einen vergebenen oder ungültigen Namen und zeigt einen Grund des Hauptprozesses im Dialog', async () => {
    const { wrapper, saved } = mount(WhiteboardsOverview, { refused: 'taken' })
    await flushPromises()
    await wrapper.get('.board-tile[data-id="plan"]').trigger('contextmenu')
    await menuEntry('Als Vorlage sichern …')

    await type('retro')
    expect(confirmButton().disabled).toBe(true)
    expect(dialog()!.textContent).toContain('Name bereits vergeben')
    await type('a/b')
    expect(dialog()!.textContent).toContain('Kein gültiger Dateiname')
    await type('Neu')
    await submit()

    expect(saved).toHaveBeenCalledOnce()
    expect(dialog()!.textContent).toContain('Name bereits vergeben')
    expect(useWhiteboardTemplatesStore().shown).toBe(false)
  })
})

describe('Vorlagen in der Übersicht', () => {
  it('öffnet eine Vorlage im Editor', async () => {
    const { wrapper } = mount(WhiteboardsOverview)
    await flushPromises()
    await showTemplates(wrapper)

    await wrapper.get('.template-tile[data-id="t-retro"] .tile-open').trigger('click')

    expect(useWhiteboardLibraryStore().opened).toEqual({
      scope: 'project',
      path: '.minimap/whiteboards/templates/Retro.canvas',
      name: 'Retro'
    })
  })

  it('„Verwenden“ öffnet „Neues Whiteboard“ mit der Vorlage (whiteboard-vorlagen/02)', async () => {
    const { wrapper } = mount(WhiteboardsOverview)
    await flushPromises()
    await showTemplates(wrapper)

    await wrapper.get('.template-tile[data-id="t-start"]').trigger('contextmenu')
    await menuEntry('Verwenden …')

    expect(useWhiteboardCreateDialogStore().request).toEqual({ scope: 'project', template: 't-start' })
  })

  it('benennt eine Vorlage um', async () => {
    const { wrapper, renamed } = mount(WhiteboardsOverview)
    await flushPromises()
    await showTemplates(wrapper)

    await wrapper.get('.template-tile[data-id="t-retro"]').trigger('contextmenu')
    await menuEntry('Umbenennen …')
    expect(dialog()!.querySelector('h1')?.textContent).toBe('Vorlage umbenennen')
    expect(dialog()!.querySelector('.preview-box')).toBeNull()
    await type('start')
    expect(confirmButton().disabled).toBe(true)
    await type('Rückblick')
    await submit()

    expect(renamed).toHaveBeenCalledWith({ scope: 'project', id: 't-retro', name: 'Rückblick' })
    expect(dialog()).toBeNull()
  })

  it('entfernt eine Vorlage erst nach Bestätigung; Abbrechen schickt nichts', async () => {
    const { wrapper, removed } = mount(WhiteboardsOverview)
    await flushPromises()
    await showTemplates(wrapper)
    const confirm = vi.spyOn(useDialogsStore(), 'confirm').mockResolvedValueOnce(false)

    await wrapper.get('.template-tile[data-id="t-start"]').trigger('contextmenu')
    await menuEntry('Vorlage entfernen …')
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Vorlage „Start“ entfernen?', action: 'Entfernen', destructive: true })
    )
    expect(removed).not.toHaveBeenCalled()

    confirm.mockResolvedValueOnce(true)
    await wrapper.get('.template-tile[data-id="t-start"]').trigger('contextmenu')
    await menuEntry('Vorlage entfernen …')
    expect(removed).toHaveBeenCalledWith({ scope: 'project', id: 't-start' })
  })
})

describe('Vorlagen in der Seitenleiste', () => {
  it('„Vorlagen“ zeigt die Vorlagen, „Alle Whiteboards“ wieder die Boards', async () => {
    const { wrapper } = mount(WhiteboardsPanel)
    await flushPromises()
    const templates = useWhiteboardTemplatesStore()

    await wrapper.get('li[data-key="templates"]').trigger('click')
    await flushPromises()
    expect(templates.shown).toBe(true)
    expect(wrapper.get('li[data-key="templates"]').attributes('aria-current')).toBe('true')
    expect(wrapper.get('li[data-key="all"]').attributes('aria-current')).toBeUndefined()

    await wrapper.get('li[data-key="all"]').trigger('click')
    await flushPromises()
    expect(templates.shown).toBe(false)
    expect(wrapper.get('li[data-key="all"]').attributes('aria-current')).toBe('true')
  })
})
