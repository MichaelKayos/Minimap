/**
 * Die angemeldeten Eingreifer der App (architecture/136), eine Liste für alle Umgebungen. Kern-Erweiterungen melden
 * sich aus ihrem Haupt-Teil an (`scope.workflows.intercept`, `src/main/ipc/plugins/define.ts`), in der Folge von
 * `corePlugins` (`rank`); Nutzer-Erweiterungen kommen aus dem Erweiterungs-Host (`user`), in der Folge, die der Host
 * nennt. Die Kette fragt zuerst die des Kerns, dann die der Nutzer.
 */
import type { InterceptLevel, RunStep, TaskStep } from '../../../shared/extension-api/intercept'
import type { Disposable } from '../../ports/disposable'

/** Was ein Aufruf brachte: die Antwort (noch ungeprüft) oder warum keine kam. */
export type InterceptReply = { readonly answer: unknown } | { readonly failure: 'crash' | 'timeout' | 'permission' }

/** Ein Eingreifer auf einer Ebene: Kennung, erklärte Gründe einer Ablehnung, der Aufruf. */
export interface Interceptor {
  readonly id: string
  readonly level: InterceptLevel
  readonly reasons: readonly string[]
  /** Nur die Aufsicht kann eine angeforderte Prüfung für diesen Lauf freigeben. */
  authorize?(environment: string, run: string): boolean
  appliesTo?(environment: string): boolean
  handle(step: RunStep | TaskStep): Promise<InterceptReply>
}

/** Ein Eingreifer im Hauptprozess (Kern-Erweiterung): Ein Wurf des Handlers ist ein Absturz. */
export function localInterceptor(
  entry: Omit<Interceptor, 'handle'>,
  handler: (step: RunStep | TaskStep) => unknown
): Interceptor {
  return {
    ...entry,
    handle: (step) =>
      Promise.resolve()
        .then(() => handler(step))
        .then(
          (answer): InterceptReply => ({ answer }),
          (): InterceptReply => ({ failure: 'crash' })
        )
  }
}

export interface Interceptors {
  ready?: (() => Promise<void>) | undefined
  /** Meldet einen Eingreifer einer Kern-Erweiterung an; `rank` ist ihr Platz in `corePlugins`. */
  add(interceptor: Interceptor, rank: number): Disposable
  /** Die Eingreifer einer Ebene in der Folge der Kette. */
  list(level: InterceptLevel, environment?: string): readonly Interceptor[]
}

export function createInterceptors(
  user: () => readonly Interceptor[] = () => [],
  ready?: () => Promise<void>
): Interceptors {
  const core: { interceptor: Interceptor; rank: number; order: number }[] = []
  let added = 0
  return {
    ready,
    add(interceptor, rank) {
      const entry = { interceptor, rank, order: added++ }
      core.push(entry)
      core.sort((left, right) => left.rank - right.rank || left.order - right.order)
      return {
        dispose() {
          const index = core.indexOf(entry)
          if (index >= 0) core.splice(index, 1)
        }
      }
    },
    list(level, environment) {
      const own = core.filter(({ interceptor }) => interceptor.level === level).map(({ interceptor }) => interceptor)
      const users = user().filter(
        (entry) =>
          entry.level === level && (!entry.appliesTo || (environment !== undefined && entry.appliesTo(environment)))
      )
      return own.length || users.length ? [...own, ...users] : []
    }
  }
}
