import { describe, expect, it, vi } from 'vitest'
import type { WorkflowConfig, WorkflowConfigState } from '@src/shared/workflow/model'
import EpicDialogs from '@src/renderer/src/components/workflow/EpicDialogs.vue'
import { seedWorkflow, settle } from './test-support'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { feature } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'

const epics = [
  { id: 'welt', title: 'Welt', description: 'Karte und Dorf.' },
  { id: 'farm', title: 'Farm', description: '' }
]
const features = [
  feature({ id: 'dorf', title: 'Dorf', path: '.scratch/dorf', epic: 'welt', specHash: 'h-dorf' }),
  feature({ id: 'wege', title: 'Wege', path: '.scratch/wege', epic: 'welt', specHash: 'h-wege' }),
  feature({ id: 'acker', title: 'Acker', path: '.scratch/acker', epic: 'farm', specHash: 'h-acker' }),
  feature({ id: 'ideen', title: 'Ideen', path: '.scratch/ideen', specHash: 'h-ideen' }),
  feature({ id: 'notizen', title: 'Notizen', path: '.scratch/notizen', specHash: '' }),
  feature({ id: 'portale', title: 'Portale', path: '.scratch/portale', epic: 'aussenwelt', specHash: 'h-portale' })
]

type Dialog = NonNullable<ReturnType<typeof useWorkflowDialogsStore>['epicDialog']>

function mountDialog(dialog: Dialog) {
  const seeded = seedWorkflow({ config: { epics }, snapshot: { features } })
  useWorkflowDialogsStore(seeded.pinia).epicDialog = dialog
  const mounted = mountWithApp(EpicDialogs, { pinia: seeded.pinia, attach: true })
  // Das Speichern der Konfiguration gibt den neuen Stand zurück, wie der Hauptprozess.
  mounted.api.workflow.saveConfig.mockImplementation(({ config }) =>
    Promise.resolve({
      kind: 'saved',
      state: { config: config as WorkflowConfig, source: 'repo', hash: 'h2' } as WorkflowConfigState
    })
  )
  mounted.api.workflow.assignEpic.mockImplementation(({ features: wanted }) =>
    Promise.resolve(wanted.map(({ feature: id }) => ({ feature: id, result: { kind: 'saved' as const } })))
  )
  return { ...mounted, ...seeded, notice: () => useNoticesStore(seeded.pinia).notice?.text }
}

type Wrapper = ReturnType<typeof mountDialog>['wrapper']
const submit = (wrapper: Wrapper) => wrapper.get('button[type="submit"]')
const send = async (wrapper: Wrapper) => {
  await wrapper.get('form').trigger('submit')
  await settle()
}

describe('Neues Epic', () => {
  it('zeigt die ID, die aus dem Titel entsteht, und legt das Epic an: Eintrag in epics, danach öffnet es sich', async () => {
    const { wrapper, api, workflow, notice } = mountDialog({ kind: 'new' })
    expect(wrapper.get('h1').text()).toBe('Neues Epic')
    expect(document.activeElement).toBe(wrapper.get('input[type="text"]').element)
    await wrapper.get('input[type="text"]').setValue('Farm und Wirtschaft')
    await wrapper.get('textarea').setValue('Felder\nund Tiere.')
    expect(wrapper.get('.path').text()).toBe('farm-und-wirtschaft')
    await send(wrapper)
    const written = api.workflow.saveConfig.mock.calls[0]![0].config.epics
    expect(written.at(-1)).toEqual({
      id: 'farm-und-wirtschaft',
      title: 'Farm und Wirtschaft',
      description: 'Felder und Tiere.'
    })
    expect(written.slice(0, 2)).toEqual(epics)
    expect(api.workflow.assignEpic).not.toHaveBeenCalled()
    expect(useWorkflowDialogsStore().epicDialog).toBeUndefined()
    expect(workflow.epicId).toBe('farm-und-wirtschaft')
    expect(workflow.view).toBe('features')
    expect(notice()).toContain('Farm und Wirtschaft')
    wrapper.unmount()
  })

  it('vergibt bei Kollision -2 und braucht einen Titel', async () => {
    const { wrapper, api } = mountDialog({ kind: 'new' })
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    await wrapper.get('input[type="text"]').setValue('Welt')
    expect(wrapper.get('.path').text()).toBe('welt-2')
    await send(wrapper)
    expect(api.workflow.saveConfig.mock.calls[0]![0].config.epics.at(-1)!.id).toBe('welt-2')
    wrapper.unmount()
  })

  it('bleibt offen und nennt den Grund, wenn die Konfiguration inzwischen geändert wurde', async () => {
    const { wrapper, api, workflow } = mountDialog({ kind: 'new' })
    api.workflow.saveConfig.mockResolvedValue({
      kind: 'changed',
      state: { config: workflow.config!, source: 'repo', hash: 'h9' } as WorkflowConfigState
    })
    await wrapper.get('input[type="text"]').setValue('Neu')
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('inzwischen geändert')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'new' })
    wrapper.unmount()
  })
})

