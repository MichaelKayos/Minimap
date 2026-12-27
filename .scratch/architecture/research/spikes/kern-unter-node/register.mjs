// Lenkt jeden Import von `electron` auf den aufzeichnenden Ersatz um (Node ab 22.15: `registerHooks`).
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const stub = pathToFileURL(resolve(import.meta.dirname, 'electron-stub.mjs')).href

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'electron' || specifier.startsWith('electron/'))
      return { url: stub, shortCircuit: true, format: 'module' }
    return next(specifier, context)
  }
})
