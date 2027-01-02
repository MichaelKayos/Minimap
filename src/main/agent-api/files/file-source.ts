/** Übersetzt die Meldungen eines Datei- oder Suchdienstes in die Folge am Tor (dateien/97). */
import type { Disposable } from '../../ports/disposable'
import type { StreamSource } from '../operation-stream'

type Start<T> = (send: (value: T) => void) => Disposable

/** Auch ein wartender Leser erfährt, dass die Umgebung geschlossen wurde. */
function onClosed(ended: AbortSignal | undefined, close: () => void): Disposable {
  if (ended?.aborted) close()
  else ended?.addEventListener('abort', close, { once: true })
  return { dispose: () => ended?.removeEventListener('abort', close) }
}

/** Der erste Stand und danach jeweils der neueste, auch wenn der Leser zurückfällt. */
export function fileSource<T>(start: Start<T>, ended?: AbortSignal): StreamSource<T, T> {
  let seq = 0
  let first = (_item: { seq: number; value: T }): void => {}
  let current = new Promise<{ seq: number; value: T }>((resolve) => (first = resolve))
  return {
    onEnd: (listener) => onClosed(ended, () => listener()),
    snapshot: () => current,
    subscribe(listener) {
      return start((value) => {
        const item = { seq: ++seq, value }
        current = Promise.resolve(item)
        if (seq === 1) first(item)
        else listener(item)
      })
    }
  }
}

/**
 * Eine Suche beginnt erst beim ersten Abruf. Auch bei einer sofortigen Antwort in vielen Stücken geht so das erste
 * als Stand hinaus, die weiteren als Änderungen. Die Dateiliste wartet mit `wait` auf den nächsten Abruf.
 * Bei Überlauf meldet das Tor `missed`; die Suche gibt dann nur noch das letzte Stück mit `truncated`, statt alle
 * Treffer neben dem Puffer des Tors im Speicher zu halten.
 */
export function searchSource<T extends { done: boolean; truncated: boolean }>(
  start: (send: (value: T) => void, wait: () => Promise<void>) => Disposable,
  ended?: AbortSignal
): StreamSource<T, T> {
  let run: Disposable | undefined
  let missed = false
  let next: (() => void) | undefined
  let latest: { seq: number; value: T } | undefined
  let report: ((change: { seq: number; value: T }) => void) | undefined
  let end: ((how: 'finished') => void) | undefined

  function allowNext() {
    next?.()
    next = undefined
  }

  return {
    allowNext,
    snapshot() {
      if (latest) {
        missed = true
        return { seq: latest.seq, value: { ...latest.value, truncated: true } }
      }
      return new Promise<{ seq: number; value: T }>((resolve) => {
        run = start(
          (value) => {
            const seq = (latest?.seq ?? 0) + 1
            latest = { seq, value: missed ? { ...value, truncated: true } : value }
            if (seq === 1) resolve(latest)
            else report?.(latest)
            if (value.done) end?.('finished')
          },
          () => new Promise<void>((ready) => (next = ready))
        )
      })
    },
    subscribe(listener) {
      report = listener
      return {
        dispose() {
          run?.dispose()
          allowNext()
        }
      }
    },
    onEnd(listener) {
      end = listener
      return onClosed(ended, () => listener())
    }
  }
}
