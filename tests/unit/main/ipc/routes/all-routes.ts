import { testGitMain } from '../plugins/test-git-main'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { jsonProfile } from '@src/main/adapters/app-data/profile'
import { memoryAppData } from '@tests/fakes/app-data'
import { onTestFinished } from 'vitest'
import { createSerially } from '@src/shared/util/serially'
import { routeAll, type RouteDependencies } from '@src/main/ipc/routes/all'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeHarness } from '@tests/support/route-harness'
import { catalogueTexts } from '@src/shared/prompts/text-of'

/** Ungenutzte Abhängigkeiten sind Platzhalter, die Routen greifen erst beim Aufruf darauf zu. */
export function allRoutes(parts: Record<string, unknown> = {}) {
  return routeHarness<Page>((router) => {
    const appData = memoryAppData().appData
    const profile = jsonProfile(appData, { error: () => {} }, 'posix')
    const dependencies = {
      platform: { id: 'linux' },
      cli: {},
      reviewProfile: profile.reviews,
      extensionProfile: profile.extensions,
      costProfile: profile.costs,
      inboxProfile: profile.inbox,
      studioProfile: profile.studio,
      editor: profile.editor,
      research: profile.research,
      workflows: profile.workflows,
      automations: profile.automations,
      sessionChoices: profile.sessionChoices,
      boardConfig: profile.boardConfig,
      recentItems: profile.recents.items,
      sessionFavorites: profile.sessionFavorites,
      chatReads: profile.chatReads,
      chatGroups: profile.chatGroups,
      chatOrder: profile.chatOrder,
      sessionAgents: profile.sessionAgents,
      pullOrder: profile.pullOrder,
      chatWakes: profile.chatWakes,
      heldMessages: profile.heldMessages,
      answerSenders: profile.answerSenders,
      data: {},
      sessionIdOf: () => undefined,
      pty: {},
      preview: { studio: {} },
      // Die Gäste des Kerns (erweiterungen/30); das Studio meldet sich erst beim Start an (36). Die Assistenten des
      // Studios (erweiterungen/31) starten es mit, darum melden Gäste und Ollama-Werkzeug sich an und ab.
      guests: {
        studio: { onHostEvent: () => ({ dispose() {} }) },
        register: () => ({ dispose() {} }),
        isChat: () => false
      },
      localTools: { offerStudio: () => ({ dispose() {} }) },
      // Die Inbox baut ihre Dienste beim Start (erweiterungen/08): ihr Journal antwortet nicht. Das Studio legt seine
      // Aufnahmen erst bei Gebrauch ab.
      // Die Interaktionsseiten: der Speicher der Fragen ist leer.
      ports: {
        inboxJournal: () => async () => ({ reason: 'unavailable' }),
        captureStore: () => ({}),
        whiteboardProfile: () => ({}),
        interactionStore: () => ({})
      },
      agentProvider: {},
      // Remote Control liest das Kontingent erst, wenn ein Chat danach fragt (remote-control/221).
      providers: { quota: {} },
      // Der Dienst der Prompttexte kommt aus dem Zusammenbau (cli-aufrufe/17); die Route hört nur zu.
      // Die Prompttexte ohne Abweichungen; Studio und Workflow-Assistent lesen sie beim Aufruf (cli-aufrufe/22).
      prompts: { onChanged: () => () => {}, filled: catalogueTexts('de') },
      // Die Abweichungen der CLI-Aufrufe melden Änderungen an alle Seiten (cli-aufrufe/08).
      callOverrides: { onChanged: () => () => {} },
      // Die Konten melden Änderungen an alle Seiten (mehrere-konten/02).
      accounts: { onChanged: () => ({ dispose() {} }) },
      // Das Standardkonto eines Ordners, auch für Sessions vom Handy (remote-control/10).
      unattendedAccount: { of: () => 'claude' },
      policy: {},
      log: { error: () => {}, warn: () => {}, info: () => {} },
      sessions: {},
      // Mithören an nativen Sessions meldet sich beim Zusammenbau an (Ticket 62).
      nativeSessions: {
        mailProviders: [],
        overview: { onChanged: () => ({ dispose() {} }) },
        observe: () => ({ dispose() {} })
      },
      windows: {},
      // Git (`git.*`, architecture/131) und die Erweiterung Worktrees (architecture/127) hören beim Start auf die Listen der Wächter.
      worktrees: { onViewsChanged: () => ({ dispose() {} }) },
      files: {},
      scopes: createConnectionScopes(() => {}),
      system: {},
      appFiles: { file: (name: string) => `/profil/${name}` },
      claudeReady: {},
      opener: {},
      // Den Auflöser der Dienste gibt es hier nicht; die Läufe melden sich nur an (workflow-board/77).
      connectWorkflowRuns: () => {},
      projectWrites: createSerially(),
      // Melden sich beim Zusammenbau an (Tickets 62, 58): Meldung neuer Fakten und erledigter Versände.
      workContexts: { onFacts: () => ({ dispose() {} }), onSettled: () => ({ dispose() {} }) },
      // Der Schalter der Liste (erweiterungen/07): keine Erweiterung aus, auch die standardmäßig aus (erweiterungen/32).
      settings: {
        get: (key: string) => (key === 'pluginSwitches' ? { 'extension-development': 'on' } : []),
        onSet: () => () => {}
      },
      // `events_since` schließt sich beim Zusammenbau an (architecture/126); Grants hat die Erweiterungs-Entwicklung.
      // Keine Nutzer-Erweiterungen in der Grundprobe. Einzelne Fälle können die Aufsicht einsetzen.
      extensionHost: { interceptors: () => [], checksReady: async () => {} },
      extensionToolAnswers: { connectEvents: () => {} },
      quit: { askStop: async () => false },
      quitting: () => false,
      sessionTools: { all: () => [] },
      ...parts
    } as unknown as RouteDependencies
    const routes = routeAll(router, dependencies, createTraceStore().ports, testGitMain())
    onTestFinished(() => routes.dispose())
  })
}
