/**
 * Was die Handyseite zusammenhält und was jede Ansicht von ihr bekommt (remote-control/76): der Weg, das Geöffnete, die
 * Sessions, das Backlog und der Start neuer Chats. Eine Ansicht holt es sich mit `usePhone`; Rahmen und `PhoneApp.vue`
 * reichen nichts durch.
 */
import { computed, inject, provide, ref, watch, type InjectionKey, type Ref } from 'vue'
import { forgetPlace, storedPlace, storePlace } from '../place-store'
import type { Route } from '../route'
import { startProblemText } from '../start/start-choice'
import { agentKey, useAgents } from './use-agents'
import { useConnection } from './use-connection'
import { useDrafts } from './use-drafts'
import { startPlace } from './use-images'
import { useInbox } from './use-inbox'
import { useInstall } from './use-install'
import { useNewSession } from './use-new-session'
import { useOpened } from './use-opened'
import { providePage } from './use-page'
import { provideProjects } from './use-projects'
import { usePageTitle } from './use-page-title'
import { usePulls } from './use-pulls'
import { useRemoteText } from './use-remote-text'
import { useRoute } from './use-route'
import { useSessions } from './use-sessions'
import { useSheet } from './use-sheet'
import { useTreeStart } from './use-tree-start'
import { createRow, useViewFocus } from './use-view-focus'
import { useWaitingPulls } from './use-waiting-pulls'
import { useWays } from './use-ways'
import { useWide } from './use-wide'

