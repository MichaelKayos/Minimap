import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { targets } from '@src/shared/provider-settings'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { mountDialog, startButton, ticketPreset } from './new-session-dialog-fakes'

// Nur die gemerkte Wahl bleibt offen. Ordner, Worktree und Anbieter antworten wie bei jedem Dialog.
const waitingForChoices = () => mountDialog(undefined, { newSession: { form: () => new Promise<never>(() => {}) } })

describe('NewSessionDialog', () => {
  it('liest beim Öffnen das Kontingent jedes Kontos, höchstens eine Minute alt (mehrere-konten/09)', async () => {
    const quota = vi.fn(async ({ instanceId }) => ({ instanceId, source: 'unavailable' as const, windows: [] }))
    const instanceId = targets.background.instanceId
    const { wrapper } = await mountDialog(undefined, { providers: { quotaIds: async () => [instanceId], quota } })
    expect(quota.mock.calls).toEqual([[{ instanceId, age: 'recent' }]])
    wrapper.unmount()
  })

  it('öffnet sich modal mit Titel und aktivem „Starten“, sobald die gemerkte Wahl da ist', async () => {
    const { wrapper } = await mountDialog()
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Neue Session')
    expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
    expect(startButton(wrapper).text()).toContain('Starten')
    wrapper.unmount()
  })

  it('sperrt „Starten“, solange die gemerkte Wahl noch lädt', async () => {
    const mounted = await waitingForChoices()
    expect(startButton(mounted.wrapper).attributes('disabled')).toBeDefined()
    mounted.wrapper.unmount()
  })

  it('bietet die Profile von claude --bg statt der Wörter der CLI, full mit Warnung in Rot (cli-aufrufe/31)', async () => {
    const { wrapper } = await mountDialog()
    const select = wrapper.findAll('#new-session-options select')[2]!.element as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual([
      '',
      'read-only',
      'approval',
      'workspace',
      'full'
    ])
    expect(select.options[0]!.textContent).toContain('Standard')
    expect(select.options[2]!.textContent).toBe('Mit Freigabe')
    expect(wrapper.find('#permission-mode-note').exists()).toBe(false)
    await wrapper.findAll('#new-session-options select')[2]!.setValue('approval')
    expect(wrapper.find('#permission-mode-note').exists()).toBe(false)
    await wrapper.findAll('#new-session-options select')[2]!.setValue('full')
    const note = wrapper.get('#permission-mode-note')
    expect(note.classes()).toContain('danger')
    expect(note.text()).toBe('ohne jede Rückfrage')
    wrapper.unmount()
  })

  it('übernimmt die gemerkte Wahl und fragt die Claude-Einstellungen dazu', async () => {
    const { wrapper, api } = await mountDialog(undefined, {
      newSession: {
        form: () => Promise.resolve({ choices: { folder: 'src', model: 'opus', profile: 'read-only' } })
      } as never
    })
    expect((wrapper.findAll('#new-session-options select')[0]!.element as HTMLSelectElement).value).toBe('opus')
    expect((wrapper.findAll('#new-session-options select')[2]!.element as HTMLSelectElement).value).toBe('read-only')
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
    expect((wrapper.findAll('#new-session-options select')[0]!.element as HTMLSelectElement).value).toBe('')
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
          providerId: 'claude',
          folder: '',
          model: undefined,
          effort: undefined,
          profile: undefined,
          name: 'Meine Session',
          prompt: 'Hallo'
        },
        undefined
      ]
    ])
    wrapper.unmount()
  })

  it('startet mit dem gewählten Profil', async () => {
    const { wrapper } = await mountDialog()
    await wrapper.findAll('#new-session-options select')[2]!.setValue('read-only')
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')![0]![0]).toMatchObject({ profile: 'read-only' })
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
    const mounted = await waitingForChoices()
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
        'Anbieter Claude',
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

    it('hebt full eingeklappt rot hervor', async () => {
      const { wrapper } = await mountDialog(ticketPreset, {
        newSession: {
          form: () => Promise.resolve({ choices: { folder: '', profile: 'full' } })
        } as never
      })
      const items = wrapper.findAll('.summary-item')
      expect(items.map((item) => item.classes().includes('danger'))).toEqual([false, false, false, true])
      expect(items[3]?.get('.summary-value').text()).toBe('Ohne Rückfragen')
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
    expect(wrapper.emitted('start')![0]![1]).toEqual(link)
    wrapper.unmount()
  })

  describe('Anbieter-Auswahl (Claude / Gemini)', () => {
    it('sperrt einen Anbieterwechsel bei einer an Claude gebundenen Vorlage', async () => {
      const { wrapper } = await mountDialog({
        name: 'Test',
        prompt: 'Test',
        agent: { mode: 'bound', target: targets.background }
      })
      await wrapper.get('select.session-provider').setValue('gemini')
      await flushPromises()
      expect(startButton(wrapper).attributes('disabled')).toBeDefined()
      expect(wrapper.find('button[data-provider]').exists()).toBe(false)
      wrapper.unmount()
    })
    it('sperrt Gemini bei einem verweigerten Angebot', async () => {
      const { wrapper } = await mountDialog(
        { name: 'Test', prompt: 'Test', provider: 'gemini' },
        { providers: { offer: async () => ({ reason: 'permission-required' }) } }
      )
      expect(startButton(wrapper).attributes('disabled')).toBeDefined()
      wrapper.unmount()
    })
    it('wechselt zwischen Claude und Gemini, passt die Optionen an und übergibt providerId und Profil', async () => {
      const { wrapper } = await mountDialog()
      await wrapper.get('select.session-provider').setValue('gemini')
      await flushPromises()
      expect(wrapper.get('#new-session-options').text()).toContain('gemini-test-dynamic')
      const selects = wrapper.findAll('#new-session-options select')
      expect(selects).toHaveLength(3)
      await selects[0]!.setValue('gemini-4-neon-high')
      await selects[1]!.setValue('high')
      expect([...(selects[2]!.element as HTMLSelectElement).options].map((option) => option.value)).toEqual([
        '',
        'read-only',
        'workspace',
        'full'
      ])
      await selects[2]!.setValue('workspace')
      await startButton(wrapper).trigger('click')
      expect(wrapper.emitted('start')![0]![0]).toMatchObject({
        providerId: 'gemini',
        model: 'gemini-4-neon-high',
        effort: 'high',
        profile: 'workspace'
      })
      wrapper.unmount()
    })

    it('zeigt bei Ticket-Vorgabe Anbieter und Gemini-Optionen in der eingeklappten Zusammenfassung', async () => {
      const { wrapper } = await mountDialog(ticketPreset)
      await wrapper.get('select.session-provider').setValue('gemini')
      await flushPromises()
      const summary = wrapper.get('button.options-summary')
      expect(summary.findAll('.summary-item').map((item) => item.text())).toEqual([
        'Anbieter Gemini',
        'Modell Standard',
        'Aufwand Standard',
        'Rechte Standard'
      ])
      wrapper.unmount()
    })

    it('markiert nicht verfügbare Anbieter als Wort und blockiert nicht den Start mit einem verfügbaren Anbieter', async () => {
      const pinia = createPinia()
      const startup = useStartupStore(pinia)
      startup.providersStatus = {
        state: 'ok',
        anyReady: true,
        providers: [
          { id: 'claude', state: 'unavailable' },
          { id: 'gemini', state: 'ready' }
        ]
      }
      const { wrapper } = await mountDialog(undefined, {}, pinia)
      expect(wrapper.get<HTMLSelectElement>('select.session-provider').element.value).toBe('gemini')
      // Standard-Anbieter Claude ist nicht verfügbar -> automatischer Fallback auf Gemini.
      expect(startButton(wrapper).attributes('disabled')).toBeUndefined()

      await wrapper.get('select.session-provider').setValue('claude')
      await flushPromises()
      expect(startButton(wrapper).attributes('disabled')).toBeDefined()

      await wrapper.get('select.session-provider').setValue('gemini')
      await flushPromises()
      expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
      await startButton(wrapper).trigger('click')
      expect(wrapper.emitted('start')![0]![0]).toMatchObject({ providerId: 'gemini' })
      wrapper.unmount()
    })

    it('zeigt bei abgemeldetem Gemini den Login-Hinweis mit agy login und sperrt nur Gemini', async () => {
      const pinia = createPinia()
      const startup = useStartupStore(pinia)
      startup.providersStatus = {
        state: 'ok',
        anyReady: true,
        providers: [
          { id: 'claude', state: 'ready' },
          { id: 'gemini', state: 'signed-out' }
        ]
      }
      const { wrapper } = await mountDialog(undefined, {}, pinia)
      expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
      await wrapper.get('select.session-provider').setValue('gemini')
      await flushPromises()
      expect(wrapper.text()).toContain('agy login')
      expect(startButton(wrapper).attributes('disabled')).toBeDefined()
      wrapper.unmount()
    })

    it('wählt den globalen Standard-Anbieter aus den Einstellungen vor', async () => {
      const pinia = createPinia()

      const startup = useStartupStore(pinia)
      startup.providersStatus = {
        state: 'ok',
        anyReady: true,
        providers: [
          { id: 'claude', state: 'ready' },
          { id: 'gemini', state: 'ready' }
        ]
      }
      const { wrapper } = await mountDialog(
        undefined,
        {
          providers: {
            preferences: async () => ({
              value: {
                primary: targets.gemini,
                folder: null,
                last: null,
                policy: null,
                file: null,
                remember: false,
                direct: false,
                disabled: []
              }
            })
          }
        },
        pinia
      )
      await startButton(wrapper).trigger('click')
      expect(wrapper.emitted('start')![0]![0]).toMatchObject({ providerId: 'gemini' })
      wrapper.unmount()
    })

    it('füllt Anbieter und Modell aus einer Vorlage vor und lässt sie im Dialog überschreiben', async () => {
      const pinia = createPinia()
      const startup = useStartupStore(pinia)
      startup.providersStatus = {
        state: 'ok',
        anyReady: true,
        providers: [
          { id: 'claude', state: 'ready' },
          { id: 'gemini', state: 'ready' }
        ]
      }
      useSettingsStore(pinia).values.preferredSessionKind = 'native'
      const { wrapper } = await mountDialog(
        { name: 'Review', prompt: 'Prüfen', provider: 'gemini', model: 'gemini-4-neon-high' },
        {},
        pinia
      )
      expect((wrapper.findAll('#new-session-options select')[0]!.element as HTMLSelectElement).value).toBe(
        'gemini-4-neon-high'
      )
      await wrapper.get('select.session-provider').setValue('claude')
      await flushPromises()
      await wrapper.findAll('#new-session-options select')[0]!.setValue('sonnet')
      await startButton(wrapper).trigger('click')
      expect(wrapper.emitted('start')![0]![0]).toMatchObject({ providerId: 'claude', model: 'sonnet' })
      wrapper.unmount()
    })
  })
})
