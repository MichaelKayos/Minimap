import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parentPort, workerData } from 'node:worker_threads'
import type { ShellResult } from './index'

export interface WindowsCommand {
  kind: 'minimap.windows-command'
  file: string
  args: readonly string[]
  cwd?: string
}

export type WindowsCommandResult = { result: ShellResult } | { error: string }

const CLAUDE_TIMEOUT_MS = 30_000

function run({ file, args, cwd }: WindowsCommand): Promise<ShellResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (data) => (stdout += data))
    child.stderr.setEncoding('utf8').on('data', (data) => (stderr += data))
    const timeout = setTimeout(() => {
      child.kill()
      child.stdout.destroy()
      child.stderr.destroy()
      reject(new Error('Zeitlimit für Claude Code überschritten.'))
    }, CLAUDE_TIMEOUT_MS)

    child.on('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.on('close', (exitCode) => {
      clearTimeout(timeout)
      if (exitCode === null) reject(new Error('Claude Code wurde vorzeitig beendet.'))
      else resolve({ stdout, stderr, exitCode })
    })
  })
}

const port = parentPort
if (port && workerData?.kind === 'minimap.windows-command') {
  void run(workerData).then(
    (result) => port.postMessage({ result } satisfies WindowsCommandResult),
    (error: unknown) => port.postMessage({ error: error instanceof Error ? error.message : String(error) } satisfies WindowsCommandResult)
  )
}

// Vitest lädt den Worker direkt als TypeScript. Electron Vite liefert den Bundle-Pfad.
export default fileURLToPath(import.meta.url)
