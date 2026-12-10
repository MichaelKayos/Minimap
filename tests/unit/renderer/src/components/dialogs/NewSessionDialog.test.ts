import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { FakeApiOverrides } from '../../../../fake-api'
import type { DialogPreset } from '../../../../../../src/renderer/src/shell/dialog-preset'
import NewSessionDialog from '../../../../../../src/renderer/src/components/dialogs/NewSessionDialog.vue'
import { useWorktreesStore } from '../../../../../../src/renderer/src/stores/worktrees'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'

const ticketPreset: DialogPreset = {
  name: 'Ticket 02',
  prompt: 'Bitte triagieren.',
  ticket: {
    path: '.scratch/alpha/issues/02-x.md',
    label: '#02',
    moveTo: { id: 'doing', title: 'In Arbeit' },
    defaultMove: true,
    alreadyLinked: true,
    phase: { action: 'Triagieren', explain: 'Die Session prüft das Ticket.' }
  }
}

async function mountDialog(preset?: DialogPreset, api: FakeApiOverrides = {}, pinia = createPinia()) {
  const mounted = mountWithApp(NewSessionDialog, {
    props: { preset },
    pinia,
    attach: true,
    api: {
      ...api,
      newSession: {
        form: () => Promise.resolve({ choices: { folder: '' } }),
        folders: () => Promise.resolve({ folders: ['src', 'docs'], truncated: false }),
        claudeDefaults: () => Promise.resolve({}),
        resetChoices: () => Promise.resolve(),
        worktreeForm: () => Promise.resolve({ unavailable: 'no-git', bases: [], dirty: false, short: 'x' }),
        ...api.newSession
      },
      app: { environment: () => Promise.resolve({ name: 'Projekt' }) as never, ...api.app }
    }
  })
  await flushPromises()
  return mounted
}

type Mounted = Awaited<ReturnType<typeof mountDialog>>['wrapper']
const startButton = (wrapper: Mounted) => wrapper.get('button.start')