describe('Epic eintragen', () => {
  it('sagt lesbar, wenn die ID aus einer von Hand geschriebenen epic:-Zeile keine gültige Epic-ID ist', async () => {
    const { wrapper, api } = mountDialog({ kind: 'register', id: 'Mein Epic' })
    await wrapper.get('input[type="text"]').setValue('Mein Epic')
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('keine gültige Epic-ID')
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('trägt ein nur über epic: bekanntes Epic mit seiner ID ein', async () => {
    const { wrapper, api } = mountDialog({ kind: 'register', id: 'aussenwelt' })
    expect(wrapper.get('h1').text()).toBe('Epic „aussenwelt“ eintragen')
    expect(wrapper.get('.path').text()).toBe('aussenwelt')
    await wrapper.get('input[type="text"]').setValue('Außenwelt')
    await send(wrapper)
    expect(api.workflow.saveConfig.mock.calls[0]![0].config.epics.at(-1)).toEqual({
      id: 'aussenwelt',
      title: 'Außenwelt',
      description: ''
    })
    expect(useWorkflowDialogsStore().epicDialog).toBeUndefined()
    wrapper.unmount()
  })
})

describe('Epic bearbeiten', () => {
  it('ändert Titel und Beschreibung, ohne eine spec.md anzufassen; die ID bleibt', async () => {
    const { wrapper, api } = mountDialog({ kind: 'edit', id: 'welt' })
    expect((wrapper.get('input[type="text"]').element as HTMLInputElement).value).toBe('Welt')
    expect(wrapper.get('.path').text()).toBe('welt')
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    await wrapper.get('input[type="text"]').setValue('Weltkarte')
    expect(submit(wrapper).attributes('disabled')).toBeUndefined()
    await send(wrapper)
    expect(api.workflow.saveConfig.mock.calls[0]![0].config.epics).toEqual([
      { id: 'welt', title: 'Weltkarte', description: 'Karte und Dorf.' },
      epics[1]
    ])
    expect(api.workflow.assignEpic).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('führt über „Epic löschen …“ zur Rückfrage', async () => {
    const { wrapper } = mountDialog({ kind: 'edit', id: 'welt' })
    const remove = wrapper.get('button.danger-text')
    expect(remove.text()).toBe('Epic löschen …')
    await remove.trigger('click')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'delete', id: 'welt' })
    await settle()
    expect(wrapper.get('h1').text()).toBe('Epic „Welt“ löschen?')
    wrapper.unmount()
  })
})

describe('Epic löschen', () => {
  it('fragt nach, nennt die betroffenen spec.md und sagt, dass die Tickets bleiben', () => {
    const { wrapper } = mountDialog({ kind: 'delete', id: 'welt' })
    expect(wrapper.get('.question').text()).toBe(
      '2 Features kommen zurück in die Übersicht, ihre Tickets bleiben unverändert.'
    )
    expect(wrapper.findAll('.affected li').map((item) => item.text())).toEqual(['Dorfdorf/spec.md', 'Wegewege/spec.md'])
    expect(wrapper.get('.detail').text()).toContain('epic: "welt"')
    // Der sichere Weg ist vorgewählt: Abbrechen hat den Fokus.
    expect(document.activeElement?.textContent).toContain('Abbrechen')
    wrapper.unmount()
  })

  it('entfernt den Eintrag und die Zeile epic: der Features, sonst nichts', async () => {
    const { wrapper, api, notice } = mountDialog({ kind: 'delete', id: 'welt' })
    useWorkflowNavigationStore().showEpic('welt')
    await send(wrapper)
    expect(api.workflow.saveConfig.mock.calls[0]![0].config.epics).toEqual([epics[1]])
    expect(api.workflow.assignEpic).toHaveBeenCalledWith({
      epic: '',
      features: [
        { feature: 'dorf', hash: 'h-dorf' },
        { feature: 'wege', hash: 'h-wege' }
      ]
    })
    expect(useWorkflowDialogsStore().epicDialog).toBeUndefined()
    expect(notice()).toBe('Epic Welt gelöscht. 2 Features stehen wieder direkt in der Übersicht.')
    wrapper.unmount()
  })

  it('nennt das Feature, dessen spec.md sich geändert hat; der Eintrag ist trotzdem entfernt', async () => {
    const { wrapper, api, workflow, notice } = mountDialog({ kind: 'delete', id: 'welt' })
    api.workflow.assignEpic.mockResolvedValue([
      { feature: 'dorf', result: { kind: 'saved' } },
      { feature: 'wege', result: { kind: 'changed' } }
    ])
    await send(wrapper)
    expect(workflow.config?.epics.map(({ id }) => id)).toEqual(['farm'])
    expect(notice()).toContain('bei Wege blieb epic: in der spec.md stehen')
    expect(notice()).not.toContain('Dorf')
    wrapper.unmount()
  })

  it('bleibt offen, wenn der Eintrag nicht entfernt werden konnte, und fasst keine spec.md an', async () => {
    const { wrapper, api } = mountDialog({ kind: 'delete', id: 'welt' })
    api.workflow.saveConfig.mockResolvedValue({ kind: 'failed', reason: 'no-space', entry: '.minimap/workflow.json' })
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('.minimap/workflow.json: Es ist kein Speicherplatz mehr frei.')
    expect(api.workflow.assignEpic).not.toHaveBeenCalled()
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'delete', id: 'welt' })
    wrapper.unmount()
  })

  it('sagt bei einem leeren Epic, dass nur der Eintrag verschwindet', () => {
    const { wrapper } = mountDialog({ kind: 'delete', id: 'unbekannt' })
    expect(wrapper.find('.affected').exists()).toBe(false)
    expect(wrapper.get('.question').text()).toContain('Nur sein Eintrag')
    wrapper.unmount()
  })
})

