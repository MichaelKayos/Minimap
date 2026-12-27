import { onScopeDispose, watch } from 'vue'
import { useViewPanesStore } from '../stores/view-panes'
import { fitScheduler, type TerminalSizing } from '../terminal/terminal-sizing'

/** Höchstens `ms` lang: bis die Schrift geladen ist und ein Bild lang die Größe gleich bleibt. */
export async function waitForStableLayout(host: () => HTMLElement | undefined, ms: number): Promise<void> {
  const calm = (async () => {
    await document.fonts.ready
    let last = ''
    for (;;) {
      await new Promise<void>((done) => requestAnimationFrame(() => done()))
      const element = host()
      const now = `${element?.clientWidth}x${element?.clientHeight}`
      if (now === last) return
      last = now
    }
  })()
  await Promise.race([calm, new Promise((done) => setTimeout(done, ms))])
}

/** Passt das Terminal beim Ziehen gedrosselt an, nach dem Loslassen sofort. */
export function useSessionTerminalFit(
  fit: () => void,
  fullscreen: () => boolean,
  current: () => boolean,
  sizing: TerminalSizing
): () => void {
  const viewPanes = useViewPanesStore()
  function fitCurrent(): void {
    if (current()) fit()
  }
  const scheduled = fitScheduler(fitCurrent, sizing)
  let whileMoving: ReturnType<typeof setTimeout> | undefined
  let resized = false

  function clear(): void {
    clearTimeout(whileMoving)
    whileMoving = undefined
  }

  watch(
    () => viewPanes.dividerMoving,
    (moving) => {
      if (moving || !resized) return
      resized = false
      clear()
      fitCurrent()
    }
  )

  onScopeDispose(() => {
    clear()
    scheduled.dispose()
  })

  return () => {
    if (!viewPanes.dividerMoving) return scheduled.request(fullscreen())
    resized = true
    whileMoving ??= setTimeout(() => {
      whileMoving = undefined
      fitCurrent()
    }, 100)
  }
}
