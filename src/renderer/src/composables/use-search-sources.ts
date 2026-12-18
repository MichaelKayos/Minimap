import { computed, ref, type ComputedRef } from 'vue'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import type { SearchGroup, SearchHit, SearchSource } from '../search/app-search'
import { actionSource } from '../search/sources/actions'
import { textSource } from '../search/sources/text'
import { corePlugins } from '../../../shared/plugins'
import { stoppedCommands } from '../../../shared/plugins/registry'
import { useAppCommandsStore } from '../stores/app-commands'
import { useEnvironmentStore } from '../stores/environment'
import { useSettingsStore } from '../stores/settings'
import { useStartupStore } from '../stores/startup'
import { useUserExtensionsStore } from '../stores/user-extensions'
import type { SimplePage } from '../frame/pages'
import { useViewStore } from '../stores/view'
import { useWorkspaceSwitcherStore } from '../stores/workspace-switcher'
import { useEnvironmentSearchSources } from './use-environment-search-sources'
import { useFileSource } from './use-file-source'
import { currentLanguage, useMessages } from './use-i18n'
import { useRecentSearch } from './use-recent-search'
import { showWorkspaceSwitcher } from './use-workspace-switcher'
import { useTextSearchRun } from './use-text-search'

/** Was die Suche aus den Stores bekommt: ihre Quellen und was sie ohne Eingabe zeigt. */
interface SearchSources {
  /** Die Quellen dieses Fensters; auf der Startseite nur die Aktionen (Q26). */
  sources: ComputedRef<readonly SearchSource[]>
  inEnvironment: ComputedRef<boolean>
  /** Die Schnellaktionen über allem, ohne Eingabe (Q4). */
  quick(): SearchHit[]
  /** Je Kategorie, was zuletzt verwendet wurde (Q24); auf der Startseite die Ordner (Q26). */
  recent(): SearchGroup[]
  /** Nach dem Öffnen über die Suche: zählt, wo kein Store es selbst meldet (suche/05). */
  noteOpened(hit: SearchHit): void
}

/**
 * Das Register der Quellen (Q32): Hier bekommt jede Quelle ihre Daten aus den
 * Stores, die Quelle selbst ist ein reines Modul unter `search/sources/`. Eine
 * neue Quelle ist dort eine Datei und hier eine Zeile in `sources`.
 */
export function useSearchSources(): SearchSources {
  const t = useMessages()
  const environments = useEnvironmentStore()
  const startup = useStartupStore()
  const switcher = useWorkspaceSwitcherStore()
  const commands = useAppCommandsStore()
  const view = useViewStore()
  const settings = useSettingsStore()
  const inEnvironment = computed(() => !!environments.environment)
  // Befehle und Seiten der Nutzer-Erweiterungen (erweiterungen/10): aus dem Manifest, Code erst beim Ausführen.
  const users = useUserExtensionsStore()
  void users.load()
  const extensionActions = () =>
    users.actions(currentLanguage()).map(({ id, title, kind }) => ({
      id,
      title,
      run: () =>
        kind === 'command'
          ? void users.run(id.slice(0, id.indexOf('.')), id.slice(id.indexOf('.') + 1))
          : void view.navigate([{ type: 'park' }, { type: 'page', kind: id as SimplePage }])
    }))

  // Ob eine Aufzeichnung läuft, weiß nur der Hauptprozess; er prüft beim Ausführen noch einmal.
  const recording = ref(false)
  api.app.recording().then(
    (running) => void (recording.value = running === true),
    (error: unknown) => reportError('Suche: Aufzeichnung', error)
  )

  // Der Stand kommt erst beim Suchen: So beginnt eine Änderung die offene Suche nicht neu.
  const actions = actionSource({
    read: () => ({
      messages: t.value,
      state: {
        host: api.host.id,
        inEnvironment: inEnvironment.value,
        claudeReady: startup.anyProviderReady,
        recording: recording.value
      },
      fileOpen: view.activeFile !== undefined,
      stopped: stoppedCommands(corePlugins, settings.values.disabledPlugins),
      extensions: inEnvironment.value ? extensionActions() : [],
      // Die Suche ist schon zu: Der Fokus ist zurück beim Auslöser.
      ui: inEnvironment.value
        ? {
            'workspace-switcher': () => showWorkspaceSwitcher(switcher, document.activeElement)
          }
        : {}
    }),
    run: commands.run
  })

  // Kein reaktiver Zustand: Der Index der Dateien gehört zu dieser Suche (suche/04).
  const files = useFileSource(inEnvironment.value)

  // Fundstellen im Ordner (suche/06): ripgrep im Hauptprozess, Tickets nach dem Board.
  const text = textSource({
    run: useTextSearchRun(),
    links: () => import('./use-text-links').then(({ textLinks }) => textLinks())
  })

  // Die Quellen einer Umgebung kommen hinter `inEnvironment` dazu (suche/03–06).
  // suche/03: Sessions, Tickets, Chats, Worktrees und Terminals.
  const environmentSources = useEnvironmentSearchSources()
  const recentSearch = useRecentSearch(
    inEnvironment,
    () => environments.environment?.path,
    (id) => {
      const found = environmentSources.find((source) => source.id === id)?.search('', new AbortController().signal)
      return Array.isArray(found) ? found : []
    }
  )
  // Hängt nur an `inEnvironment`: Die Quellen lesen ihren Stand selbst beim Suchen (suche/02).
  const sources = computed<readonly SearchSource[]>(() => [
    actions,
    ...(inEnvironment.value ? [...environmentSources, ...(files ? [files] : []), text] : [recentSearch.folders])
  ])

  return {
    sources,
    inEnvironment,
    quick: () => actions.quick(),
    recent: () => recentSearch.groups(),
    noteOpened: (hit) => recentSearch.noteOpened(hit)
  }
}
