/** Beobachtet die Freigabe eines Turns, auch wenn der Anbieter lange keine Ereignisse liefert. */
export type RoutineTick = (listener: () => void) => () => void
export function watchRoutine(
  onTick: RoutineTick,
  parent: AbortSignal,
  allowed: () => boolean,
  check: () => Promise<boolean>
) {
  const revoke = new AbortController()
  const signal = AbortSignal.any([parent, revoke.signal])
  let closed = false
  let pending: Promise<boolean> | undefined

  function current() {
    if (closed || signal.aborted) return false
    try {
      if (allowed()) return true
    } catch {
      // Eine nicht lesbare Freigabe erlaubt keine weitere Arbeit.
    }
    revoke.abort()
    return false
  }

  async function verify() {
    if (!current()) return false
    try {
      if (await check()) return current()
    } catch {
      // Auch bei einem Lesefehler darf keine Antwort übernommen werden.
    }
    revoke.abort()
    return false
  }

  // Nach jeder Vorbereitung frisch lesen. Ein früherer Takt kann noch auf das Profil warten.
  function mayStart() {
    if (!current()) return Promise.resolve(false)
    const next = pending ? pending.then(verify) : verify()
    pending = next
    return new Promise<boolean>((resolve) => {
      const stop = () => resolve(false)
      signal.addEventListener('abort', stop, { once: true })
      if (signal.aborted) stop()
      void next.then((ok) => {
        signal.removeEventListener('abort', stop)
        if (pending === next) pending = undefined
        resolve(ok && current())
      })
    })
  }

  const unsubscribe = onTick(() => {
    if (current() && !pending) void mayStart()
  })
  function close() {
    if (closed) return
    closed = true
    unsubscribe()
    signal.removeEventListener('abort', close)
  }
  signal.addEventListener('abort', close, { once: true })
  if (signal.aborted) close()
  return { signal, mayStart, close }
}