describe('„Epic …“ an einem Feature', () => {
  const radios = (wrapper: Wrapper) => wrapper.findAll<HTMLInputElement>('input[type="radio"]')

  it('listet „Kein Epic“, die Epics und „Neues Epic …“ und kennzeichnet das aktuelle mit „· aktuell“', () => {
    const { wrapper } = mountDialog({ kind: 'pick', feature: 'dorf' })
    expect(wrapper.get('h1').text()).toBe('Epic für „Dorf“')
    expect(wrapper.findAll('.choice-title').map((title) => title.text())).toEqual([
      'Kein Epic',
      'Welt · aktuell',
      'Farm',
      'aussenwelt (nicht eingetragen)',
      'Neues Epic …'
    ])
    expect(radios(wrapper).map((radio) => radio.element.checked)).toEqual([false, true, false, false, false])
    // Die Tastatur beginnt auf dem aktuellen Epic.
    expect(document.activeElement).toBe(radios(wrapper)[1]!.element)
    wrapper.unmount()
  })

  it('ordnet dem gewählten Epic zu: nur die Zeile epic:', async () => {
    const { wrapper, api, notice } = mountDialog({ kind: 'pick', feature: 'ideen' })
    await radios(wrapper)[2]!.setValue(true)
    await send(wrapper)
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    expect(api.workflow.assignEpic).toHaveBeenCalledWith({
      epic: 'farm',
      features: [{ feature: 'ideen', hash: 'h-ideen' }]
    })
    expect(notice()).toBe('Ideen gehört jetzt zu Farm.')
    wrapper.unmount()
  })

  it('entfernt mit „Kein Epic“ die Zeile', async () => {
    const { wrapper, api, notice } = mountDialog({ kind: 'pick', feature: 'dorf' })
    await radios(wrapper)[0]!.setValue(true)
    await send(wrapper)
    expect(api.workflow.assignEpic).toHaveBeenCalledWith({ epic: '', features: [{ feature: 'dorf', hash: 'h-dorf' }] })
    expect(notice()).toBe('Dorf steht wieder direkt in der Übersicht.')
    wrapper.unmount()
  })

  it('legt mit „Neues Epic …“ erst den Eintrag an und ordnet das Feature dann zu', async () => {
    const { wrapper, api } = mountDialog({ kind: 'pick', feature: 'notizen' })
    expect(wrapper.find('.new-epic-fields').exists()).toBe(false)
    await radios(wrapper)[4]!.setValue(true)
    await settle()
    expect(wrapper.find('.new-epic-fields').exists()).toBe(true)
    // Ohne Titel: Hinweis, nichts geschrieben.
    await send(wrapper)
    expect(wrapper.get('small.error').text()).toBe('Das neue Epic braucht einen Titel.')
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()

    const [title, description] = wrapper.findAll('.new-epic-fields input')
    await title!.setValue('Später')
    await description!.setValue('Irgendwann.')
    expect(wrapper.get('.new-epic-fields > small').text()).toBe('ID: spaeter (bleibt fest)')
    await send(wrapper)
    expect(api.workflow.saveConfig.mock.calls[0]![0].config.epics.at(-1)).toEqual({
      id: 'spaeter',
      title: 'Später',
      description: 'Irgendwann.'
    })
    // Ein Feature ohne spec.md: der Hash ist leer, der Hauptprozess legt sie an.
    expect(api.workflow.assignEpic).toHaveBeenCalledWith({
      epic: 'spaeter',
      features: [{ feature: 'notizen', hash: '' }]
    })
    expect(useWorkflowDialogsStore().epicDialog).toBeUndefined()
    wrapper.unmount()
  })

  it('legt bei einem zweiten Versuch kein zweites Epic an, wenn das Zuordnen scheiterte', async () => {
    const { wrapper, api } = mountDialog({ kind: 'pick', feature: 'ideen' })
    api.workflow.assignEpic.mockResolvedValueOnce([{ feature: 'ideen', result: { kind: 'changed' } }])
    await radios(wrapper)[4]!.setValue(true)
    await settle()
    await wrapper.get('.new-epic-fields input').setValue('Neu')
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('Ideen')
    await send(wrapper)
    expect(api.workflow.saveConfig).toHaveBeenCalledTimes(1)
    expect(api.workflow.assignEpic).toHaveBeenLastCalledWith({
      epic: 'neu',
      features: [{ feature: 'ideen', hash: 'h-ideen' }]
    })
    wrapper.unmount()
  })
})

