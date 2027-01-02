import type { NativeConversation } from './native-conversation'
import { bounded } from './native-recovery'

/** Anbieter können den Abbruch erst nach der Antwort auf interrupt bestätigen. */
async function interrupted(item: NativeConversation) {
  const state = item.snapshot
  if (state.phase !== 'active') return true
  let done: () => void
  const ended = new Promise<void>((resolve) => {
    done = resolve
  })
  const check = () => {
    if (item.snapshot.phase !== 'active') done()
  }
  const subscription = item.subscribe(check, check)
  try {
    if (state.control !== 'interrupting') {
      const result = await bounded(item.interrupt({ sessionId: state.sessionId, runId: state.runId }))
      if (!result || 'reason' in result) return false
    }
    return await bounded(ended.then(() => true))
  } finally {
    subscription.dispose()
  }
}

export async function endNative(item: NativeConversation) {
  if (!(await interrupted(item))) return false
  if (item.snapshot.phase !== 'ended' && 'reason' in (await item.close())) return false
  return !item.unconfirmed()
}
