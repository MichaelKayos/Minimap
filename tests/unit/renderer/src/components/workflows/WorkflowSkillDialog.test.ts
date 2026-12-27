import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import WorkflowsView from '@src/renderer/src/components/workflows/WorkflowsView.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { workflows, type WorkflowDocument } from '@src/shared/contract/workflows'
import { providers } from '@src/shared/contract/providers'
import { targets as providerTargets } from '@src/shared/provider-settings'
import { workflowPreview } from '@src/shared/workflows/preview'
import { lineDiff } from '@src/shared/util/line-diff'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { SkillInstallState, SkillStatus, SkillTargetStatus } from '@src/shared/workflows/skill'

const definition: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  nodes: [{ kind: 'prompt', id: 'draft', name: 'Entwurf', x: 0, y: 0, width: 10, height: 10 }],
  flows: [],
  lanes: []
}
const doc = (file: string, version?: string): WorkflowDocument => ({
  file,
  revision: '1',
  metadata: { targetNamespace: 'urn:test' },
  definition: { ...definition, ...(version && { version }) }
})
const docs = [doc('Review.bpmn'), doc('a.published.bpmn', 'v1'), doc('b.published.bpmn', 'v2')]

function target(name: 'claude' | 'agents', status: SkillInstallState, more: Partial<SkillTargetStatus> = {}) {
  return {
    target: name,
    folder: 'review',
    status,
    token: 'w-' + name,
    removeToken: 'r-' + name,
    changes: [{ path: 'SKILL.md', change: 'added', diff: lineDiff('', '---\nname: review\n---\n') }],
    removes: ['SKILL.md'],
    rename: null,
    errors: [],
    hints: [],
    language: status.state === 'current' ? 'de' : null,
    unchanged: status.state === 'current',
    lost: null,
    ...more
  } satisfies SkillTargetStatus
}
const missing = { state: 'missing' } as const
const current = { state: 'current' } as const

function setup(states: (language: string) => SkillStatus, connected = [providerTargets.background]) {
  const api = createFakeApi()
  let state = states
  api.answer(workflows.list, () => ({
    items: docs.map(({ file, revision, definition: d }) => ({
      file,
      revision,
      id: d.id,
      name: d.name,
      version: d.version,
      archived: false,
      preview: workflowPreview(d)
    })),
    problems: []
  }))
  api.answer(
    workflows.open,
    ({ file }) => docs.find((item) => item.file === file) ?? { reason: 'missing', entry: file }
  )
  api.answer(workflows.skillState, ({ language }) => state(language ?? 'de'))
  api.answer(workflows.skillWrite, ({ targets }) => ({
    results: targets.map(({ target: t }) => ({ target: t, ok: true as const }))
  }))
  api.answer(workflows.skillRemove, ({ targets }) => ({
    results: targets.map(({ target: t }) => ({ target: t, ok: true as const }))
  }))
  api.answer(providers.targets, () => connected)
  const { wrapper } = mountWithApp(WorkflowsView, {
    props: { environmentPath: '/eins' },
    attach: true,
    api,
    stubs: { WorkflowCanvas: true }
  })
  return { wrapper, api, main: useViewStore(), next: (s: typeof states) => (state = s) }
}

async function openMenu(wrapper: ReturnType<typeof setup>['wrapper'], version: string) {
  const card = wrapper.findAll('.entry').find((entry) => entry.text().includes('Veröffentlicht · ' + version))
  if (!card) throw new Error('Karte fehlt')
  await card.get('.more').trigger('click')
  await flushPromises()
}
const actions = (wrapper: ReturnType<typeof setup>['wrapper']) =>
  wrapper.findAll('dialog [data-action^=skill-]').map((button) => button.text())

