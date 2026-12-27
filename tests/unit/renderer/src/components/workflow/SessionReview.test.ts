import { afterEach, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { session } from '@tests/unit/builders'
import { sids } from '@tests/fakes/session-id'
import AppRibbon from '@src/renderer/src/components/frame/AppRibbon.vue'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import SessionTile from '@src/renderer/src/components/sessions/SessionTile.vue'
import SessionHeader from '@src/renderer/src/components/sessions/SessionHeader.vue'
import SessionFooter from '@src/renderer/src/components/sessions/SessionFooter.vue'
import NativeChatIdentity from '@src/renderer/src/components/sessions/NativeChatIdentity.vue'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { openBoard, ticket } from './workflow-fixture'

const waiting = ticket('02', { stage: 'verify', sessions: sids('s1') })
const active = session({ id: 's1', title: 'Karte', location: 'background', status: 'free' })
const mounts: { unmount(): void }[] = []
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
})

it('zählt nur die Prüfliste, lässt „braucht dich“ vor und kehrt nach der letzten Prüfung zur Featurezahl zurück', async () => {
  const { wrapper } = mountWithApp(AppRibbon, {
    props: { environmentPath: '/demo', choose: () => Promise.resolve() }
  })
  useSidebarStore().setRibbonExpanded(true)
  mounts.push(wrapper)
  const board = openBoard({
    tickets: [
      waiting,
      ticket('03', { status: 'ready-for-human' }),
      ticket('04', { stage: 'verify', status: 'resolved' })
    ]
  })
  const sessions = useSessionsStore()
  const backlog = () => wrapper.get('#ribbon-features')
  await nextTick()
  expect(backlog().get('.word').text()).toBe('2 zu prüfen')
  expect(backlog().attributes('aria-label')).toBe('Feature Backlog, 2 zu prüfen')
  sessions.sessions = [{ ...active, status: 'needs-you' }]
  await nextTick()
  expect(backlog().get('.word').text()).toBe('1 braucht dich')
  expect(backlog().attributes('aria-label')).toBe('Feature Backlog, 1 braucht dich')
  sessions.sessions = [{ ...active, status: 'ended', location: 'nowhere' }]
  await nextTick()
  expect(backlog().get('.word').text()).toBe('2 zu prüfen')
  board.snapshot = { ...board.snapshot!, tickets: [{ ...waiting, stage: 'build' }] }
  await nextTick()
  expect(backlog().get('.word').text()).toBe('1 Feature')
  expect(backlog().text()).not.toContain('zu prüfen')
})

it('zeigt den Prüfchip in Kachel, Fußzeile und nativem Kopf, ohne den Status zu ändern, und entfernt ihn bei Abschluss', async () => {
  const { wrapper: tile, pinia } = mountWithApp(SessionTile, { props: { session: active } })
  const { wrapper: header } = mountWithApp(SessionHeader, {
    pinia,
    props: { sessionId: active.id, sessions: [active] }
  })
  // Das Ticket einer Session steht in ihrer Fußzeile, das Statuswort in der Kopfzeile (sessions/65).
  const { wrapper: footer } = mountWithApp(SessionFooter, {
    pinia,
    props: { sessionId: active.id, sessions: [active] }
  })
  const { wrapper: native } = mountWithApp(NativeChatIdentity, {
    pinia,
    props: { sessionId: active.id, status: 'free', title: 'Karte', providerId: undefined }
  })
  const rows = [tile, footer, native]
  const statusRows = [tile, header, native]
  mounts.push(...rows, header)
  const before = statusRows.map((row) => row.get('.status-word').text())
  const board = openBoard({ tickets: [waiting] })
  await nextTick()
  for (const row of rows) expect(row.get('.ticket-link + .review-chip').text()).toBe('zur Prüfung')
  expect(statusRows.map((row) => row.get('.status-word').text())).toEqual(before)
  board.snapshot = { ...board.snapshot!, tickets: [{ ...waiting, status: 'resolved' }] }
  await nextTick()
  for (const row of rows) expect(row.find('.review-chip').exists()).toBe(false)
  board.snapshot = { ...board.snapshot!, tickets: [waiting] }
  const ended = { ...active, status: 'ended' as const, location: 'nowhere' as const }
  await tile.setProps({ session: ended })
  await footer.setProps({ sessions: [ended], reading: true })
  await native.setProps({ status: 'ended' })
  for (const row of rows) {
    expect(row.find('.review-chip').exists()).toBe(false)
    expect(row.get('.ticket-link').text()).toContain('#02')
  }
})