function createPhone(panes: Readonly<Ref<HTMLElement | null>>) {
  const t = useRemoteText()
  const { forget, defaults } = providePage()
  const { paired, pairing, unsaved, device } = useConnection()
  // Ohne Zugang gibt es nichts, wohin es zurückginge.
  if (!paired.value && !pairing.value) forgetPlace()
  const kept = storedPlace()
  const {
    route,
    trail,
    go: move,
    reset: startOver
  } = useRoute(kept.routes, (before) => {
    // Die Zurück-Geste: Der Fokus geht auf die Zeile, die offen war.
    const over = before.session?.id ?? before.pull?.id ?? before.inbox?.id ?? (before.agent && agentKey(before.agent))
    settle(before.form ? (over ? undefined : createRow) : over)
  })
  const wide = useWide()
  const settleFocus = useViewFocus(panes)
  // Hier statt in der Ansicht: Der Browser bietet den Dialog gleich nach dem Laden an.
  const { installed, needsHelp, install } = useInstall()
  const { rows, failed, refresh, count, nextAfter, archived } = useSessions()
  const pulls = usePulls(() => route.value.tab === 'pulls' && (wide.value || !route.value.pull))
  const waitingPulls = useWaitingPulls(pulls.read)
  const inbox = useInbox(() => route.value.tab === 'inbox' && (wide.value || !route.value.inbox))
  const agents = useAgents(() => !!route.value.agents)
  const waiting = computed(() => ({ chats: count.value, inbox: inbox.count.value, pulls: waitingPulls.value }))
  const opened = useOpened({ route, rows, pulls: () => pulls.list.value?.rows, letters: inbox.rows })
  const { detail, writing } = opened
  const locked = computed(() => !paired.value || pairing.value)
  /** Was gerade geschah, bis man weitergeht: Das Geöffnete verschwand, oder eine neue Session blieb ohne Verknüpfung. */
  const news = ref<string>()
  const projects = provideProjects(() => {
    void refresh()
    void pulls.refresh()
    void inbox.refresh()
    void agents.refresh()
  })
  const { drafts, draftOf, clearDraft } = useDrafts(kept.drafts)
  const start = useNewSession((row, linked) => {
    forget(startPlace(start.form.value))
    // Wer das Formular inzwischen verließ, findet die Session in der Liste.
    if (writing.value === start.form.value) go({ ...origin(), session: row })
    if (!linked) news.value = t.value.pulls.unlinked
  }, kept.orders)
  const begin = useTreeStart(start.start, defaults)
  const {
    origin,
    show,
    showDraft,
    part,
    closeForm,
    openPull,
    closePull,
    openSession,
    openNext,
    openMap,
    openForm,
    openInbox,
    openAgents,
    openAgent,
    withdraw
  } = useWays({
    route,
    trail,
    move,
    go,
    drafts,
    orders: start.drafts,
    rows,
    pulls: computed(() => pulls.list.value?.rows),
    letters: inbox.rows
  })
  const { composing, named, problemHere, startingHere, written } = useSheet({
    rows,
    opened,
    filter: projects.name,
    start
  })
  /** Über dem Geöffneten; auf dem Handy ist die Liste dann verdeckt. */
  const banner = computed(() => (detail.value ? news.value : undefined))
  const notice = computed(() => {
    if (news.value) return detail.value ? undefined : news.value
    if (start.problem.value && !problemHere.value) return startProblemText(start.problem.value, t.value)
    return unsaved.value ? t.value.unsaved : undefined
  })

  /** `from`: die Kennung der Zeile, zu der es zurückgeht. */
  function go(next: Route, from?: string, over = false): void {
    // Im Formular steht der Grund schon; endet der Start erst danach, sagt ihn die Liste.
    if (problemHere.value) start.problem.value = undefined
    move(next, over)
    settle(from)
  }
  function settle(from?: string): void {
    news.value = undefined
    withdraw()
    void settleFocus(from)
  }
  /** Breit steht das Backlog daneben und zeigt den neuen Stand. */
  const handed = (): void => void (wide.value && pulls.refresh())
  /** Das Geöffnete gibt es nicht mehr. */
  function lost(to: Route, text: string): void {
    go(to)
    news.value = text
  }
  usePageTitle(() => (locked.value ? undefined : t.value.tabs[route.value.tab]))
  // Die Erweiterung ging am Rechner aus: Den Bereich gibt es nicht mehr.
  watch(
    () => device.value.pulls,
    (offered) => {
      if (offered) return
      pulls.reset()
      const { tab, session: open } = route.value
      if (tab === 'pulls') go({ tab: 'chats', ...(open && { session: open }) })
    }
  )
  watch(
    () => device.value.inbox,
    (offered) => {
      if (offered) return
      inbox.reset()
      agents.reset()
      const { tab, agents: open } = route.value
      if (tab === 'inbox') go({ tab: 'chats' })
      else if (open) go({ tab: 'device' })
    }
  )
  watch(
    () => ({ routes: trail.value.routes, drafts: [...drafts], orders: [...start.drafts] }),
    (place) => {
      if (paired.value) storePlace(place)
    }
  )
  watch(paired, (now) => {
    if (now) return
    startOver()
    settle()
    forgetPlace()
    rows.value = undefined
    pulls.reset()
    inbox.reset()
    agents.reset()
    projects.reset()
    drafts.clear()
    start.reset()
    forget()
  })
  return {
    /** Für den Rahmen: was offen steht und was darüber zu sagen ist. */
    frame: { wide, detail, locked, banner, notice, waiting },
    /** Für die Ansichten. */
    phone: {
      navigation: {
        route,
        go,
        lost,
        origin,
        show,
        showDraft,
        part,
        closeForm,
        openPull,
        closePull,
        openSession,
        openNext,
        openMap,
        openForm,
        openInbox,
        openAgents,
        openAgent,
        toSettings: () => go({ tab: 'device' })
      },
      opened,
      /** Das gewählte Projekt, dasselbe für Chats, Inbox, Backlog und Agenten, und was zur Wahl steht. */
      project: projects.name,
      projects,
      sessions: { rows, failed, refresh, nextAfter, archived, drafts, draftOf, clearDraft },
      backlog: { ...pulls, handed },
      inbox,
      agents,
      starts: {
        begin,
        start: start.start,
        /** Ob irgendwo eine Session beginnt; `starting`: die des Formulars, das gerade zu sehen ist. */
        busy: start.starting,
        starting: startingHere,
        problem: problemHere,
        understood: () => (start.problem.value = undefined),
        named,
        composing,
        written,
        write: (form: string, text: string) => start.drafts.set(form, text)
      },
      installation: { installed, needsHelp, install }
    }
  }
}

type Phone = ReturnType<typeof createPhone>['phone']
const phoneKey: InjectionKey<Phone> = Symbol('phone')

/** Einmal, in `PhoneApp.vue`; `panes`: worin der Fokus beim Wechsel der Ansicht landet. Die Rückgabe gilt dem Rahmen. */
export function providePhone(panes: Readonly<Ref<HTMLElement | null>>) {
  const { phone, frame } = createPhone(panes)
  provide(phoneKey, phone)
  return { ...frame, phone }
}

/** Für jede Ansicht. */
export function usePhone(): Phone {
  const phone = inject(phoneKey)
  if (!phone) throw new Error('Keine Handyseite: PhoneApp.vue stellt sie bereit.')
  return phone
}
