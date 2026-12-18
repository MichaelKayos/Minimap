import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { mountDialog, startButton, ticketPreset, type Mounted } from './new-session-dialog-fakes'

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

  it('entfernt die automatisch eingefügte Anleitung für einen neuen Worktree beim Wechsel zum Agenten', async () => {
    const { wrapper } = await mountDialog(ticketPreset, {
      newSession: { worktreeForm: () => Promise.resolve(worktreeForm) }
    })
    const prompt = () => wrapper.get<HTMLTextAreaElement>('textarea').element.value
    await choice(wrapper).setValue('new')
    expect(prompt()).toContain('alpha-02')
    await wrapper.get('select.session-provider').setValue('codex')
    await flushPromises()
    expect(prompt()).toBe(ticketPreset.prompt)
    await wrapper.get('select.session-provider').setValue('claude')
    await flushPromises()
    expect(prompt()).toContain('alpha-02')
    wrapper.unmount()
  })

  it('warnt bei offenen Änderungen im Hauptordner und startet trotzdem', async () => {
    const { wrapper } = await mountDialog(undefined, {
      newSession: { worktreeForm: () => Promise.resolve({ ...worktreeForm, dirty: true }) }
    })
    expect(wrapper.find('.worktree-dirty').exists()).toBe(false)
    await choice(wrapper).setValue('new')
    expect(wrapper.get('.worktree-dirty').text()).toBe('Offene Änderungen bleiben im Hauptordner')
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
    if (worktreeDefault) useWorkflowStateStore().config = { worktreeDefault } as never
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
