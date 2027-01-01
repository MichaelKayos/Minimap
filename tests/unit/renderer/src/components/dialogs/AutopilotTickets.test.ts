import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { contract } from '@src/shared/contract'
import { messages } from '@src/shared/i18n/current'
import { defaultConfig } from '@src/shared/workflow/config'
import BoardCard from '@src/renderer/src/components/workflow/BoardCard.vue'
import AutopilotTickets from '@src/renderer/src/components/dialogs/AutopilotTickets.vue'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { session, ticket } from '@tests/unit/builders'
import { sid } from '@tests/fakes/session-id'

const path = (number: string): string => `.scratch/alpha/issues/${number}-t.md`

const view = (fields: Partial<AutopilotView> = {}): AutopilotView => ({
  known: true,
  on: true,
  concurrency: 1,
  running: 0,
  trigger: { kind: 'set', column: 'ready' },
  starting: [],
  pickable: [],
  held: [],
  claimed: [],
  stuck: [],
  runs: [],
  ...fields
})

const workflow = defaultConfig(
  { inbox: 'Inbox', clarify: 'Clarify', ready: 'Ready', build: 'Build', verify: 'Verify', closed: 'Closed' },
  'P',
  'F',
  'B'
)

async function mountTickets(state: AutopilotView, language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  const mounted = mountWithApp(AutopilotTickets, { api, language })
  const board = useWorkflowStateStore()
  board.config = workflow
  board.snapshot = {
    root: '.scratch',
    features: [],
    unreadable: [],
    tickets: [
      ticket({ path: path('02'), number: '02', title: 'Zwei' }),
      ticket({ path: path('03'), number: '03', title: 'Drei' }),
      ticket({ path: path('04'), number: '04', title: 'Vier' })
    ]
  }
  useAutopilotStore().view = state
  await flushPromises()
  return { ...mounted, api }
}

it('zeigt auf der Board-Karte den fremden Branch mit PR', async () => {
  const branch = 'minimap/alpha/02-test'
  const url = 'https://github.com/Test/repo/pull/42'
  const { wrapper } = mountWithApp(BoardCard, {
    language: 'de',
    props: { ticket: ticket({ path: path('02') }), dragging: false }
  })
  useAutopilotStore().view = view({ remote: [{ branch, ticket: path('02'), until: 123, url }] })
  await flushPromises()
  expect(wrapper.get('.remote-claim').text()).toContain('Auf anderem Rechner')
  expect(wrapper.get('.remote-claim').text()).toContain(branch)
  expect(wrapper.get('.remote-claim button').text()).toBe(url)
})

it('zeigt den fremden Branch ohne erneuten Start', async () => {
  const branch = 'minimap/alpha/02-test'
  const { wrapper } = await mountTickets(view({ remote: [{ branch, ticket: path('02'), until: 123 }] }))
  const group = wrapper.get('[aria-labelledby="autopilot-remote"]')
  expect(group.text()).toContain('Auf anderem Rechner')
  expect(group.text()).toContain(branch)
  expect(group.find('button').exists()).toBe(false)
})

const squash = (text: string): string => text.replace(/\s+/g, ' ').trim()
const stuckOf = (wrapper: Awaited<ReturnType<typeof mountTickets>>['wrapper']) =>
  wrapper.get('[aria-labelledby="autopilot-stuck"]')