describe('Als Skill speichern in der Bibliothek', () => {
  it('bietet den Skill nur an der neuesten Fassung an, wählt nach dem Anbieter vor und schreibt nach dem Diff', async () => {
    const { wrapper, api, main } = setup(() => ({
      name: 'review',
      targets: [target('claude', missing), target('agents', missing)]
    }))
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Skill ·')
    await openMenu(wrapper, 'v1')
    expect(actions(wrapper)).toEqual([])
    await wrapper.get('dialog .close').trigger('click')
    await flushPromises()
    await openMenu(wrapper, 'v2')
    expect(actions(wrapper)).toEqual(['Als Skill speichern …'])
    await wrapper.get('dialog [data-action=skill-save]').trigger('click')
    await flushPromises()
    const dialog = wrapper.get('dialog.workflow-skill')
    expect(dialog.get('h1').text()).toBe('Als Skill speichern')
    expect(document.activeElement?.textContent?.trim()).toBe('Deutsch')
    expect(api.workflows.skillState).toHaveBeenLastCalledWith({ id: 'review', version: 'v2', language: 'de' })
    const boxes = dialog.findAll<HTMLInputElement>('input[type=checkbox]')
    expect(boxes.map((box) => box.element.checked)).toEqual([true, false])
    expect(dialog.text()).toContain('.claude/skills/review/')
    expect(dialog.text()).toContain('nicht eingerichtet')
    expect(dialog.text()).toContain('Claude Code')
    expect(dialog.text()).toContain('Codex · Gemini · weitere')
    // Das ungewählte Ziel bleibt bei seiner Kopfzeile: ein Diff, der des gewählten.
    expect(dialog.findAll('table').length).toBe(1)
    expect(dialog.get('.skill-diff .paths').text()).toBe('.claude/skills/review/')
    await dialog.get('form').trigger('submit')
    await flushPromises()
    expect(api.workflows.skillWrite).toHaveBeenCalledWith({
      id: 'review',
      version: 'v2',
      language: 'de',
      replace: false,
      targets: [{ target: 'claude', token: 'w-claude' }]
    })
    expect(wrapper.find('dialog.workflow-skill').exists()).toBe(false)
    // Den Fokus gibt erst das native `<dialog>` zurück (happy-dom nicht); die Journey prüft ihn im Fenster.
    expect(wrapper.find('dialog').exists()).toBe(false)
    wrapper.unmount()
  })

  it('ein Skill in der anderen Sprache ist an der Zeile aktuell und öffnet in seiner Sprache', async () => {
    const english = { language: 'en' as const }
    const { wrapper, api, main } = setup((language) => ({
      name: 'review',
      targets: [
        target('claude', current, { ...english, unchanged: language === 'en' }),
        target('agents', current, { ...english, unchanged: language === 'en' })
      ]
    }))
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    expect(wrapper.text()).toContain('Skill · aktuell')
    await openMenu(wrapper, 'v2')
    await wrapper.get('dialog [data-action=skill-update]').trigger('click')
    await flushPromises()
    expect(api.workflows.skillState).toHaveBeenLastCalledWith({ id: 'review', version: 'v2', language: 'en' })
    const dialog = wrapper.get('dialog.workflow-skill')
    expect(dialog.get('[aria-pressed=true]').text()).toBe('English')
    expect(dialog.findAll<HTMLInputElement>('input[type=checkbox]').map((box) => box.element.disabled)).toEqual([
      true,
      true
    ])
    await dialog.findAll('.segmented button')[0]?.trigger('click')
    await flushPromises()
    expect(dialog.text()).toContain('aktuell · English')
    expect(dialog.findAll<HTMLInputElement>('input[type=checkbox]').map((box) => box.element.checked)).toEqual([
      false,
      false
    ])
    wrapper.unmount()
  })

  it('bietet ohne gelesenen Stand keinen Eintrag für den Skill', async () => {
    const { wrapper, api, main } = setup(() => ({ name: 'review', targets: [] }))
    api.answer(workflows.skillState, () => Promise.reject(new Error('weg')))
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    await openMenu(wrapper, 'v2')
    expect(actions(wrapper)).toEqual([])
    wrapper.unmount()
  })

  it('liest in der gewählten Sprache neu und schreibt mit ihr', async () => {
    const { wrapper, api, main } = setup(
      (language) => ({ name: 'review', targets: [target('claude', missing, { token: 'w-' + language })] }),
      [providerTargets.chat]
    )
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    await openMenu(wrapper, 'v2')
    await wrapper.get('dialog [data-action=skill-save]').trigger('click')
    await flushPromises()
    const dialog = wrapper.get('dialog.workflow-skill')
    // Nur Codex ist verbunden: `.claude/skills/` ist nicht vorgewählt.
    expect(dialog.get('[type=submit]').attributes('disabled')).toBeDefined()
    await dialog.get('input[type=checkbox]').setValue(true)
    await dialog.findAll('.segmented button')[1]?.trigger('click')
    await flushPromises()
    expect(api.workflows.skillState).toHaveBeenLastCalledWith({ id: 'review', version: 'v2', language: 'en' })
    await dialog.get('form').trigger('submit')
    await flushPromises()
    expect(api.workflows.skillWrite).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'en', targets: [{ target: 'claude', token: 'w-en' }] })
    )
    wrapper.unmount()
  })

  it('sperrt bei Formfehlern, nicht bei Hinweisen, und zeigt fremde Ordner ohne Wahl', async () => {
    const { wrapper, main, next } = setup(() => ({
      name: 'review',
      targets: [
        target('claude', missing, { errors: [{ reason: 'too-many-lines', lines: 612 }] }),
        target('agents', { state: 'foreign', reason: 'unmarked' })
      ]
    }))
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    await openMenu(wrapper, 'v2')
    await wrapper.get('dialog [data-action=skill-save]').trigger('click')
    await flushPromises()
    let dialog = wrapper.get('dialog.workflow-skill')
    expect(dialog.text()).toContain('SKILL.md zu lang · 612 / 500 Zeilen')
    expect(dialog.text()).toContain('fremd · ohne Marker')
    expect(dialog.findAll('input[type=checkbox]')[1]?.attributes('disabled')).toBeDefined()
    expect(dialog.get('[type=submit]').attributes('disabled')).toBeDefined()
    await dialog.get('.close').trigger('click')
    next(() => ({
      name: 'review',
      targets: [target('claude', missing, { hints: [{ reason: 'loop-without-limit', flowId: 'zurueck' }] })]
    }))
    await openMenu(wrapper, 'v2')
    await wrapper.get('dialog [data-action=skill-save]').trigger('click')
    await flushPromises()
    dialog = wrapper.get('dialog.workflow-skill')
    expect(dialog.text()).toContain('Grenze setzen · zurueck')
    expect(dialog.get('[type=submit]').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('zeigt an der Zeile das ungünstigere Wort, bietet Aktualisieren und ersetzt Abweichendes nur ausdrücklich', async () => {
    const edited = { state: 'modified', reason: 'edited' } as const
    const { wrapper, api, main } = setup(() => ({
      name: 'review',
      targets: [target('claude', { state: 'current' }), target('agents', edited)]
    }))
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    expect(wrapper.text()).toContain('Skill · abweichend')
    await openMenu(wrapper, 'v2')
    expect(actions(wrapper)).toEqual(['Skill aktualisieren …', 'Skill entfernen …'])
    await wrapper.get('dialog [data-action=skill-update]').trigger('click')
    await flushPromises()
    const dialog = wrapper.get('dialog.workflow-skill')
    const [current, modified] = dialog.findAll<HTMLInputElement>('input[type=checkbox]')
    if (!current || !modified) throw new Error('Ziele fehlen')
    expect(current.attributes('disabled')).toBeDefined()
    expect(modified.element.checked).toBe(false)
    await modified.setValue(true)
    expect(dialog.get('[type=submit]').text()).toContain('Ersetzen')
    expect(dialog.get('[type=submit]').classes()).toContain('danger')
    await dialog.get('form').trigger('submit')
    await flushPromises()
    expect(api.workflows.skillWrite).toHaveBeenCalledWith(
      expect.objectContaining({ replace: true, targets: [{ target: 'agents', token: 'w-agents' }] })
    )
    wrapper.unmount()
  })

  it('entfernt jeden eigenen Ordner mit dem Stand fürs Entfernen', async () => {
    const { wrapper, api, main } = setup(() => ({
      name: 'review',
      targets: [target('claude', { state: 'outdated', installed: 'v1' }), target('agents', missing)]
    }))
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    expect(wrapper.text()).toContain('Skill · veraltet')
    await openMenu(wrapper, 'v2')
    await wrapper.get('dialog [data-action=skill-remove]').trigger('click')
    await flushPromises()
    const dialog = wrapper.get('dialog.workflow-skill')
    expect(dialog.find('.segmented').exists()).toBe(false)
    expect(dialog.text()).toContain('Wird entfernt')
    await dialog.get('form').trigger('submit')
    await flushPromises()
    expect(api.workflows.skillRemove).toHaveBeenCalledWith({
      id: 'review',
      replace: false,
      targets: [{ target: 'claude', folder: 'review', token: 'r-claude' }]
    })
    wrapper.unmount()
  })

  it('bietet Aktualisieren und Entfernen auch im Menü einer direkt geöffneten Fassung', async () => {
    const { wrapper, main, next } = setup(() => ({ name: 'review', targets: [target('claude', missing)] }))
    await main.navigate({ type: 'workflows', definition: 'b.published.bpmn' })
    await flushPromises()
    // Von außen eingerichtet; die Bibliothek ist nicht zu sehen, die Fassung liest beim Fokus des Fensters neu.
    next(() => ({ name: 'review', targets: [target('claude', { state: 'current' })] }))
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    await wrapper.get('header .actions button[aria-label]').trigger('click')
    await flushPromises()
    expect(actions(wrapper)).toEqual(['Skill aktualisieren …', 'Skill entfernen …'])
    wrapper.unmount()
  })

  it('bleibt bei einem geänderten Ordner offen und zeigt den neuen Stand', async () => {
    const { wrapper, api, main } = setup(() => ({ name: 'review', targets: [target('claude', missing)] }))
    api.answer(workflows.skillWrite, () => ({ results: [{ target: 'claude', reason: 'file-changed' }] }))
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    await openMenu(wrapper, 'v2')
    await wrapper.get('dialog [data-action=skill-save]').trigger('click')
    await flushPromises()
    const calls = api.workflows.skillState.mock.calls.length
    await wrapper.get('dialog.workflow-skill form').trigger('submit')
    await flushPromises()
    const dialog = wrapper.get('dialog.workflow-skill')
    expect(dialog.text()).toContain('Ordner geändert · neuer Stand')
    expect(dialog.get('[role=alert]').text()).toContain('.claude/skills/review/ · Ordner geändert')
    expect(api.workflows.skillState.mock.calls.length).toBeGreaterThan(calls)
    wrapper.unmount()
  })

  it('zeigt gleichen Inhalt in einem Diff, Geteiltes einmal und Namen statt IDs, und bestätigt mit Strg+Enter', async () => {
    const dropped = [
      { reason: 'setting-dropped', elementId: 'draft', setting: 'model' },
      { reason: 'setting-dropped', elementId: 'draft', setting: 'effort' }
    ] as const
    const { wrapper, api, main } = setup(
      () => ({
        name: 'review',
        targets: [
          target('claude', missing, { hints: [...dropped], errors: [{ reason: 'key-not-allowed', key: 'x' }] }),
          target('agents', missing, { hints: [...dropped] })
        ]
      }),
      [providerTargets.background, providerTargets.chat]
    )
    await main.navigate({ type: 'workflows' })
    await flushPromises()
    await openMenu(wrapper, 'v2')
    await wrapper.get('dialog [data-action=skill-save]').trigger('click')
    await flushPromises()
    const dialog = wrapper.get('dialog.workflow-skill')
    expect(dialog.findAll('table').length).toBe(1)
    expect(dialog.findAll('.skill-diff .paths code').map((code) => code.text())).toEqual([
      '.claude/skills/review/',
      '.agents/skills/review/'
    ])
    expect(dialog.text().split('Modell, Aufwand entfallen · Entwurf').length).toBe(2)
    expect(dialog.get('[data-target=claude]').text()).toContain('Schlüssel nicht erlaubt · x')
    expect(dialog.findAll('.button kbd').map((kbd) => kbd.text())[0]).toBe('Esc')
    const checkbox = dialog.get('input[type=checkbox]').element
    const enter = new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true })
    checkbox.dispatchEvent(enter)
    await flushPromises()
    // Der Formfehler sperrt: Auch das Kürzel schreibt nicht.
    expect(enter.defaultPrevented).toBe(true)
    expect(api.workflows.skillWrite).not.toHaveBeenCalled()
    await dialog.findAll('input[type=checkbox]')[0]?.setValue(false)
    checkbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    await flushPromises()
    expect(api.workflows.skillWrite).toHaveBeenCalledWith(
      expect.objectContaining({ targets: [{ target: 'agents', token: 'w-agents' }] })
    )
    wrapper.unmount()
  })
})
