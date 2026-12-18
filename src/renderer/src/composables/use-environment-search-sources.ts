import type { Session } from '../../../shared/session'
import { api } from '../app/api'
import type { InboxThread } from '../agent-inbox/threads'
import type { SearchSource } from '../search/app-search'
import { chatTextSource } from '../search/sources/chat-text'
import { chatSource } from '../search/sources/chats'
import { sessionSource } from '../search/sources/sessions'
import { shellSource } from '../search/sources/shells'
import { ticketSource } from '../search/sources/tickets'
import { worktreeSource } from '../search/sources/worktrees'
import { openable as openableIn } from '../sessions/session-facts'
import { useDrawerStore } from '../stores/drawer'
import { useGitBranchStore } from '../stores/git-branch'
import { useInboxStore } from '../stores/inbox'
import { useInboxChatOpenStore } from '../stores/inbox-chat-open'
import { useSessionsStore } from '../stores/sessions'
import { useShellsStore } from '../stores/shells'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { shellStateWord } from '../terminal/shell-facts'
import { useMessages } from './use-i18n'
import { useSidebarActions } from './use-sidebar-actions'

/**
 * Die Quellen aus den Stores des offenen Ordners (suche/03): Sessions, Tickets,
 * Chats, Worktrees und Terminals, dazu die Nachrichten der Chats (suche/08, über
 * den Index der Inbox, suche/10).
 * Jede liest den Stand erst beim Suchen, damit eine Änderung in einem Store
 * (etwa der Status einer Session) die offene Suche und ihre Markierung nicht
 * neu beginnt. Öffnen tut, was ein Klick tut (Q19).
 */
export function useEnvironmentSearchSources(): readonly SearchSource[] {
  const t = useMessages()
  const sessions = useSessionsStore()
  const terminals = useTerminalsStore()
  const workflow = useWorkflowStateStore()
  const navigation = useWorkflowNavigationStore()
  const inbox = useInboxStore()
  const chatOpen = useInboxChatOpenStore()
  const worktrees = useWorktreesStore()
  const gitBranch = useGitBranchStore()
  const shells = useShellsStore()
  const view = useViewStore()
  const drawer = useDrawerStore()
  const sidebar = useSidebarActions()

  const openable = (session: Session): boolean => openableIn(session, terminals.openIds)
  const threads = (): InboxThread[] => inbox.rows.map(({ thread }) => thread)

  // Die Chats erst, wenn die Inbox ihren ersten Stand hat; sonst fände eine frühe Suche keinen Chat.
  const afterInbox = (source: SearchSource): SearchSource => ({
    ...source,
    search: (query, signal, progress) =>
      inbox.waiting
        ? inbox.settled().then(() => source.search(query, signal, progress))
        : source.search(query, signal, progress)
  })

  const toWorkspace = (shown: boolean): void => {
    if (shown) drawer.close({ focusWorkspace: true })
  }

  return [
    sessionSource({
      read: () => ({
        messages: t.value,
        sessions: sessions.sessions ?? [],
        tickets: workflow.tickets,
        features: workflow.features,
        now: Date.now(),
        openable
      }),
      open: (session, mode) => {
        if (mode === 'beside') sidebar.openBeside(session)
        else if (openable(session)) void sidebar.open(session)
      }
    }),
    ticketSource({
      read: () => ({
        messages: t.value,
        epics: workflow.config?.epics ?? [],
        features: workflow.features,
        tickets: workflow.tickets
      }),
      open: {
        ticket: sidebar.openTicket,
        feature: (id) => {
          drawer.close()
          navigation.showBoard(id)
        },
        epic: (id) => {
          drawer.close()
          navigation.showEpic(id)
        }
      }
    }),
    // Namen wie in der Inbox: Profile und freigegebene Postfächer (Inbox V2).
    afterInbox(
      chatSource({
        read: () => ({ messages: t.value, threads: threads(), profiles: inbox.recipients }),
        open: (threadId) => {
          drawer.close()
          void chatOpen.openChat(threadId)
        }
      })
    ),
    // suche/08, suche/10: Nachrichten der Chats im Reiter „Text“, gefunden vom Index der Inbox.
    afterInbox(
      chatTextSource({
        find: (query) => api.inbox.search({ query }),
        read: () => ({ messages: t.value, threads: threads(), profiles: inbox.recipients }),
        open: (threadId, messageId) => {
          drawer.close()
          void chatOpen.openChat(threadId, messageId)
        }
      })
    ),
    worktreeSource({
      read: () => ({
        messages: t.value,
        git: worktrees.support === 'git',
        mainBranch: gitBranch.branch,
        worktrees: worktrees.worktrees
      }),
      open: (path) => void sidebar.openWorktree(path)
    }),
    shellSource({
      read: () =>
        shells.shells.map((shell) => ({
          id: shell.id,
          title: shells.titleOf(shell.id),
          folder: shells.folderOf(shell.id),
          ended: shell.state === 'open' ? undefined : shellStateWord(shell, t.value.environment.shell)
        })),
      // Daneben: ein neues Feld neben dem aktiven; steht die Shell schon in einem, wird es aktiv.
      open: (id, mode) =>
        void (mode === 'beside' ? view.open({ kind: 'shell', shell: id }) : shells.show(id)).then(toWorkspace)
    })
  ]
}