describe('Reiter „Tickets“: Hängengeblieben', () => {
  const stuck = view({ stuck: [{ ticket: path('02'), worktree: '/w/alpha-02' }] })

  it('Ursache als Punkt und Wort, Worktree und „Erneut starten“', async () => {
    const { wrapper } = await mountTickets(stuck)
    const row = stuckOf(wrapper).get('li')
    expect(row.get('.status .status-word').text()).toBe('hängengeblieben')
    expect(row.find('.status .status-dot').exists()).toBe(true)
    expect(row.get('.worktree-name').text()).toBe('alpha-02')
    expect(row.get('.retry').text()).toBe('Erneut starten')
  })

  it('startet schon: ein Wort neben dem Knopf, bis zum nächsten Versuch', async () => {
    const { wrapper, api } = await mountTickets(stuck)
    api.answer(contract.autopilot.retry, () => ({ reason: 'starting' as const }))
    await stuckOf(wrapper).get('.retry').trigger('click')
    await flushPromises()
    expect(stuckOf(wrapper).get('.refused').text()).toBe('startet schon')

    api.answer(contract.autopilot.retry, () => ({ sessionId: sid('n') }))
    await stuckOf(wrapper).get('.retry').trigger('click')
    await flushPromises()
    expect(stuckOf(wrapper).find('.refused').exists()).toBe(false)
  })

  it('kein Fenster offen, auch auf Englisch', async () => {
    const { wrapper, api } = await mountTickets(stuck, 'en')
    api.answer(contract.autopilot.retry, () => ({ reason: 'no-window' as const }))
    await stuckOf(wrapper).get('.retry').trigger('click')
    await flushPromises()
    expect(stuckOf(wrapper).get('.refused').text()).toBe('no window open')
  })

  it('ein Fehlstart zeigt kein Wort: Ursache und Zeit kommen mit dem Stand', async () => {
    const { wrapper, api } = await mountTickets(stuck)
    api.answer(contract.autopilot.retry, () => ({ reason: 'start-failed' as const }))
    await stuckOf(wrapper).get('.retry').trigger('click')
    await flushPromises()
    expect(stuckOf(wrapper).find('.refused').exists()).toBe(false)
  })
})

describe('Reiter „Tickets“: Ursache eines Fehlstarts (Q78)', () => {
  const failedStart = view({
    stuck: [
      {
        ticket: path('02'),
        worktree: '/w/alpha-02',
        failed: { ticket: path('02'), reason: 'start-failed', at: 5, failure: 'workspace-trust' }
      }
    ]
  })

  it('steht als Wort neben „Start gescheitert“, ohne Ausgabe, wenn keine da ist', async () => {
    const { wrapper } = await mountTickets(failedStart)
    const row = stuckOf(wrapper).get('li')
    expect(row.get('.status-word').text()).toBe('Start gescheitert')
    expect(row.get('.cause').text()).toBe('Ordner nicht vertraut')
    expect(row.find('.output-toggle').exists()).toBe(false)
  })

  it('auf Englisch', async () => {
    const { wrapper } = await mountTickets(failedStart, 'en')
    expect(stuckOf(wrapper).get('.cause').text()).toBe('folder not trusted')
  })

  it('kein Ursachenwort bei einem hängengebliebenen Ticket ohne Fehlstart', async () => {
    const { wrapper } = await mountTickets(view({ stuck: [{ ticket: path('02'), worktree: '/w/alpha-02' }] }))
    expect(stuckOf(wrapper).find('.cause').exists()).toBe(false)
  })

  it('zeigt die Befehle ohne Zustimmung als Liste unter dem Wort, nicht unter „Ausgabe“ (Q82)', async () => {
    const { wrapper } = await mountTickets(
      view({
        stuck: [
          {
            ticket: path('02'),
            worktree: '/w/alpha-02',
            failed: {
              ticket: path('02'),
              reason: 'prepare-failed',
              at: 5,
              failure: 'setup-approval',
              affected: ['npm ci', 'npm run build']
            }
          }
        ]
      })
    )
    const row = stuckOf(wrapper).get('li')
    expect(row.get('.cause').text()).toBe('Befehle nicht zugelassen')
    expect(row.findAll('.affected li').map((item) => item.text())).toEqual(['npm ci', 'npm run build'])
    expect(row.find('.output-toggle').exists()).toBe(false)
  })
})

describe('Reiter „Tickets“: Worktree fehlt (Q37)', () => {
  it('steht rot unter Hängengeblieben, ohne „Erneut starten“, und zählt mit', async () => {
    const { wrapper } = await mountTickets(
      view({
        stuck: [{ ticket: path('02'), worktree: '/w/alpha-02' }],
        held: [{ ticket: path('03'), reason: 'worktree-missing' }]
      })
    )
    expect(squash(stuckOf(wrapper).get('h2').text())).toBe('Hängengeblieben (2)')
    const missing = stuckOf(wrapper).findAll('li')[1]!
    expect(missing.get('.ticket-title').text()).toBe('Drei')
    expect(missing.get('.status').classes()).toContain('status-failed')
    expect(missing.get('.status-word').text()).toBe('Worktree fehlt')
    expect(missing.find('.retry').exists()).toBe(false)
  })

  it('auch allein öffnet es den Abschnitt; auf Englisch „Worktree missing“', async () => {
    const { wrapper } = await mountTickets(view({ held: [{ ticket: path('03'), reason: 'worktree-missing' }] }), 'en')
    expect(stuckOf(wrapper).get('.status-word').text()).toBe('Worktree missing')
  })
})

