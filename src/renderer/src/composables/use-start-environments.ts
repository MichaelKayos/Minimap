import { nextTick, ref } from 'vue'
import { followValue } from '../../../shared/contract/follow-value'
import type { RecentEnvironment } from '../../../shared/environment'
import { readableError, type ReadableError } from '../errors/readable-error'

/** Woher die Liste kommt und wem die Startseite Bescheid gibt; sie reicht API und Stores herein. */
interface StartEnvironmentSources {
  subscribe: (listener: (list: RecentEnvironment[]) => void) => () => void
  request: () => Promise<RecentEnvironment[]>
  /** Die Liste ist da und gezeichnet: Die Startseite ist bedienbar (`stores/start-report.ts`). */
  usable: () => void
  loadOverviews: () => Promise<void>
  /** Die Liste hat sich von außen geändert, etwa nach dem Entfernen eines Ordners. */
  changed: () => void
}

/**
 * Die Liste der zuletzt geöffneten Umgebungen auf der Startseite (aus StartPage.vue gezogen,
 * infrastructure/27): holt sie und folgt ihren Änderungen. Ließ sie sich nicht laden, steht statt der
 * Karten `failure`; „Erneut versuchen“ (`retry`) fängt von vorn an.
 */
export function useStartEnvironments(sources: StartEnvironmentSources) {
  const environments = ref<RecentEnvironment[]>()
  /** Die Liste ließ sich nicht laden: Statt der Karten steht der Fehler da. */
  const failure = ref<ReadableError>()
  let stop: (() => void) | undefined

  /** Holt die Liste und folgt ihren Änderungen; ein zweiter Aufruf ersetzt den ersten. */
  function follow(): void {
    stop?.()
    stop = followValue(
      sources.subscribe,
      sources.request,
      (list, fromEvent) => {
        environments.value = list
        failure.value = undefined
        void nextTick(() => sources.usable())
        if (!fromEvent) return
        // Eine neue Umgebung hat noch keine Zahl.
        void sources.loadOverviews()
        sources.changed()
      },
      { onError: (error) => (failure.value = readableError(error)) }
    )
  }

  function retry(): void {
    failure.value = undefined
    environments.value = undefined
    follow()
    void sources.loadOverviews()
  }

  return { environments, failure, follow, retry, dispose: () => stop?.() }
}
