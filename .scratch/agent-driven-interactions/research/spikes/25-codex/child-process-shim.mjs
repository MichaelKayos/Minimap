// Ersetzt im Bündel der Echtprüfung `node:child_process`: Mit SPIKE25_MODEL_URL zeigt der Modell-Endpunkt in den
// Argumenten des App-Servers auf das lokale Skriptmodell (wie tests/unit/main/adapters/codex/local-runtime.test.ts);
// Prozess, RPC, Sandbox und MCP bleiben echt. Ohne die Variable unverändert.
import * as real from 'child_process'

export * from 'child_process'

export function spawn(file, args, options) {
  const url = process.env.SPIKE25_MODEL_URL
  const next =
    url && Array.isArray(args)
      ? args.map((part) => (typeof part === 'string' ? part.replace('https://api.openai.com/v1', url) : part))
      : args
  return real.spawn(file, next, options)
}

export default { ...real, spawn }