describe('„Epic …“: Abbruch nach gescheitertem Zuordnen (workflow-board/50)', () => {
  it('nimmt das eben angelegte leere Epic wieder heraus', async () => {
    const { wrapper, api } = mountDialog({ kind: 'pick', feature: 'ideen' })
    api.workflow.assignEpic.mockResolvedValueOnce([{ feature: 'ideen', result: { kind: 'changed' } }])
    await wrapper.findAll<HTMLInputElement>('input[type="radio"]')[4]!.setValue(true)
    await settle()
    await wrapper.get('.new-epic-fields input').setValue('Neu')
    await send(wrapper)
    expect(api.workflow.saveConfig).toHaveBeenCalledTimes(1)
    await wrapper
      .findAll('button')
      .find((one) => one.text().startsWith('Abbrechen'))!
      .trigger('click')
    await settle()
    expect(api.workflow.saveConfig).toHaveBeenCalledTimes(2)
    expect(api.workflow.saveConfig.mock.calls[1]![0].config.epics.map(({ id }) => id)).toEqual(['welt', 'farm'])
    wrapper.unmount()
  })
})

describe('„Features zuordnen“ (Entscheidung 21)', () => {
  const rows = (wrapper: Wrapper) => wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')
  const groupOf = (wrapper: Wrapper, name: string) => wrapper.get(`[aria-label="${name}"]`)

  it('fokussiert die Suche und zeigt zuerst „Ohne Epic“ offen, die anderen Epics zugeklappt mit Zahl', () => {
    const { wrapper } = mountDialog({ kind: 'assign', id: 'welt' })
    expect(wrapper.get('h1').text()).toBe('Features in „Welt“')
    const search = wrapper.get('input[type="search"]')
    expect(document.activeElement).toBe(search.element)
    expect(search.attributes('placeholder')).toBe('4 Features durchsuchen')
    expect(wrapper.get('.choice-group').text()).toBe('Ohne Epic (2)')
    const folded = wrapper.findAll('details')
    expect(folded.map((one) => one.get('summary').text().replace(/\s+/g, ' '))).toEqual([
      'In Farm (1) · wechseln von dort',
      'In aussenwelt (1) · wechseln von dort'
    ])
    expect(folded.every((one) => !(one.element as HTMLDetailsElement).open)).toBe(true)
    // Features des Ziel-Epics stehen nicht darin.
    expect(wrapper.text()).not.toContain('Dorf')
    expect(wrapper.get('.assign-foot').text()).toContain('0 ausgewählt')
    wrapper.unmount()
  })

  it('klappt Gruppen mit Treffern bei der Suche auf; Gewähltes bleibt sichtbar', async () => {
    const { wrapper } = mountDialog({ kind: 'assign', id: 'welt' })
    await rows(wrapper)[0]!.setValue(true)
    await wrapper.get('input[type="search"]').setValue('acker')
    const farm = groupOf(wrapper, 'In Farm')
    expect((farm.element as HTMLDetailsElement).open).toBe(true)
    expect(farm.isVisible()).toBe(true)
    expect(groupOf(wrapper, 'In aussenwelt').attributes('style')).toContain('display: none')
    // „Ideen“ passt nicht, ist aber gewählt und bleibt.
    expect(wrapper.get('.choice-group-wrap').text()).toContain('Ideen')
    expect(wrapper.get('.choice-group-wrap').text()).not.toContain('Notizen')
    wrapper.unmount()
  })

  it('sagt „Kein Feature passt.“, wenn die Suche nichts findet', async () => {
    const { wrapper } = mountDialog({ kind: 'assign', id: 'welt' })
    await wrapper.get('input[type="search"]').setValue('gibtsnicht')
    expect(wrapper.get('.choice-empty').text()).toBe('Kein Feature passt.')
    wrapper.unmount()
  })

  it('springt mit Pfeil nach unten aus der Suche ins erste Kästchen und zählt „n ausgewählt“', async () => {
    const { wrapper } = mountDialog({ kind: 'assign', id: 'welt' })
    await wrapper.get('input[type="search"]').trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows(wrapper)[0]!.element)
    await rows(wrapper)[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows(wrapper)[1]!.element)
    await rows(wrapper)[1]!.trigger('keydown', { key: 'ArrowUp' })
    await rows(wrapper)[0]!.trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(wrapper.get('input[type="search"]').element)
    await rows(wrapper)[0]!.setValue(true)
    await rows(wrapper)[1]!.setValue(true)
    expect(wrapper.get('.assign-foot').text()).toContain('2 ausgewählt')
    wrapper.unmount()
  })

  it('ordnet die gewählten Features zu, auch aus einem anderen Epic, und meldet es', async () => {
    const { wrapper, api, notice } = mountDialog({ kind: 'assign', id: 'welt' })
    expect(submit(wrapper).attributes('disabled')).toBeDefined()
    await rows(wrapper)[1]!.setValue(true)
    await wrapper.get('summary').trigger('click')
    await rows(wrapper)[2]!.setValue(true)
    await send(wrapper)
    expect(api.workflow.assignEpic).toHaveBeenCalledWith({
      epic: 'welt',
      features: [
        { feature: 'notizen', hash: '' },
        { feature: 'acker', hash: 'h-acker' }
      ]
    })
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    expect(useWorkflowDialogsStore().epicDialog).toBeUndefined()
    expect(notice()).toBe('2 Features in Welt zugeordnet.')
    wrapper.unmount()
  })

  it('nennt Features, deren spec.md sich geändert hat, und bleibt offen', async () => {
    const { wrapper, api } = mountDialog({ kind: 'assign', id: 'welt' })
    api.workflow.assignEpic.mockResolvedValue([{ feature: 'ideen', result: { kind: 'changed' } }])
    await rows(wrapper)[0]!.setValue(true)
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('Bei Ideen blieb die spec.md unverändert')
    expect(useWorkflowDialogsStore().epicDialog).toEqual({ kind: 'assign', id: 'welt' })
    wrapper.unmount()
  })

  it('behält nach einem Teilergebnis nur die gescheiterten Features gewählt', async () => {
    const { wrapper, api } = mountDialog({ kind: 'assign', id: 'welt' })
    api.workflow.assignEpic.mockResolvedValue([
      { feature: 'ideen', result: { kind: 'saved' } },
      { feature: 'notizen', result: { kind: 'changed' } }
    ])
    await rows(wrapper)[0]!.setValue(true)
    await rows(wrapper)[1]!.setValue(true)
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('Bei Notizen blieb die spec.md unverändert')
    expect(wrapper.get('.assign-foot').text()).toContain('1 ausgewählt')
    expect(rows(wrapper).map((row) => row.element.checked)).toEqual([false, true, false, false])
    wrapper.unmount()
  })

  it('klappt alle Gruppen auf, wenn es keine Features ohne Epic gibt', () => {
    const seeded = seedWorkflow({ config: { epics }, snapshot: { features: features.filter((one) => one.epic) } })
    useWorkflowDialogsStore(seeded.pinia).epicDialog = { kind: 'assign', id: 'welt' }
    const { wrapper } = mountWithApp(EpicDialogs, { pinia: seeded.pinia, attach: true })
    expect(wrapper.findAll('details').every((one) => (one.element as HTMLDetailsElement).open)).toBe(true)
    wrapper.unmount()
  })

  it('läuft ohne Mehrfachauswahl, wenn es keine anderen Features gibt', () => {
    const seeded = seedWorkflow({
      config: { epics },
      snapshot: { features: features.filter((one) => one.epic === 'welt') }
    })
    useWorkflowDialogsStore(seeded.pinia).epicDialog = { kind: 'assign', id: 'welt' }
    const { wrapper } = mountWithApp(EpicDialogs, { pinia: seeded.pinia, attach: true })
    expect(wrapper.find('input[type="search"]').exists()).toBe(false)
    expect(wrapper.get('.choice-empty').text()).toBe('Es gibt keine anderen Features.')
    wrapper.unmount()
  })
})

describe('Schließen', () => {
  it('Abbrechen schließt ohne zu schreiben', async () => {
    const { wrapper, api } = mountDialog({ kind: 'edit', id: 'welt' })
    await wrapper.get('input[type="text"]').setValue('Anders')
    const cancel = wrapper.findAll('button').find((button) => button.text().startsWith('Abbrechen'))!
    await cancel.trigger('click')
    expect(useWorkflowDialogsStore().epicDialog).toBeUndefined()
    expect(api.workflow.saveConfig).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('zeigt einen geworfenen Fehler beim Speichern lesbar', async () => {
    const { wrapper, api } = mountDialog({ kind: 'edit', id: 'welt' })
    api.workflow.saveConfig.mockRejectedValue(new Error('Verbindung weg'))
    await wrapper.get('input[type="text"]').setValue('Anders')
    await send(wrapper)
    expect(wrapper.get('.error').text()).toContain('Verbindung weg')
    vi.restoreAllMocks()
    wrapper.unmount()
  })
})
