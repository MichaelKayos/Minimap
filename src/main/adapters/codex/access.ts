import * as v from 'valibot'

const text = v.pipe(v.string(), v.nonEmpty())
const grantSchema = v.object({ access: text, refresh: text, identity: text, expires: v.number() })
export const registration = v.object({
  host: v.pipe(text, v.regex(/^urn:uuid:[a-f0-9-]{36}$/i)),
  client: v.optional(text),
  account: v.optional(text),
  grant: v.optional(grantSchema)
})
export type Registration = v.InferOutput<typeof registration>
type Grant = v.InferOutput<typeof grantSchema>
export type Denied = {
  reason:
    | 'signed-out'
    | 'not-entitled'
    | 'expired'
    | 'revoked'
    | 'wrong-account'
    | 'canceled'
    | 'failed'
    | 'offline'
    | 'rate-limited'
    | 'busy'
    | 'timeout'
    | 'invalid-result'
}
export type Authorized = Registration & { account: string; client: string; grant: Grant }
type Access = { token: string; account: string } | Denied
interface Credentials {
  read(): Promise<Registration>
  write(value: Registration): Promise<void>
}
export interface PlanLogin {
  login(saved: Registration, signal: AbortSignal): Promise<Authorized | Denied>
  renew(saved: Authorized): Promise<Grant | Denied>
  revoke(client: string, refresh: string): Promise<boolean>
}
function authorized(saved: Registration): saved is Authorized {
  return !!(saved.account && saved.client && saved.grant)
}
function token({ account, grant }: Authorized) {
  return { account, token: grant.access }
}
function withoutGrant({ grant: _, ...saved }: Registration) {
  return saved
}

export function createAccess(store: Credentials, plan: PlanLogin) {
  let pending: AbortController | undefined
  let tail = Promise.resolve()
  function serial(task: () => Promise<Access>): Promise<Access> {
    const result = tail.then(task).catch((): Denied => ({ reason: 'failed' }))
    tail = result.then(() => undefined)
    return result
  }
  async function save(next: Authorized, signal?: AbortSignal): Promise<Access> {
    try {
      if (!signal?.aborted) {
        await store.write(next)
        if (!signal?.aborted) return token(next)
        await store.write(withoutGrant(next))
      }
      await plan.revoke(next.client, next.grant.refresh)
      return { reason: 'canceled' }
    } catch {
      await plan.revoke(next.client, next.grant.refresh)
      return { reason: 'failed' }
    }
  }
  async function signIn(signal: AbortSignal): Promise<Access> {
    const saved = await store.read()
    if (signal.aborted) return { reason: 'canceled' }
    const result = await plan.login(saved, signal)
    if ('reason' in result) return result
    if (authorized(saved) && saved.grant.refresh !== result.grant.refresh)
      await plan.revoke(saved.client, saved.grant.refresh)
    return save(result, signal)
  }
  function cancel() {
    pending?.abort()
  }
  return {
    signingIn: () => !!pending,
    cancel,
    signIn(): Promise<Access> {
      if (pending) return Promise.resolve({ reason: 'busy' })
      const controller = new AbortController()
      pending = controller
      return serial(() => signIn(controller.signal)).finally(() => {
        pending = undefined
      })
    },
    current: () =>
      serial(async () => {
        const saved = await store.read()
        if (!authorized(saved)) return { reason: 'signed-out' }
        if (saved.grant.expires > Date.now() + 60000) return token(saved)
        const grant = await plan.renew(saved)
        if ('reason' in grant) {
          if (['revoked', 'not-entitled', 'wrong-account', 'expired'].includes(grant.reason))
            await store.write(withoutGrant(saved))
          return grant
        }
        return save({ ...saved, grant })
      }),
    signOut() {
      cancel()
      return serial(async () => {
        const saved = await store.read()
        if (!authorized(saved)) return { reason: 'signed-out' }
        const confirmed = await plan.revoke(saved.client, saved.grant.refresh).catch(() => false)
        await store.write(withoutGrant(saved))
        return { reason: confirmed ? 'signed-out' : 'offline' }
      })
    }
  }
}
export type CodexAccess = ReturnType<typeof createAccess>
