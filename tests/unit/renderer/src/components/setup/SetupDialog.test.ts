import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp, type MountOptions } from '@tests/unit/mount'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import type { SetupPlan, SetupPlanItem, SetupResult } from '@src/shared/setup/model'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useWorkflowBoardStore } from '@src/renderer/src/stores/workflow-board'
import SetupDialog from '@src/renderer/src/components/setup/SetupDialog.vue'

const item = (
  path: string,
  action: SetupPlanItem['action'],
  kind: SetupPlanItem['kind'] = 'content'
): SetupPlanItem => ({ path, kind, action })
const items = [
  item('AGENTS.md', 'create'),
  item('CLAUDE.md', 'create'),
  item('GLOSSARY.md', 'skip'),
  item('.scratch', 'create', 'folder')
]
const ready = (extra: Partial<Extract<SetupPlan, { kind: 'ready' }>> = {}): SetupPlan => ({
  kind: 'ready',
  root: '.scratch',
  rootLocked: false,
  agentFile: 'AGENTS.md',
  items,
  ...extra
})

async function mountDialog(
  options: {
    plan?: (input: { root?: string | undefined }) => SetupPlan | Promise<SetupPlan>
    run?: (input: { root?: string | undefined }) => Promise<SetupResult>
  } & Partial<MountOptions<typeof SetupDialog>> = {}
) {
  const { plan = () => ready(), run, ...rest } = options
  const mounted = mountWithApp(SetupDialog, {
    props: { environmentName: 'Ostlicht' },
    attach: true,
    api: { setup: { plan: (input) => Promise.resolve(plan(input)), ...(run ? { run } : {}) } },
    ...rest
  })
  await flushPromises()
  return mounted
}

const dialog = (wrapper: Awaited<ReturnType<typeof mountDialog>>['wrapper']) => wrapper.get('dialog')
const rows = (wrapper: Awaited<ReturnType<typeof mountDialog>>['wrapper'], selector = 'ul.plan > li') =>
  wrapper.findAll(selector).map((row) => row.text())

afterEach(() => vi.useRealTimers())

