import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browserFocus } from '@tests/unit/browser-focus'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi, type FakeApi } from '@tests/unit/fake-api'
import { entryPath, ROOT_ENTRY } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import type {
  WhiteboardCreateResult,
  WhiteboardLibrary,
  WhiteboardScope
} from '@src/shared/contract/whiteboard-library'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWhiteboardLibraryStore } from '@src/renderer/src/stores/whiteboard-library'
import { useWhiteboardCreateDialogStore } from '@src/renderer/src/stores/whiteboard-create-dialog'
import WhiteboardCreateDialog from '@src/renderer/src/components/whiteboards/WhiteboardCreateDialog.vue'
import WhiteboardDialogs from '@src/renderer/src/components/whiteboards/WhiteboardDialogs.vue'

/** „Neues Whiteboard“: Name und Ziel prüfen, nichts überschreiben, danach öffnen (whiteboard-canvas/02), auch aus einer Vorlage (whiteboard-vorlagen/02). */

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Eine Bibliothek je Bereich; `create` legt wie der Hauptprozess an oder meldet `answer`. */
function fakeLibrary(answer?: WhiteboardCreateResult) {
  const boards: Record<WhiteboardScope, WhiteboardLibrary['boards']> = {
    project: [{ id: 'a', path: 'Whiteboards/Plan.canvas', name: 'Plan', archived: false }],
    personal: []
  }
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.library, ({ scope }) => ({
    scope,
    folder: scope === 'project' ? entryPath('Whiteboards') : ROOT_ENTRY,
    boards: [...boards[scope]],
    groups: [],
    templates: [],
    views: {},
    truncated: false
  }))
  api.answer(contract.whiteboardLibrary.create, ({ scope, name: typed }) => {
    if (answer) return answer
    const name = typed.trim()
    const prefix = scope === 'project' ? 'Whiteboards/' : ''
    const board = { id: `${prefix}${name}.canvas`, path: `${prefix}${name}.canvas`, name, archived: false }
    boards[scope].push(board)
    return { board }
  })
  return api
}

async function dialog(scope: WhiteboardScope, api: FakeApi = fakeLibrary()) {
  const { wrapper } = mountWithApp(WhiteboardCreateDialog, { api, props: { scope }, attach: true })
  mounted = wrapper
  await useWhiteboardLibraryStore().load(scope)
  await flushPromises()
  const body = new DOMWrapper(document.body)
  return { wrapper, body, api, input: body.get<HTMLInputElement>('.whiteboard-create input') }
}

const target = (body: DOMWrapper<Element>) => body.get('.whiteboard-create .target-value').text()
const submit = (body: DOMWrapper<Element>) => body.get<HTMLButtonElement>('.whiteboard-create button[type="submit"]')