describe('NewSessionDialog', () => {
  it('öffnet sich modal mit Titel und aktivem „Starten“, sobald die gemerkte Wahl da ist', async () => {
    const { wrapper } = await mountDialog()
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Neue Session')
    expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
    expect(startButton(wrapper).text()).toContain('Starten')
    wrapper.unmount()
  })

  it('sperrt „Starten“, solange die gemerkte Wahl noch lädt', () => {
    const mounted = mountWithApp(NewSessionDialog, {
      attach: true,
      api: { newSession: { form: () => new Promise(() => {}) as never } }
    })
    expect(startButton(mounted.wrapper).attributes('disabled')).toBeDefined()
    mounted.wrapper.unmount()
  })

  it('zeigt die Berechtigung als Dropdown mit sieben Wahlen und der Erklärung darunter', async () => {
    const { wrapper } = await mountDialog()
    const select = wrapper.findAll('select')[2]!.element as HTMLSelectElement
    expect(select.querySelectorAll('option')).toHaveLength(7)
    expect(select.options[0]!.textContent).toContain('Standard')
    expect(wrapper.find('#permission-mode-note').exists()).toBe(false)
    await wrapper.findAll('select')[2]!.setValue('manual')
    const note = wrapper.get('#permission-mode-note')
    expect(note.text()).toContain('manual')
    expect(note.text()).toContain('Fragt vor jeder Änderung')
    expect(note.classes()).not.toContain('danger')
    await wrapper.findAll('select')[2]!.setValue('bypassPermissions')
    expect(note.classes()).toContain('danger')
    expect(note.text()).toContain('Tut alles ohne jede Rückfrage')
    expect(note.text()).toContain('ohne jede Rückfrage.')
    wrapper.unmount()
  })

  it('übernimmt die gemerkte Wahl und fragt die Claude-Einstellungen dazu', async () => {
    const { wrapper, api } = await mountDialog(undefined, {
      newSession: {
        form: () => Promise.resolve({ choices: { folder: 'src', model: 'opus', permissionMode: 'plan' } })
      } as never
    })
    expect((wrapper.findAll('select')[0]!.element as HTMLSelectElement).value).toBe('opus')
    expect((wrapper.findAll('select')[2]!.element as HTMLSelectElement).value).toBe('plan')
    expect(api.newSession.claudeDefaults).toHaveBeenLastCalledWith({ folder: 'src', model: 'opus' })
    wrapper.unmount()
  })

  it('bietet „Zurücksetzen“ nur bei abweichender Wahl an und vergisst sie damit', async () => {
    const { wrapper, api } = await mountDialog(undefined, {
      newSession: {
        form: () => Promise.resolve({ choices: { folder: 'src', model: 'opus' } })
      } as never
    })
    const reset = wrapper.get('button.reset')
    expect(reset.text()).toBe('Zurücksetzen')
    expect(reset.attributes('title')).toBe('Gemerkte Wahl für den Schnellstart vergessen')
    await reset.trigger('click')
    await flushPromises()
    expect(api.newSession.resetChoices).toHaveBeenCalled()
    expect((wrapper.findAll('select')[0]!.element as HTMLSelectElement).value).toBe('')
    expect(wrapper.find('button.reset').exists()).toBe(false)
    wrapper.unmount()
  })

  it('zeigt „Zurücksetzen“ nicht, wenn alles auf „Standard“ steht', async () => {
    const { wrapper } = await mountDialog()
    expect(wrapper.find('button.reset').exists()).toBe(false)
    wrapper.unmount()
  })

  it('meldet „cancel“ bei Esc, beim Schließen des Browsers, ✕ und „Abbrechen“', async () => {
    const { wrapper } = await mountDialog()
    const esc = new Event('cancel', { cancelable: true })
    wrapper.get('dialog').element.dispatchEvent(esc)
    expect(esc.defaultPrevented).toBe(true)
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    wrapper.get('dialog').element.dispatchEvent(new Event('close'))
    await wrapper.get('button.close').trigger('click')
    const cancel = wrapper.findAll('button').find((button) => button.text().startsWith('Abbrechen'))!
    await cancel.trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(4)
    wrapper.unmount()
  })

  it('startet mit Name, Prompt und Auswahl; „Standard“ wird zu fehlenden Feldern', async () => {
    const { wrapper } = await mountDialog()
    await wrapper.get('input[type="text"]:not([role])').setValue('Meine Session')
    await wrapper.get('textarea').setValue('Hallo')
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')).toEqual([
      [
        {
          folder: '',
          model: undefined,
          effort: undefined,
          permissionMode: undefined,
          name: 'Meine Session',
          prompt: 'Hallo'
        },
        undefined
      ]
    ])
    wrapper.unmount()
  })

  it('startet mit der gewählten Berechtigung', async () => {
    const { wrapper } = await mountDialog()
    await wrapper.findAll('select')[2]!.setValue('plan')
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).toMatchObject({ permissionMode: 'plan' })
    wrapper.unmount()
  })

  it('startet mit Strg+Enter einmal und ignoriert gehaltene Tasten', async () => {
    const { wrapper } = await mountDialog()
    const dialog = wrapper.get('dialog')
    await dialog.trigger('keydown', { key: 'Enter', ctrlKey: true, repeat: true })
    expect(wrapper.emitted('start')).toBeUndefined()
    await dialog.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('start')).toBeUndefined()
    await dialog.trigger('keydown', { key: 'Enter', ctrlKey: true })
    expect(wrapper.emitted('start')).toHaveLength(1)
    wrapper.unmount()
  })

  it('startet nicht, solange die gemerkte Wahl lädt', async () => {
    const mounted = mountWithApp(NewSessionDialog, {
      attach: true,
      api: { newSession: { form: () => new Promise(() => {}) as never } }
    })
    await mounted.wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
    expect(mounted.wrapper.emitted('start')).toBeUndefined()
    mounted.wrapper.unmount()
  })

  it('meldet einen Fehler beim Laden als Hinweis', async () => {
    const { wrapper } = await mountDialog(undefined, {
      newSession: { form: () => Promise.reject(new Error('kaputt')) } as never
    })
    expect(wrapper.get('.failure').attributes('role')).toBe('alert')
    expect(wrapper.get('.failure').text()).toContain('kaputt')
    wrapper.unmount()
  })

  describe('aus einem Ticket', () => {
    it('zeigt Auftrag, Pfad, Hinweis und die Vorgabe, Optionen eingeklappt', async () => {
      const { wrapper } = await mountDialog(ticketPreset)
      expect(wrapper.get('.subtitle').text()).toContain('Triagieren')
      expect(wrapper.get('.subtitle').text()).toContain('#02')
      expect(wrapper.get('.phase-explain').text()).toBe('Die Session prüft das Ticket.')
      expect(wrapper.get('.ticket-path code').text()).toBe('.scratch/alpha/issues/02-x.md')
      expect(wrapper.find('.linked-notice').exists()).toBe(true)
      expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Bitte triagieren.')
      const summary = wrapper.get('button.options-summary')
      expect(summary.attributes('aria-expanded')).toBe('false')
      expect(summary.findAll('.summary-item').map((item) => item.text())).toEqual([
        'Modell Standard',
        'Aufwand Standard',
        'Rechte Standard'
      ])
      expect(wrapper.get('#new-session-options').isVisible()).toBe(false)
      wrapper.unmount()
    })

    it('klappt die Optionen auf', async () => {
      const { wrapper } = await mountDialog(ticketPreset)
      await wrapper.get('button.options-summary').trigger('click')
      expect(wrapper.get('button.options-summary').attributes('aria-expanded')).toBe('true')
      expect(wrapper.get('#new-session-options').isVisible()).toBe(true)
      wrapper.unmount()
    })

    it('hebt „Alles erlauben“ eingeklappt rot hervor', async () => {
      const { wrapper } = await mountDialog(ticketPreset, {
        newSession: {
          form: () => Promise.resolve({ choices: { folder: '', permissionMode: 'bypassPermissions' } })
        } as never
      })
      const items = wrapper.findAll('.summary-item')
      expect(items.map((item) => item.classes().includes('danger'))).toEqual([false, false, true])
      expect(items[2]?.get('.summary-value').text()).toBe('Alles erlauben')
      wrapper.unmount()
    })

    it('verknüpft das Ticket und wechselt die Spalte, solange der Haken sitzt', async () => {
      const { wrapper } = await mountDialog(ticketPreset)
      expect(wrapper.get('.move-ticket input').element).toHaveProperty('checked', true)
      await startButton(wrapper).trigger('click')
      expect(wrapper.emitted('start')![0]![1]).toEqual({ path: '.scratch/alpha/issues/02-x.md', stage: 'doing' })
      await wrapper.get('.move-ticket input').setValue(false)
      await startButton(wrapper).trigger('click')
      expect(wrapper.emitted('start')![1]![1]).toEqual({ path: '.scratch/alpha/issues/02-x.md', stage: undefined })
      wrapper.unmount()
    })
  })

  it('übergibt bei einer Vorlage ohne Ticket den Link der Vorgabe und lässt die Optionen offen', async () => {
    const link = { path: '.scratch/neu/spec.md' }
    const { wrapper } = await mountDialog({ name: 'Neu', prompt: 'Los.', link })
    expect(wrapper.find('button.options-summary').exists()).toBe(false)
    expect(wrapper.get('#new-session-options').isVisible()).toBe(true)
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![1]).toBe(link)
    wrapper.unmount()
  })
})

