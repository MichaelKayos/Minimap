// Dieselben Dienste und dieselbe Projektbindung wie im Hauptprozess. Kein eigener SQL-Schreibweg.
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

function profile() {
  if (process.env.MINIMAP_IDEA_PROFILE) return resolve(process.env.MINIMAP_IDEA_PROFILE)
  if (process.platform === 'win32') return join(process.env.APPDATA, 'Minimap')
  if (process.platform === 'darwin') return join(homedir(), 'Library/Application Support/Minimap')
  return join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'Minimap')
}

export async function withContexts(run) {
  const database = join(profile(), 'work-contexts.sqlite')
  if (!existsSync(database) && !process.env.MINIMAP_IDEA_PROFILE)
    throw Error('Minimap-Profil fehlt. MINIMAP_IDEA_PROFILE auf den Nutzerdatenordner setzen.')
  // Node 24 liest TypeScript direkt, braucht aber die Endung bei relativen Importen.
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name.startsWith('.') && context.parentURL?.endsWith('.ts')) {
        if (name.endsWith('?modulePath')) {
          const path = fileURLToPath(new URL(name.split('?')[0] + '.ts', context.parentURL))
          return next('data:text/javascript,export default ' + encodeURIComponent(JSON.stringify(path)), context)
        }
        for (const suffix of ['.ts', '/index.ts']) {
          if (existsSync(new URL(name + suffix, context.parentURL))) return next(name + suffix, context)
        }
      }
      return next(name, context)
    }
  })
  let store
  try {
    const load = (name) => import('../../../src/main/' + name + '.ts')
    const { workContextDatabase } = await load('adapters/sqlite/work-context-worker')
    const { workContextClient } = await load('ports/work-context-store')
    const { nodeGitFiles } = await load('adapters/node-files/git-files')
    const { createWorkContexts } = await load('work-contexts/work-contexts')
    const execute = workContextDatabase(database, undefined, 'client')
    store = workContextClient(async (request) => execute(structuredClone(request)))
    return await run(createWorkContexts(store, nodeGitFiles))
  } finally {
    await store?.close()
    hooks.deregister()
  }
}

export async function value(result) {
  const reply = await result
  if ('reason' in reply) throw Error('Arbeitsstand: ' + reply.reason)
  return reply.value
}