describe('Dialog „Neues Whiteboard“', () => {
  it('zeigt vor dem Erstellen das Ziel im gewählten Bereich', async () => {
    const { body, input } = await dialog('project')
    expect(body.get('#whiteboard-create-title').text()).toBe('Neues Whiteboard')
    expect(target(body)).toBe('Projekt Whiteboards/')
    expect(submit(body).element.disabled).toBe(true)
    await input.setValue('Skizze')
    expect(target(body)).toBe('Projekt Whiteboards/Skizze.canvas')
  })

  it('nennt ohne lesbaren Speicherort kein Ziel, und der Grund des Anlegens bleibt im Dialog stehen', async () => {
    const api = fakeLibrary({ reason: 'denied', entry: 'ENVIRONMENT.md' })
    api.answer(contract.whiteboardLibrary.library, ({ scope }) => ({
      scope,
      boards: [],
      groups: [],
      templates: [],
      views: {},
      truncated: false
    }))
    const { body, input } = await dialog('project', api)
    await input.setValue('Skizze')
    expect(target(body)).toBe('Projekt')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(body.get('[role="alert"]').text()).toContain('ENVIRONMENT.md')
    expect(input.element.value).toBe('Skizze')
  })

  it('erlaubt im persönlichen Bereich den Namen eines Projektboards', async () => {
    const { body, input } = await dialog('personal')
    await input.setValue('Plan')
    expect(target(body)).toBe('Persönlich Plan.canvas')
    expect(body.find('[role="alert"]').exists()).toBe(false)
    expect(submit(body).element.disabled).toBe(false)
  })

  it('sperrt einen ungültigen oder vergebenen Namen und schreibt nichts', async () => {
    const { body, input, api } = await dialog('project')
    await input.setValue('a/b')
    expect(body.get('[role="alert"]').text()).toBe('Kein gültiger Dateiname')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(submit(body).element.disabled).toBe(true)
    await input.setValue('plan')
    expect(body.get('[role="alert"]').text()).toBe('Name bereits vergeben')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(api.whiteboardLibrary.create).not.toHaveBeenCalled()
  })

  it('Abbrechen schließt ohne Anlegen', async () => {
    const { wrapper, body, input, api } = await dialog('project')
    await input.setValue('Neu')
    await body.get('.whiteboard-create .actions .button.quiet').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(api.whiteboardLibrary.create).not.toHaveBeenCalled()
  })

  it('meldet eine Kollision im Hauptprozess, behält den Namen und öffnet nichts', async () => {
    const api = fakeLibrary({ reason: 'exists', entry: 'Whiteboards/Neu.canvas' })
    const { wrapper, body, input } = await dialog('project', api)
    await input.setValue('Neu')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(body.get('[role="alert"]').text()).toBe('Name bereits vergeben')
    expect(input.element.value).toBe('Neu')
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useWhiteboardLibraryStore().opened).toBeUndefined()
  })

  it('meldet einen abgewiesenen Bereich mit dem Grund', async () => {
    const api = fakeLibrary({ reason: 'denied', entry: 'Whiteboards/Neu.canvas' })
    const { body, input } = await dialog('project', api)
    await input.setValue('Neu')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(body.get('[role="alert"]').text()).toContain('Whiteboards/Neu.canvas')
  })

  it('legt an, lädt die Bibliothek neu und öffnet das Board', async () => {
    const { wrapper, body, input, api } = await dialog('project')
    await input.setValue(' Skizze ')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(api.whiteboardLibrary.create).toHaveBeenCalledWith({ scope: 'project', name: 'Skizze' })
    const library = useWhiteboardLibraryStore()
    expect(library.library?.boards.map((board) => board.name)).toEqual(['Plan', 'Skizze'])
    expect(library.opened).toEqual({ scope: 'project', path: 'Whiteboards/Skizze.canvas', name: 'Skizze' })
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

/** Eine Bibliothek mit Gruppe und zwei Vorlagen; `Alt` hat keine Datei mehr. */
function templateLibrary(options: { createGone?: boolean } = {}) {
  const templates = [
    { id: 't1', name: 'Retro', path: '.minimap/whiteboards/templates/Retro.canvas' },
    { id: 't2', name: 'Alt', path: '.minimap/whiteboards/templates/Alt.canvas' }
  ]
  const api = createFakeApi()
  api.answer(contract.whiteboardLibrary.library, ({ scope }) => ({
    scope,
    folder: scope === 'project' ? entryPath('Whiteboards') : ROOT_ENTRY,
    boards: [],
    groups: [{ id: 'g1', name: 'Produkt' }],
    templates: [...templates],
    views: {},
    truncated: false
  }))
  const copy = {
    nodes: [
      { id: 'n1', type: 'text', text: 'Ziele', x: 0, y: 0, width: 200, height: 80 },
      { id: 'n2', type: 'text', text: '', x: 240, y: 0, width: 200, height: 80 }
    ],
    edges: []
  }
  api.answer(contract.whiteboardLibrary.previewFromTemplate, ({ id }) => {
    if (id !== 't1') {
      templates.splice(1)
      return { refused: 'gone' as const }
    }
    return { text: JSON.stringify(copy), neutral: ['n2'], hash: 'h1' }
  })
  api.answer(contract.whiteboardLibrary.createFromTemplate, ({ name }) => {
    if (options.createGone) {
      templates.splice(0)
      return { refused: 'gone' as const }
    }
    const path = `Whiteboards/${name}.canvas`
    return { board: { id: path, path, name, archived: false } }
  })
  api.answer(contract.whiteboardLibrary.setBoardGroup, ({ id }) => ({ ok: true as const, id }))
  return api
}

async function templateDialog(api: FakeApi, template?: string) {
  const { wrapper } = mountWithApp(WhiteboardCreateDialog, { api, props: { scope: 'project', template }, attach: true })
  mounted = wrapper
  await useWhiteboardLibraryStore().load('project')
  await flushPromises()
  const body = new DOMWrapper(document.body)
  const selects = () => body.findAll<HTMLSelectElement>('.whiteboard-create select')
  return {
    wrapper,
    body,
    input: body.get<HTMLInputElement>('.whiteboard-create input'),
    group: () => selects()[0]!,
    template: () => selects().at(-1)!
  }
}

const options = (select: Omit<DOMWrapper<HTMLSelectElement>, 'exists'>) =>
  select.findAll('option').map((option) => option.text())

describe('Mit einer Vorlage beginnen (whiteboard-vorlagen/02)', () => {
  it('ohne Vorlagen bleibt nur die leere Canvas, ohne Vorschau', async () => {
    const { body } = await dialog('project')
    const select = body.get<HTMLSelectElement>('.whiteboard-create select')
    expect(options(select)).toEqual(['Leeres Whiteboard'])
    expect(body.find('.whiteboard-create .sample').exists()).toBe(false)
  })

  it('zeigt nur Name, Gruppe, Vorlage und die Vorschau der Kopie mit ihren Platzhaltern', async () => {
    const { body, group, template } = await templateDialog(templateLibrary())
    expect(options(group())).toEqual(['Ohne Gruppe', 'Produkt'])
    expect(options(template())).toEqual(['Leeres Whiteboard', 'Retro', 'Alt'])
    await template().setValue('t1')
    await flushPromises()
    expect(body.get('.whiteboard-create .sample').text()).toContain('Ziele')
    expect(body.get('.whiteboard-create .neutral').text()).toBe('1 Platzhalter')
    expect(body.find('.whiteboard-create input[type="checkbox"]').exists()).toBe(false)
  })

  it('erstellt die Kopie in der Gruppe und öffnet sie unmittelbar', async () => {
    const api = templateLibrary()
    const { wrapper, body, input, group } = await templateDialog(api, 't1')
    await input.setValue('Sprint')
    await group().setValue('g1')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(api.whiteboardLibrary.createFromTemplate).toHaveBeenCalledWith({
      scope: 'project',
      name: 'Sprint',
      id: 't1',
      hash: 'h1'
    })
    expect(api.whiteboardLibrary.create).not.toHaveBeenCalled()
    expect(api.whiteboardLibrary.setBoardGroup).toHaveBeenCalledWith({
      scope: 'project',
      id: 'Whiteboards/Sprint.canvas',
      path: 'Whiteboards/Sprint.canvas',
      group: 'g1'
    })
    expect(useWhiteboardLibraryStore().opened).toEqual({
      scope: 'project',
      path: 'Whiteboards/Sprint.canvas',
      name: 'Sprint'
    })
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it.each([
    [{ refused: 'gone' as const }, '„Sprint“ ohne Gruppe: Gruppe nicht mehr vorhanden'],
    [undefined, '„Sprint“ ohne Gruppe: ']
  ])('scheitert die Zuordnung zur Gruppe, öffnet das Board, und der Grund steht da', async (answer, text) => {
    const api = templateLibrary()
    api.answer(contract.whiteboardLibrary.setBoardGroup, () => {
      if (!answer) throw new Error('weg')
      return answer
    })
    const { body, input, group } = await templateDialog(api, 't1')
    await input.setValue('Sprint')
    await group().setValue('g1')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(useWhiteboardLibraryStore().opened?.name).toBe('Sprint')
    expect(useNoticesStore().items.map((notice) => notice.text)).toEqual([expect.stringContaining(text)])
  })

  it('eine fehlende Vorlage führt zurück zur Auswahl, Name und Gruppe bleiben', async () => {
    const { body, input, group, template } = await templateDialog(templateLibrary())
    await input.setValue('Sprint')
    await group().setValue('g1')
    await template().setValue('t2')
    await flushPromises()
    expect(template().element.value).toBe('')
    expect(options(template())).toEqual(['Leeres Whiteboard', 'Retro'])
    expect(body.get('[role="alert"]').text()).toBe('Vorlage nicht mehr vorhanden')
    expect(input.element.value).toBe('Sprint')
    expect(group().element.value).toBe('g1')
  })

  it('wartet mit Knopf und Enter, bis die Vorschau der gewählten Vorlage da ist', async () => {
    const api = templateLibrary()
    let arrive = () => {}
    api.answer(contract.whiteboardLibrary.previewFromTemplate, async () => {
      await new Promise<void>((done) => (arrive = done))
      return { text: '{"nodes":[],"edges":[]}', neutral: [], hash: 'h2' }
    })
    const { body, input, template } = await templateDialog(api, 't1')
    await input.setValue('Sprint')
    expect(submit(body).element.disabled).toBe(true)
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(api.whiteboardLibrary.createFromTemplate).not.toHaveBeenCalled()
    expect(api.whiteboardLibrary.create).not.toHaveBeenCalled()

    await template().setValue('')
    expect(submit(body).element.disabled).toBe(false)
    await template().setValue('t1')
    await flushPromises()
    expect(submit(body).element.disabled).toBe(true)
    arrive()
    await flushPromises()
    expect(submit(body).element.disabled).toBe(false)
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(api.whiteboardLibrary.createFromTemplate).toHaveBeenCalledOnce()
  })

  it('zeigt eine neue Vorschau und fragt erneut, wenn das Erstellen anderes ergäbe', async () => {
    const api = templateLibrary()
    const { wrapper, body, input, template } = await templateDialog(api, 't1')
    const created = { id: 'x', path: 'Whiteboards/Sprint.canvas', name: 'Sprint', archived: false }
    api.answer(contract.whiteboardLibrary.createFromTemplate, ({ hash }) =>
      hash === 'h2' ? { board: created } : { refused: 'changed' as const }
    )
    api.answer(contract.whiteboardLibrary.previewFromTemplate, () => ({
      text: '{"nodes":[],"edges":[]}',
      neutral: ['n1', 'n2'],
      hash: 'h2'
    }))
    await input.setValue('Sprint')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useWhiteboardLibraryStore().opened).toBeUndefined()
    expect(template().element.value).toBe('t1')
    expect(body.get('.whiteboard-create .neutral').text()).toBe('2 Platzhalter')
    expect(body.get('[role="alert"]').text()).toBe('Vorlage oder Verweise geändert, Vorschau neu geladen')

    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(useWhiteboardLibraryStore().opened?.name).toBe('Sprint')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('verschwindet die Vorlage vor dem Erstellen, legt es nichts an und bietet neu an', async () => {
    const api = templateLibrary({ createGone: true })
    const { wrapper, body, input, template } = await templateDialog(api, 't1')
    await input.setValue('Sprint')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(useWhiteboardLibraryStore().opened).toBeUndefined()
    expect(api.whiteboardLibrary.setBoardGroup).not.toHaveBeenCalled()
    expect(template().element.value).toBe('')
    expect(options(template())).toEqual(['Leeres Whiteboard'])
    expect(input.element.value).toBe('Sprint')
    expect(body.get('[role="alert"]').text()).toBe('Vorlage nicht mehr vorhanden')
  })
})

/** Über `WhiteboardDialogs`, das den Dialog beim Schließen im selben Zug abbaut, wie in der App (oberflaechen-architektur/74). */
describe('Fokus nach dem Dialog, der Auslöser bleibt sichtbar', () => {
  let opener: HTMLButtonElement
  beforeEach(() => {
    browserFocus()
    opener = document.createElement('button')
    document.body.append(opener)
  })
  afterEach(() => {
    opener.remove()
    vi.restoreAllMocks()
  })

  async function openFrom(answer?: WhiteboardCreateResult) {
    const { wrapper } = mountWithApp(WhiteboardDialogs, { api: fakeLibrary(answer), attach: true })
    mounted = wrapper
    await useWhiteboardLibraryStore().load('project')
    opener.focus()
    useWhiteboardCreateDialogStore().show({ scope: 'project' })
    const body = new DOMWrapper(document.body)
    await vi.waitFor(() => expect(body.find('.whiteboard-create').exists()).toBe(true))
    await flushPromises()
    expect(document.activeElement).toBe(body.get('.whiteboard-create input').element)
    return body
  }

  async function create(body: DOMWrapper<Element>) {
    await body.get('.whiteboard-create input').setValue('Skizze')
    await body.get('.whiteboard-create form').trigger('submit')
    await flushPromises()
  }

  it('nach dem Anlegen nicht auf dem Auslöser: Die Tasten erreichen das neue Board', async () => {
    const body = await openFrom()
    await create(body)
    expect(useWhiteboardLibraryStore().opened?.name).toBe('Skizze')
    expect(body.find('.whiteboard-create').exists()).toBe(false)
    expect(document.activeElement).toBe(document.body)
  })

  it('nach „Abbrechen“ auf dem Auslöser', async () => {
    const body = await openFrom()
    await body.get('.whiteboard-create .actions .button.quiet').trigger('click')
    expect(body.find('.whiteboard-create').exists()).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('nach einem gescheiterten Anlegen und Esc auf dem Auslöser', async () => {
    const body = await openFrom({ reason: 'exists', entry: 'Whiteboards/Skizze.canvas' })
    await create(body)
    await body.get('.whiteboard-create').trigger('cancel')
    expect(body.find('.whiteboard-create').exists()).toBe(false)
    expect(document.activeElement).toBe(opener)
  })
})