describe('NewSessionDialog: Worktree (worktree-management/04)', () => {
  const worktreeForm = {
    base: 'main',
    bases: ['main', 'develop'],
    dirty: false,
    short: '7f3a',
    names: { name: 'alpha-02', branch: 'minimap/alpha/02-x', path: '/repo.worktrees/alpha-02' }
  }
  const choice = (wrapper: Mounted) => wrapper.get('select.worktree-choice')

  it('ab Werk „Keiner“; der Start bleibt ohne Worktree', async () => {
    const { wrapper } = await mountDialog(undefined, {
      newSession: { worktreeForm: () => Promise.resolve(worktreeForm) }
    })
    expect((choice(wrapper).element as HTMLSelectElement).value).toBe('none')
    expect(choice(wrapper).attributes('disabled')).toBeUndefined()
    expect(wrapper.find('select.worktree-base').exists()).toBe(false)
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).not.toHaveProperty('worktree')
    wrapper.unmount()
  })

  it('„Neuer Worktree“ zeigt Basis, Branch und Ort; das Ticket wird Besitzer', async () => {
    const forms: unknown[] = []
    const { wrapper } = await mountDialog(ticketPreset, {
      newSession: {
        worktreeForm: (input) => {
          forms.push(input)
          return Promise.resolve(worktreeForm)
        }
      }
    })
    expect(forms).toEqual([{ ticket: '.scratch/alpha/issues/02-x.md' }])
    await choice(wrapper).setValue('new')
    const base = wrapper.get('select.worktree-base')
    expect(base.findAll('option').map((option) => option.text())).toEqual(['main', 'develop'])
    expect((wrapper.get('input.worktree-branch').element as HTMLInputElement).value).toBe('minimap/alpha/02-x')
    expect(wrapper.get('.worktree-path').text()).toBe('/repo.worktrees/alpha-02')
    await base.setValue('develop')
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).toMatchObject({
      worktree: { kind: 'new', base: 'develop', short: '7f3a', ticket: '.scratch/alpha/issues/02-x.md' }
    })
    wrapper.unmount()
  })

  it('warnt bei ungespeicherten Änderungen im Hauptordner und startet trotzdem', async () => {
    const { wrapper } = await mountDialog(undefined, {
      newSession: { worktreeForm: () => Promise.resolve({ ...worktreeForm, dirty: true }) }
    })
    expect(wrapper.find('.worktree-dirty').exists()).toBe(false)
    await choice(wrapper).setValue('new')
    expect(wrapper.get('.worktree-dirty').text()).toBe('Ungespeicherte Änderungen bleiben im Hauptordner')
    expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')).toHaveLength(1)
    wrapper.unmount()
  })

  it('ein vorhandener Worktree mit Zustand als Wort ist wählbar', async () => {
    const { wrapper } = await mountDialog(undefined, {
      newSession: { worktreeForm: () => Promise.resolve(worktreeForm) }
    })
    useWorktreesStore().worktrees = [
      {
        path: '/repo.worktrees/x',
        branch: 'minimap/x',
        base: 'main',
        owner: { kind: 'feature', feature: 'x' },
        state: { kind: 'clean' },
        since: 0
      }
    ]
    await flushPromises()
    expect(
      choice(wrapper)
        .findAll('optgroup option')
        .map((option) => option.text())
    ).toEqual(['x · sauber'])
    await choice(wrapper).setValue('/repo.worktrees/x')
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).toMatchObject({
      worktree: { kind: 'existing', path: '/repo.worktrees/x' }
    })
    wrapper.unmount()
  })

  it.each([
    ['no-git', 'Kein Git'],
    ['no-repo', 'Kein Repo'],
    ['no-commits', 'Keine Commits']
  ] as const)('ohne Git, Repo oder Commit ausgegraut mit dem Grund als Wort: %s', async (unavailable, word) => {
    const { wrapper } = await mountDialog(undefined, {
      newSession: { worktreeForm: () => Promise.resolve({ unavailable, bases: [], dirty: true, short: 'x' }) }
    })
    expect(choice(wrapper).attributes('disabled')).toBeDefined()
    expect(choice(wrapper).text()).toBe(word)
    expect(wrapper.find('.worktree-dirty').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('NewSessionDialog: Vorauswahl wie am Einstieg (worktree-management/05)', () => {
  const ownWorktree = {
    path: '/repo.worktrees/alpha-02',
    branch: 'minimap/alpha/02-x',
    base: 'main',
    owner: { kind: 'ticket' as const, feature: 'alpha', number: '02' },
    state: { kind: 'clean' as const },
    since: 1
  }
  const form = { base: 'main', bases: ['main'], dirty: false, short: '7f3a' }

  /** Ein Fenster mit Git und diesen Worktrees, bevor der Dialog aufgeht. */
  function windowWith(worktrees: (typeof ownWorktree)[], worktreeDefault = false) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useWorktreesStore()
    store.support = 'git'
    store.worktrees = worktrees
    if (worktreeDefault) useWorkflowStore().config = { worktreeDefault } as never
    return pinia
  }

  it('am Ticket ist sein Worktree vorausgewählt', async () => {
    const pinia = windowWith([ownWorktree])
    const { wrapper } = await mountDialog(
      ticketPreset,
      { newSession: { worktreeForm: () => Promise.resolve(form) } },
      pinia
    )
    expect((wrapper.get('select.worktree-choice').element as HTMLSelectElement).value).toBe(ownWorktree.path)
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).toMatchObject({ worktree: { kind: 'existing', path: ownWorktree.path } })
    wrapper.unmount()
  })

  it('aus der Ansicht eines Worktrees ist er gewählt, auch ohne Ticket (Q28)', async () => {
    const pinia = windowWith([ownWorktree])
    const { wrapper } = await mountDialog(
      { name: '', prompt: '', worktree: ownWorktree.path },
      { newSession: { worktreeForm: () => Promise.resolve(form) } },
      pinia
    )
    expect((wrapper.get('select.worktree-choice').element as HTMLSelectElement).value).toBe(ownWorktree.path)
    wrapper.unmount()
  })

  it('im Feature ohne Worktree mit Voreinstellung ein neuer, das Feature als Besitzer', async () => {
    const pinia = windowWith([], true)
    const forms: unknown[] = []
    const { wrapper } = await mountDialog(
      { name: 'Alpha', prompt: 'B', feature: 'alpha' },
      {
        newSession: {
          worktreeForm: (input) => {
            forms.push(input)
            return Promise.resolve({
              ...form,
              names: { name: 'alpha', branch: 'minimap/alpha/feature', path: '/r/alpha' }
            })
          }
        }
      },
      pinia
    )
    expect(forms).toEqual([{ feature: 'alpha' }])
    expect((wrapper.get('select.worktree-choice').element as HTMLSelectElement).value).toBe('new')
    expect((wrapper.get('input.worktree-branch').element as HTMLInputElement).value).toBe('minimap/alpha/feature')
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).toMatchObject({
      worktree: { kind: 'new', base: 'main', short: '7f3a', feature: 'alpha' }
    })
    wrapper.unmount()
  })

  it('ein Start, der nur verknüpft (nach „Neues Feature“), bleibt im Ordner, auch mit Voreinstellung', async () => {
    const pinia = windowWith([], true)
    const { wrapper } = await mountDialog(
      { name: 'Beta', prompt: 'F', link: { path: '.scratch/beta/issues/01-erstes-konzept.md' } },
      { newSession: { worktreeForm: () => Promise.resolve(form) } },
      pinia
    )
    expect((wrapper.get('select.worktree-choice').element as HTMLSelectElement).value).toBe('none')
    wrapper.unmount()
  })
})

