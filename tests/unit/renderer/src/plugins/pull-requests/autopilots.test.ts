/** Die mitgelieferten Vorlagen in der Ansicht „Autopiloten“ (workflows/77): zwei Klicks bis eingeschaltet. */
import { describe, expect, it, vi } from 'vitest'
import { pullRequestsRenderer } from '@src/renderer/src/plugins/pull-requests'
import type { AutopilotTemplatesLoader } from '@src/renderer/src/frame/plugin-slots'
import { targets } from '@src/shared/provider-settings'
import { setup } from '../../components/workflows/autopilots/autopilot-list.testutil'

const load: AutopilotTemplatesLoader = async () => {
  const { autopilotTemplates } = pullRequestsRenderer
  if (!autopilotTemplates) throw new Error('Vorlagen fehlen')
  return autopilotTemplates()
}
const open = async (...agents: Parameters<typeof setup>[2] & object) => {
  const view = await setup([], load, agents.length ? agents : undefined)
  await vi.waitFor(() => expect(view.wrapper.findAll('[data-template]')).toHaveLength(3))
  return view
}

describe('Vorlagen für Pull Requests', () => {
  it.each([
    ['implement', 'Umsetzen', ['CI grün', 'Kein Entwurf']],
    ['review', 'Review', ['Label „done“ neu gesetzt', 'Kein Entwurf', 'CI grün']],
    ['retro', 'Retro', ['Neuer Pull Request als Entwurf von retro/pr-…']]
  ])('%s ist mit zwei Klicks an', async (id, name, done) => {
    const { wrapper, click, primary, state, items } = await open()
    await click(wrapper.get(`[data-template=${id}]`))
    await vi.waitFor(() => expect(primary().attributes('disabled')).toBeUndefined())
    expect(wrapper.findAll('[aria-labelledby=autopilot-rights] li').map((item) => item.text())).toEqual([
      'Session starten · Claude Code · Terminal',
      'Dateien ändern',
      'Befehle ausführen',
      'Commits pushen',
      'Auf GitHub mit deinem Login schreiben'
    ])
    expect(wrapper.findAll('[aria-labelledby=autopilot-done] li').map((item) => item.text())).toEqual(done)
    expect(state.entries).toEqual([])
    await click(primary())
    await vi.waitFor(() => expect(state.entries).toMatchObject([{ status: 'active', parallel: 1 }]))
    await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(false))
    expect(wrapper.find(`[data-template=${id}]`).exists()).toBe(false)
    expect((await items()).map((item) => item.name)).toContain(name)
  })

  it('alle drei stehen nebeneinander', async () => {
    const { wrapper, click, primary, state } = await open()
    for (const [index, id] of ['implement', 'review', 'retro'].entries()) {
      await click(wrapper.get(`[data-template=${id}]`))
      await vi.waitFor(() => expect(primary().attributes('disabled')).toBeUndefined())
      await click(primary())
      await vi.waitFor(() => expect(state.entries).toHaveLength(index + 1))
    }
    expect(state.entries.every(({ status }) => status === 'active')).toBe(true)
  })

  it('nennt den Grund, wenn kein Anbieter ohne Klick startet, und schaltet nichts ein', async () => {
    const { wrapper, click, primary, state } = await open(targets.direct)
    await click(wrapper.get('[data-template=implement]'))
    await vi.waitFor(() =>
      expect(wrapper.get('dialog [role=alert]').text()).toBe(
        'Der Anbieter eines Agentenschritts startet nicht unbeaufsichtigt.'
      )
    )
    expect(primary().attributes('disabled')).toBeDefined()
    expect(state.entries).toEqual([])
  })
})