describe('Reiter „Tickets“: die übrigen Abschnitte', () => {
  it('zeigt die zugeordnete freie Session und den unbekannten Status mit Einstieg zum Chat', async () => {
    const { wrapper } = await mountTickets(
      view({
        held: [
          { ticket: path('02'), reason: 'live' },
          { ticket: path('03'), reason: 'unknown' }
        ]
      })
    )
    const board = useWorkflowStateStore()
    board.snapshot = {
      ...board.snapshot!,
      tickets: [ticket({ path: path('02'), sessions: ['a'] }), ticket({ path: path('03'), sessions: ['b'] })]
    }
    useSessionsStore().sessions = [
      session({ id: 'a', kind: 'native', status: 'free', location: 'app' }),
      session({ id: 'b', kind: 'native' })
    ]
    await flushPromises()
    const rows = wrapper.get('.working').findAll('li')
    expect(rows[0]!.text()).toContain('Session zugeordnet')
    expect(rows[0]!.get('.status-word').text()).toBe('frei')
    expect(rows[1]!.get('.status-word').text()).toBe('Status unbekannt')
    await rows[1]!.get('.open').trigger('click')
    expect(wrapper.emitted('open')?.[0]?.[0]).toMatchObject({ id: 'b', kind: 'native' })
  })

  it('führt auch zur beendeten Session, die noch geweckt wird und ihr Ticket darum hält (remote-control/543)', async () => {
    const { wrapper } = await mountTickets(view({ held: [{ ticket: path('02'), reason: 'live' }] }))
    const board = useWorkflowStateStore()
    board.snapshot = { ...board.snapshot!, tickets: [ticket({ path: path('02'), sessions: ['a'] })] }
    useSessionsStore().sessions = [session({ id: 'a', kind: 'native', status: 'ended', location: 'nowhere' })]
    await flushPromises()
    await wrapper.get('.working .open').trigger('click')
    expect(wrapper.emitted('open')?.[0]?.[0]).toMatchObject({ id: 'a' })
  })

  it('ohne Hängengebliebene kein Abschnitt dafür; In Arbeit und Letzte Läufe sagen „Keine.“', async () => {
    const { wrapper } = await mountTickets(view())
    expect(wrapper.find('[aria-labelledby="autopilot-stuck"]').exists()).toBe(false)
    expect(wrapper.get('.working .empty').text()).toBe('Keine.')
    expect(wrapper.get('[aria-labelledby="autopilot-recent"] .empty').text()).toBe('Keine.')
    expect(wrapper.get('[aria-labelledby="autopilot-next"] .empty').text()).toBe('Ready leer')
  })

  it('Als Nächstes nennt ein Ticket, das ein Workflow hält, mit dem Grund als Wort (workflows/28)', async () => {
    const { wrapper } = await mountTickets(
      view({
        pickable: [{ ticket: path('03') }],
        held: [
          { ticket: path('02'), reason: 'workflow' },
          { ticket: path('04'), reason: 'journal' }
        ]
      })
    )
    const rows = wrapper.get('[aria-labelledby="autopilot-next"]').findAll('li')
    expect(rows).toHaveLength(3)
    expect(rows[0]!.text()).not.toContain('Workflow')
    expect(rows[1]!.text()).toContain('Zwei')
    expect(rows[1]!.text()).toContain('Workflow hält das Ticket')
    expect(rows[2]!.text()).toContain('Laufjournal der Workflows nicht lesbar')
  })

  it('In Arbeit: Punkt und Wort im Ton der Session, startet ohne Farbe', async () => {
    const { wrapper } = await mountTickets(
      view({ starting: [path('04')], runs: [{ ticket: path('02'), sessionId: sid('a'), start: 1, result: 'running' }] })
    )
    useSessionsStore().sessions = [session({ id: 'a', status: 'running' })]
    await flushPromises()
    const rows = wrapper.get('.working').findAll('li')
    expect(rows.map((one) => squash(one.get('.status').text()))).toEqual(['läuft', 'startet'])
    expect(rows[0]!.get('.status').classes()).toContain('status-running')
    expect(rows[1]!.get('.status').classes()).not.toContain('status-running')
    expect(rows[0]!.get('.open').text()).toBe('Öffnen')
  })

  it('In Arbeit: Ein für eine Fastlane angehaltener Lauf heißt angehalten und nennt, worauf er wartet (workflows/90)', async () => {
    const run = (number: string) => ({
      ticket: path(number),
      sessionId: sid('a'),
      start: 1,
      result: 'running' as const
    })
    const { wrapper } = await mountTickets(view({ runs: [run('02'), run('03')] }))
    useWorkflowRunsStore().stack = {
      lane: { key: 'org/demo#352', folder: 'demo', own: true, pull: 352 },
      works: [],
      haltedTickets: [path('02')]
    }
    await flushPromises()
    const rows = wrapper.get('.working').findAll('li')
    expect(rows.map((one) => one.get('.status').text())).toEqual(['läuft', 'angehalten'])
    expect(rows[1]!.text()).toContain('bis PR 352 fertig ist')
    expect(rows[0]!.text()).not.toContain('PR 352')
    expect(rows[1]!.get('.status').classes()).toEqual(['status'])
  })

  it('In Arbeit: neben „braucht dich“ der Grund, warum die Entscheidung nicht hinausging (cli-aufrufe/53)', async () => {
    const run = { ticket: path('02'), start: 1, result: 'needs-you' as const }
    const { wrapper } = await mountTickets(view({ runs: [{ ...run, failure: 'flag-unknown' }] }))
    expect(wrapper.get('.working li .cause').text()).toBe(messages().failures.refusals['flag-unknown'])
    useAutopilotStore().view = view({ runs: [run] })
    await flushPromises()
    expect(wrapper.find('.working li .cause').exists()).toBe(false)
  })

  it('Hängengeblieben: Ein Lauf mit geschlossener Frage braucht dich (agent-inbox/13)', async () => {
    const run = { ticket: path('02'), sessionId: sid('a'), start: 1, result: 'needs-you' as const }
    const { wrapper } = await mountTickets(view({ runs: [run], stuck: [{ ticket: path('02'), worktree: '/wt/02' }] }))
    expect(stuckOf(wrapper).get('.status-word').text()).toBe('braucht dich')
  })

  it('In Arbeit ohne Zeit, nur „gerade“ für ein frisch abgeholtes Ticket (Q45)', async () => {
    const { wrapper } = await mountTickets(
      view({
        runs: [
          { ticket: path('02'), sessionId: sid('a'), start: Date.now() - 600_000, result: 'running' },
          { ticket: path('03'), sessionId: sid('b'), start: Date.now(), result: 'running' }
        ]
      })
    )
    const rows = wrapper.get('.working').findAll('li')
    expect(rows.map((one) => one.find('time').exists())).toEqual([false, false])
    expect(rows.map((one) => one.find('.fresh').exists() && one.get('.fresh').text())).toEqual([false, 'gerade'])
  })

  it('Öffnen meldet die Session', async () => {
    const { wrapper } = await mountTickets(
      view({ runs: [{ ticket: path('02'), sessionId: sid('a'), start: 1, result: 'running' }] })
    )
    useSessionsStore().sessions = [session({ id: 'a', status: 'needs-you' })]
    await flushPromises()
    await wrapper.get('.working .open').trigger('click')
    expect(wrapper.emitted('open')?.[0]?.[0]).toMatchObject({ id: 'a' })
  })

  it('Letzte Läufe mit Beginn und Ende wie im Clickdummy (Q80)', async () => {
    const today = new Date()
    const at = (hour: number, minute: number): number =>
      new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour, minute).getTime()
    const { wrapper } = await mountTickets(
      view({ runs: [{ ticket: path('03'), start: at(0, 5), end: at(0, 6), result: 'in-review' }] })
    )
    const time = wrapper.get('[aria-labelledby="autopilot-recent"] li time')
    expect(time.text()).toBe('00:05–00:06')
    expect(time.attributes('datetime')).toBe(new Date(at(0, 5)).toISOString())
  })

  it('Letzte Läufe: Punkt nur bei einem Ton', async () => {
    const { wrapper } = await mountTickets(
      view({
        runs: [
          { ticket: path('03'), start: 1, end: 2, result: 'in-review' },
          { ticket: path('04'), start: 3, end: 4, result: 'check-red' }
        ]
      })
    )
    const rows = wrapper.get('[aria-labelledby="autopilot-recent"]').findAll('li')
    expect(rows.map((one) => squash(one.get('.status').text()))).toEqual(['Check rot', 'in Prüfung'])
    expect(rows.map((one) => one.find('.status-dot').exists())).toEqual([true, false])
  })
})