describe('NewSessionDialog: der Absatz für den Agenten (worktree-management/07)', () => {
  const worktreeForm = {
    base: 'main',
    bases: ['main', 'develop'],
    dirty: false,
    short: '7f3a',
    names: { name: 'alpha-02', branch: 'minimap/alpha/02-x', path: '/repo.worktrees/alpha-02' }
  }
  const choice = (wrapper: Mounted) => wrapper.get('select.worktree-choice')
  const prompt = (wrapper: Mounted) => (wrapper.get('textarea').element as HTMLTextAreaElement).value
  const paragraph = (base: string) =>
    `Du arbeitest im Worktree alpha-02 (Branch minimap/alpha/02-x, Basis ${base}). ` +
    'Committe auf diesem Branch und merge nicht selbst. Dein Ticket liegt im Worktree unter .scratch/alpha/issues/02-x.md.'

  it('steht mit Worktree sichtbar am Ende des Auftrags, folgt der Basis und fällt ohne Worktree weg', async () => {
    const { wrapper } = await mountDialog(ticketPreset, {
      newSession: { worktreeForm: () => Promise.resolve(worktreeForm) }
    })
    expect(prompt(wrapper)).toBe('Bitte triagieren.')
    await choice(wrapper).setValue('new')
    expect(prompt(wrapper)).toBe(`Bitte triagieren.\n\n${paragraph('main')}`)
    await wrapper.get('select.worktree-base').setValue('develop')
    expect(prompt(wrapper)).toBe(`Bitte triagieren.\n\n${paragraph('develop')}`)
    await choice(wrapper).setValue('none')
    expect(prompt(wrapper)).toBe('Bitte triagieren.')
    wrapper.unmount()
  })

  it('danach weitergeschrieben: Eine andere Basis tauscht den Absatz an seiner Stelle', async () => {
    const { wrapper } = await mountDialog(ticketPreset, {
      newSession: { worktreeForm: () => Promise.resolve(worktreeForm) }
    })
    await choice(wrapper).setValue('new')
    await wrapper.get('textarea').setValue(`${prompt(wrapper)}\nUnd die Tests.`)
    await wrapper.get('select.worktree-base').setValue('develop')
    expect(prompt(wrapper)).toBe(`Bitte triagieren.\n\n${paragraph('develop')}\nUnd die Tests.`)
    wrapper.unmount()
  })

  it('ist bearbeitbar: Der Start bekommt den geänderten Text, ein Wechsel überschreibt ihn nicht', async () => {
    const { wrapper } = await mountDialog(ticketPreset, {
      newSession: { worktreeForm: () => Promise.resolve(worktreeForm) }
    })
    await choice(wrapper).setValue('new')
    const edited = prompt(wrapper).replace('merge nicht selbst', 'merge nie selbst')
    await wrapper.get('textarea').setValue(edited)
    await wrapper.get('select.worktree-base').setValue('develop')
    expect(prompt(wrapper)).toBe(edited)
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).toMatchObject({ prompt: edited })
    wrapper.unmount()
  })
})