describe('SetupDialog', () => {
  it('öffnet sich modal, nennt den Ordner, belegt den Ticket-Ordner vor und zeigt den Plan nach Gruppen', async () => {
    const { wrapper, api } = await mountDialog()
    expect((dialog(wrapper).element as HTMLDialogElement).open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Projekt einrichten')
    expect(wrapper.get('.intro').text()).toBe(de.setup.dialog.intro('Ostlicht'))
    expect(api.setup.plan).toHaveBeenCalledWith({ language: 'de' })
    expect((wrapper.get('#setup-root').element as HTMLInputElement).value).toBe('.scratch')
    expect(wrapper.get('#setup-root-state').text()).toBe(de.setup.dialog.rootHint)
    // „wird angelegt“ oben, was schon da ist, eingeklappt darunter.
    expect(rows(wrapper, '.plan-groups .group > ul.plan > li')).toEqual([
      'AGENTS.mdwird angelegt',
      'CLAUDE.mdwird angelegt',
      '.scratch/wird angelegt'
    ])
    expect(wrapper.get('details.unchanged summary').text()).toBe('1 Eintrag schon da, ohne Änderung')
    expect(wrapper.get('details.unchanged li').text()).toBe('GLOSSARY.mdist da, bleibt unverändert')
    expect(wrapper.get('details.unchanged').attributes('open')).toBeUndefined()
    wrapper.unmount()
  })

  it('prüft erst nach einer Tipp-Pause, meldet einen Ordner außerhalb und sperrt „Einrichten“, die Liste bleibt blass', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const plan = vi.fn((input: { root?: string | undefined }): SetupPlan =>
      input.root === '../draußen' ? { kind: 'invalid', problem: 'outside' } : ready()
    )
    const { wrapper, api } = await mountDialog({ plan })
    const submit = wrapper.get('button[type="submit"]')
    expect(submit.attributes('disabled')).toBeUndefined()

    await wrapper.get('#setup-root').setValue('../d')
    await vi.advanceTimersByTimeAsync(200)
    await wrapper.get('#setup-root').setValue('../draußen')
    // Bis die Prüfung läuft, ist „Einrichten“ schon gesperrt; der erste Timer ist abgebrochen.
    expect(submit.attributes('disabled')).toBeDefined()
    await vi.advanceTimersByTimeAsync(200)
    expect(plan).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(50)
    await nextTick()
    expect(plan).toHaveBeenCalledTimes(2)
    expect(plan).toHaveBeenLastCalledWith({ root: '../draußen', language: 'de' })
    const state = wrapper.get('#setup-root-state')
    expect(state.text()).toBe('Der Pfad führt aus dem Ordner hinaus.')
    expect(state.classes()).toContain('error')
    expect(wrapper.get('#setup-root').attributes('aria-invalid')).toBe('true')
    expect(submit.attributes('disabled')).toBeDefined()
    expect(wrapper.get('.plan-groups').classes()).toContain('stale')
    expect(rows(wrapper, '.plan-groups .group > ul.plan > li')).toContain('AGENTS.mdwird angelegt')
    // Auch das Absenden des Formulars schreibt nicht, solange der Plan nicht taugt.
    await wrapper.get('form').trigger('submit')
    expect(api.setup.run).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('zeigt einen festgelegten Ticket-Ordner nur lesbar', async () => {
    const { wrapper } = await mountDialog({ plan: () => ready({ root: 'tickets', rootLocked: true }) })
    expect(wrapper.get('#setup-root').attributes('readonly')).toBeDefined()
    expect((wrapper.get('#setup-root').element as HTMLInputElement).value).toBe('tickets')
    expect(wrapper.get('#setup-root-state').text()).toBe(de.setup.dialog.rootLocked)
    wrapper.unmount()
  })

  it('zeigt, dass der Ordner nicht geprüft werden konnte', async () => {
    const { wrapper } = await mountDialog({ plan: () => Promise.reject(new Error('x')) as never })
    expect(wrapper.get('.outcome.error').text()).toBe(de.setup.dialog.loadFailed)
    wrapper.unmount()
  })

  it('sagt bei einem eingerichteten Ordner, dass er es schon ist, und bietet nur „Schließen“', async () => {
    const { wrapper } = await mountDialog({ plan: () => ({ kind: 'configured', newer: false }) })
    expect(wrapper.get('.outcome').text()).toBe(de.setup.dialog.configured)
    expect(wrapper.findAll('.dialog-actions button').map((b) => b.text())).toEqual(['Schließen'])
    await wrapper.get('.dialog-actions button').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  describe('Einrichten', () => {
    it('schreibt erst mit „Einrichten“: Abbrechen ruft run nie und schließt', async () => {
      const { wrapper, api } = await mountDialog()
      const cancel = wrapper.findAll('.dialog-actions button').find((b) => b.text().startsWith('Abbrechen'))!
      await cancel.trigger('click')
      expect(api.setup.run).not.toHaveBeenCalled()
      expect(wrapper.emitted('close')).toHaveLength(1)
      wrapper.unmount()
    })

    it('sperrt während des Laufs, schickt den Ticket-Ordner mit und nennt danach das Angelegte', async () => {
      let finish!: (result: SetupResult) => void
      const { wrapper, api } = await mountDialog({ run: () => new Promise((resolve) => (finish = resolve)) })
      await wrapper.get('.session-choice input').setValue(false)
      await wrapper.get('form').trigger('submit')
      expect(api.setup.run).toHaveBeenCalledWith({ root: '.scratch', language: 'de' })
      const submit = wrapper.get('button[type="submit"]')
      expect(submit.text()).toContain('Wird eingerichtet …')
      expect(submit.attributes('disabled')).toBeDefined()
      expect(
        wrapper
          .findAll('.dialog-actions button')
          .find((b) => b.text().startsWith('Abbrechen'))!
          .attributes('disabled')
      ).toBeDefined()

      finish({ kind: 'done', created: ['AGENTS.md', 'CLAUDE.md'], initPrompt: 'los' })
      await flushPromises()
      const outcome = wrapper.get('.outcome')
      expect(outcome.attributes('role')).toBe('status')
      expect(outcome.text()).toContain('Eingerichtet. Angelegt oder ergänzt: 2 Einträge.')
      expect(outcome.findAll('li code').map((c) => c.text())).toEqual(['AGENTS.md', 'CLAUDE.md'])
      // Ohne Haken startet keine Session; nur „Schließen“ bleibt.
      expect(wrapper.emitted('close')).toBeUndefined()
      expect(wrapper.findAll('.dialog-actions button').map((b) => b.text())).toEqual(['Schließen'])
      wrapper.unmount()
    })

    it('startet nach „Einrichten“ mit Haken die Einrichtungs-Session am Ticket mit dem gewählten Anbieter und schließt', async () => {
      const mounted = mountWithApp(SetupDialog, {
        props: { environmentName: 'Ostlicht' },
        attach: true,
        api: {
          setup: {
            plan: () => Promise.resolve(ready()),
            run: () =>
              Promise.resolve({
                kind: 'done',
                created: ['AGENTS.md'],
                initPrompt: 'Prüfe alles',
                ticket: '/o/.scratch/01.md'
              } as SetupResult)
          }
        }
      })
      const start = vi.spyOn(useWorkflowBoardStore(mounted.pinia), 'startSetupSession').mockResolvedValue()
      const notice = vi.spyOn(useNoticesStore(mounted.pinia), 'showNotice')
      await flushPromises()
      expect(mounted.wrapper.get('button[data-provider="claude"]').attributes('aria-pressed')).toBe('true')
      await mounted.wrapper.get('button[data-provider="gemini"]').trigger('click')
      await mounted.wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(start).toHaveBeenCalledWith({
        prompt: 'Prüfe alles',
        name: 'Einrichtung',
        ticket: '/o/.scratch/01.md',
        providerId: 'gemini'
      })
      expect(mounted.wrapper.emitted('close')).toHaveLength(1)
      expect(notice).toHaveBeenCalledWith(de.setup.dialog.done(1))
      mounted.wrapper.unmount()
    })

    it('nennt nach einem Fehler, was schon angelegt ist, lädt die Liste neu und setzt fort', async () => {
      const failed: SetupResult = {
        kind: 'failed',
        path: 'docs/agents/issue-tracker.md',
        reason: 'error',
        message: 'ENOTDIR',
        created: ['AGENTS.md']
      }
      const plan = vi
        .fn<(input: { root?: string | undefined }) => SetupPlan>()
        .mockReturnValueOnce(ready())
        .mockReturnValue(ready({ items: [item('AGENTS.md', 'done'), item('CLAUDE.md', 'create')] }))
      const run = vi.fn<() => Promise<SetupResult>>().mockResolvedValueOnce(failed)
      const { wrapper } = await mountDialog({ plan, run })
      await wrapper.get('.session-choice input').setValue(false)
      await wrapper.get('form').trigger('submit')
      await flushPromises()

      const failure = wrapper.get('.outcome.failed')
      expect(failure.get('p.error').attributes('role')).toBe('alert')
      expect(failure.get('p.error').text()).toBe(
        'Die Einrichtung ist bei docs/agents/issue-tracker.md gescheitert: ENOTDIR'
      )
      expect(failure.text()).toContain(de.setup.dialog.createdBefore)
      expect(failure.findAll('li code').map((c) => c.text())).toEqual(['AGENTS.md'])
      expect(failure.text()).toContain('Ein neuer Versuch setzt fort')
      expect(plan).toHaveBeenCalledTimes(2)
      // Was jetzt schon da ist, steht als angelegt in der Liste, und ein neuer Versuch geht.
      expect(wrapper.get('details.unchanged li').text()).toBe('AGENTS.mdschon angelegt (früherer Versuch)')
      expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
      wrapper.unmount()
    })

    it('sagt bei einem Fehler ohne Angelegtes, dass nichts angelegt wurde', async () => {
      const { wrapper } = await mountDialog({
        run: () => Promise.resolve({ kind: 'failed', path: '', reason: 'outside', created: [] } as SetupResult)
      })
      await wrapper.get('.session-choice input').setValue(false)
      await wrapper.get('form').trigger('submit')
      await flushPromises()
      expect(wrapper.get('.outcome.failed').text()).toContain(de.setup.dialog.nothingCreated)
      expect(wrapper.get('p.error').text()).toBe(
        'Die Einrichtung ist gescheitert: Der Pfad führt über einen Verweis aus dem Ordner hinaus.'
      )
      wrapper.unmount()
    })
  })

  it('zeigt auf Englisch die englischen Texte', async () => {
    const { wrapper } = await mountDialog({ language: 'en' })
    expect(wrapper.get('h1').text()).toBe('Set Up Project')
    expect(wrapper.get('.intro').text()).toBe(en.setup.dialog.intro('Ostlicht'))
    expect(rows(wrapper, '.plan-groups .group > ul.plan > li')[0]).toBe('AGENTS.mdwill be created')
    expect(wrapper.get('button[type="submit"]').text()).toContain('Set Up and Start Session')
    wrapper.unmount()
  })

  it('plant bei einer anderen Sprache der Dateien neu und schickt sie beim Einrichten mit', async () => {
    const { wrapper, api } = await mountDialog({
      run: () => Promise.resolve({ kind: 'done', created: [], initPrompt: '' })
    })
    await wrapper.get('.segmented button[lang="en"]').trigger('click')
    await flushPromises()
    expect(api.setup.plan).toHaveBeenLastCalledWith({ root: '.scratch', language: 'en' })
    await wrapper.get('.session-choice input').setValue(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.setup.run).toHaveBeenCalledWith({ root: '.scratch', language: 'en' })
    wrapper.unmount()
  })
})
