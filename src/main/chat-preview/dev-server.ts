import type { AbsolutePath } from '../../shared/brands'
import { childEntry, ROOT_ENTRY } from '../../shared/brands'
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import { parsedJson } from '../../shared/workflow/repo-config'
import { asObject } from '../../shared/util/as-object'
import { validScript, type DevScript, type PreviewState } from '../../shared/sessions/native-preview'
import type { PtyPort } from '../ports/pty'
import { startProgram, type ProgramRun } from '../terminal'
import type { HostPlatform } from '../ports/host-platform'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Disposable } from '../ports/disposable'
import { join } from 'node:path'

export interface DevHost {
  files: Pick<EnvironmentFiles, 'resolve' | 'readText'>
  platform: Pick<HostPlatform, 'id' | 'shellTerminal'>
  pty: Pick<PtyPort, 'spawn'>
}

function commandFor(scripts: Record<string, unknown>, id: string) {
  return ['pre' + id, id, 'post' + id]
    .flatMap((name) => {
      const value = scripts[name]
      return typeof value === 'string' ? [name + ' · ' + value] : []
    })
    .join('\n')
}

export async function devScripts({ files }: DevHost, cwd: AbsolutePath) {
  const path = childEntry(ROOT_ENTRY, 'package.json')
  if (!path) return []
  const resolved = await files.resolve(cwd, path)
  if (resolved.kind !== 'entry' || resolved.path !== resolved.target || resolved.path !== join(cwd, path)) return []
  const file = await files.readText(cwd, path, { maxBytes: 262144 })
  if ('reason' in file) return []
  const scripts = asObject(asObject(parsedJson(file.text))['scripts'])
  const result: DevScript[] = []
  for (const [id, value] of Object.entries(scripts)) {
    if (typeof value !== 'string' || !value.trim()) continue
    const script = { id, command: commandFor(scripts, id), version: file.version }
    if (validScript(script) && stripVTControlCharacters(script.command) === script.command) result.push(script)
  }
  return result.slice(0, 20)
}

function startCommand(platform: DevHost['platform'], id: string, cwd: string) {
  const { file, env } = platform.shellTerminal()
  const variables: Record<string, string> = {}
  for (const [key, value] of Object.entries(env)) {
    if (
      value !== undefined &&
      /^(?:PATH|PATHEXT|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|SystemRoot|WINDIR|COMSPEC|LANG|LC_ALL|LC_CTYPE|TEMP|TMP|TMPDIR|TERM|COLORTERM|PROGRAMFILES|PROGRAMDATA)$/i.test(
        key
      )
    )
      variables[key] = value
  }
  variables['BROWSER'] = 'none'
  variables['HOST'] = '127.0.0.1'
  const args =
    platform.id === 'win32'
      ? ['-NoProfile', '-NonInteractive', '-Command', 'npm.cmd run ' + id]
      : ['-c', 'npm run ' + id]
  return { file, args, cwd, env: variables, cols: 120, rows: 30, tree: 'session' as const }
}

// Ein eigener Prozessbaum je Vorschau. Eine manuell eingegebene URL gibt
// keinerlei Rechte über den Prozess, der den Port bereits bedient.
export function devServer(host: DevHost, ended?: () => void) {
  let handle: ProgramRun | undefined
  let output = ''
  let state: PreviewState['server'] = 'stopped'
  let stopping = false
  function stop() {
    if (!handle || stopping) return
    stopping = true
    handle.stop('force')
  }
  function listen(child: ProgramRun, lease: Disposable) {
    const data = child.onData((chunk) => {
      if (handle === child) output = (output + stripVTControlCharacters(chunk.slice(-16000))).slice(-16000)
    })
    const listener = child.onExit((exit) => {
      data.dispose()
      listener.dispose()
      lease.dispose()
      if (handle !== child) return
      handle = undefined
      state = exit.kind === 'exited' && (exit.killed || exit.code === 0) ? 'stopped' : 'failed'
      ended?.()
    })
  }
  async function start(cwd: AbsolutePath, script: DevScript, lease: Disposable) {
    if (handle || !validScript(script)) {
      lease.dispose()
      return false
    }
    let child: ProgramRun
    try {
      child = startProgram(host.pty, startCommand(host.platform, script.id, cwd))
    } catch {
      lease.dispose()
      state = 'failed'
      return false
    }
    handle = child
    state = 'starting'
    stopping = false
    output = ''
    listen(child, lease)
    const started = await child.started
    if (handle !== child || stopping) return false
    state = started ? 'running' : 'failed'
    // Nur onExit bestätigt das Ende des Prozesses und gibt den Ordner frei.
    if (!started) stop()
    return started
  }
  return {
    start,
    stop,
    get running() {
      return !!handle
    },
    get state() {
      return state
    },
    get output() {
      return output
    }
  }
}
