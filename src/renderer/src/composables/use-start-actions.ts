import { ref } from 'vue'
import type { RecentEnvironment } from '../../../shared/environment'
import type { SandboxReply } from '../../../shared/sandbox/model'
import { readableError } from '../errors/readable-error'
import { sandboxFailure, UNDO_MS, type ActionFailure } from '../start/start-page'
import { createBusy } from './use-busy'

/** Was die Startseite öffnet und entfernt; die Komponente reicht API, Store, Timer und Fokus herein. */
export interface StartActionServices {
  /** Der Ordnerdialog; meldet sich erst, wenn der gewählte Ordner offen ist oder der Dialog zu. */
  choose: () => Promise<unknown>
  /** Legt ein Sandbox-Projekt an und öffnet es. */
  createSandbox: () => Promise<SandboxReply>
  open: (path: string) => Promise<unknown>
  forget: (path: string) => Promise<unknown>
  restore: (path: string) => Promise<unknown>
  /** Startet einen Timer und gibt zurück, wie er abgebrochen wird. */
  setTimer: (run: () => void, ms: number) => () => void
  /** Ob der Fokus in der Liste steht, etwa nach Entf oder ✕; ein Klick mit der Maus lässt ihn, wo er ist. */
  listHasFocus: () => boolean
}

/**
 * Öffnen, Entfernen und Rückgängig auf der Startseite (infrastructure/24). Öffnen sperrt, bis der
 * Ordner offen ist; ein zweites Öffnen in der Zeit tut nichts. Entfernt wird nur aus der Liste,
 * Ordner und Sessions bleiben; „Rückgängig“ geht `UNDO_MS` lang (U19). Scheitert etwas, steht ein
 * Hinweis über der Liste (`actionFailure`), die Karten bleiben.
 */
export function useStartActions(services: StartActionServices) {
  const actionFailure = ref<ActionFailure>()
  /** Der Ordner, der sich aus der Liste öffnet. */
  const opening = ref<string>()
  /** Der Ordnerdialog ist offen oder der gewählte Ordner öffnet sich. */
  const choosing = ref(false)
  /** Ein Sandbox-Projekt entsteht und öffnet sich. */
  const creatingSandbox = ref(false)
  /** Ein Ordner öffnet sich, aus der Liste, über den Dialog oder als Sandbox: ein Riegel für alle. */
  const { busy, run } = createBusy()
  /** Der eben entfernte Eintrag, solange „Rückgängig“ geht (U19). */
  const forgotten = ref<RecentEnvironment>()
  let cancelUndo: (() => void) | undefined
  /** Nach dem Entfernen bekommt der Eintrag an dieser Stelle den Fokus, sobald die neue Liste da ist. */
  let focusAfterForget: number | undefined

  async function attempt(
    action: 'openFailed' | 'forgetFailed' | 'restoreFailed',
    task: () => Promise<unknown>
  ): Promise<void> {
    actionFailure.value = undefined
    try {
      await task()
    } catch (error) {
      actionFailure.value = { action, error: readableError(error) }
    }
  }

  async function chooseEnvironment(): Promise<void> {
    await run(async () => {
      choosing.value = true
      await attempt('openFailed', services.choose)
      choosing.value = false
    })
  }

  async function createSandbox(): Promise<void> {
    await run(async () => {
      creatingSandbox.value = true
      actionFailure.value = undefined
      actionFailure.value = await sandboxFailure(services.createSandbox)
      creatingSandbox.value = false
    })
  }

  async function openRecent(path: string): Promise<void> {
    await run(async () => {
      opening.value = path
      await attempt('openFailed', () => services.open(path))
      opening.value = undefined
    })
  }

  async function forget(environment: RecentEnvironment, index: number): Promise<void> {
    const hadFocus = services.listHasFocus()
    await attempt('forgetFailed', async () => {
      await services.forget(environment.path)
      forgotten.value = environment
      cancelUndo?.()
      cancelUndo = services.setTimer(() => (forgotten.value = undefined), UNDO_MS)
      if (hadFocus) focusAfterForget = index
    })
  }

  async function undoForget(): Promise<void> {
    const environment = forgotten.value
    if (!environment) return
    forgotten.value = undefined
    cancelUndo?.()
    await attempt('restoreFailed', () => services.restore(environment.path))
  }

  /** Die Stelle, die nach dem Entfernen den Fokus bekommt; nur einmal. */
  function takeFocusAfterForget(): number | undefined {
    const index = focusAfterForget
    focusAfterForget = undefined
    return index
  }

  function dispose(): void {
    cancelUndo?.()
  }

  return {
    actionFailure,
    opening,
    choosing,
    creatingSandbox,
    busy,
    forgotten,
    chooseEnvironment,
    createSandbox,
    openRecent,
    forget,
    undoForget,
    takeFocusAfterForget,
    dispose
  }
}
