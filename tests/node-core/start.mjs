// Startet einen Einstieg des Hauptprozesses mit `node` statt mit Electron, wartet auf „bereit“, bittet ihn mit SIGINT um
// den Abbau und nennt, was dabei nicht stimmt. Den Kern der App fährt run.mjs, die Proben node-core.platform.test.ts.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as delay } from 'node:timers/promises'

const register = new URL('./register.mjs', import.meta.url).href

/** Meldet die Zeile „bereit“? Der Autopilot schreibt je Zeile ein Ereignis als JSON. */
function isReady(line) {
  try {
    return JSON.parse(line).event === 'ready'
  } catch {
    return false
  }
}

/** Wartet auf „bereit“, lässt den Kern `holdMs` beobachten und bittet ihn dann um sein Ende. */
async function untilStopped(child, exited, holdMs, onLine) {
  const started = performance.now()
  for await (const line of createInterface({ input: child.stdout })) {
    onLine(line)
    if (!isReady(line)) continue
    const readyMs = Math.round(performance.now() - started)
    // Der Rest der Ausgabe muss abfließen, sonst schließt der Kern sie nie.
    child.stdout.resume()
    const running = await Promise.race([exited.then(() => false), delay(holdMs, true)])
    return { readyMs, stopped: running && child.kill('SIGINT') }
  }
  return { readyMs: undefined, stopped: false }
}

/** Die berührten Glieder von `electron`, in der Reihenfolge der ersten Berührung. */
function touchedMembers(report) {
  if (!existsSync(report)) return []
  return readFileSync(report, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

/** Was am Lauf nicht stimmt; leer heißt grün. */
function problemsOf({ readyMs, stopped, code, signal, touched }) {
  const unknown = touched.filter(({ known }) => !known).map(({ path }) => path)
  return [
    ...(readyMs === undefined ? ['Der Kern wurde nicht bereit.'] : []),
    ...(readyMs !== undefined && !stopped ? ['Der Kern endete von selbst.'] : []),
    ...(code === 0 ? [] : [`Der Kern endete mit ${signal ?? `Exit ${code}`} statt mit Exit 0.`]),
    // Ohne eine einzige Berührung hat der Ersatz nicht gegriffen: Dann bewiese der Lauf nichts.
    ...(touched.length === 0 ? ['Der Ersatz für electron wurde nicht berührt.'] : []),
    ...unknown.map(
      (path) =>
        `Der Kern ohne Fenster berührt electron: ${path}, nicht in der Liste (tests/node-core/electron-stub.mjs).`
    )
  ]
}

export async function runNodeCore({ entry, args = [], cwd, env, folder, holdMs, timeoutMs, onLine = () => {} }) {
  const report = join(folder, 'electron.jsonl')
  const child = spawn(process.execPath, ['--import', register, entry, ...args], {
    cwd,
    env: { ...env, NODE_CORE_PROFILE: join(folder, 'profil'), NODE_CORE_REPORT: report },
    stdio: ['ignore', 'pipe', 'inherit']
  })
  const exited = once(child, 'exit')
  const closed = once(child, 'close')
  const timeout = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
  try {
    const { readyMs, stopped } = await untilStopped(child, exited, holdMs, onLine)
    const [code, signal] = await closed
    const touched = touchedMembers(report)
    return { readyMs, touched, problems: problemsOf({ readyMs, stopped, code, signal, touched }) }
  } finally {
    clearTimeout(timeout)
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    await closed
  }
}
