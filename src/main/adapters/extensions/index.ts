import type { NativeExtensions } from '../../ports/native-extensions'
import { resolveServer, type Environment, type Files } from './resolve'
import { localProcess, loopbackHttp } from './wire'
import { exchange } from './protocol'

export function nativeExtensions(host: Environment, files: Files): NativeExtensions {
  return {
    async inspect(provider, cwd, target) {
      const server = await resolveServer(host, files, provider, cwd, target)
      if ('reason' in server) return server
      const { fingerprint, transport, command } = server
      return { fingerprint, transport, command }
    },
    async execute({ provider, cwd, target, fingerprint, signal, allowed, call }) {
      const server = await resolveServer(host, files, provider, cwd, target)
      if ('reason' in server) return server
      if (server.fingerprint !== fingerprint) return { reason: 'changed' }
      if (signal.aborted || !allowed()) return { reason: 'denied' }
      const timer = AbortSignal.timeout(20000)
      const guard = AbortSignal.any([signal, timer])
      try {
        const { spec } = server
        const wire =
          spec.kind === 'stdio' ? localProcess(spec.executable, spec.args, cwd, guard) : loopbackHttp(spec.url, guard)
        try {
          const data = await exchange(
            wire,
            () => !guard.aborted && allowed(),
            call,
            async () => {
              const latest = await resolveServer(host, files, provider, cwd, target)
              return 'fingerprint' in latest && latest.fingerprint === fingerprint
            }
          )
          if (!guard.aborted) return data
          if (call) return { reason: 'unconfirmed' }
          return { reason: timer.aborted ? 'timeout' : 'canceled' }
        } finally {
          wire.close()
        }
      } catch {
        return { reason: call ? 'unconfirmed' : 'failed' }
      }
    }
  }
}
