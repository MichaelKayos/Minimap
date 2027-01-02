/** Vitest überwacht die eigene Electron-Instanz von außen. Für den Test bleiben die
 * beiden Prozess-Handles bis zum Ende offen. Der Helfer gehört ausschließlich diesem Test. */
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import * as v from 'valibot'
import { expect, vi } from 'vitest'
import { platformStart, systemLibrary } from '../../src/main/adapters/process-start'
import { previousJobs } from '../../src/main/adapters/node-pty/win32/previous'

const id = v.pipe(v.number(), v.integer(), v.minValue(2), v.maxValue(0x7fffffff))
const proof = v.object({
  pid: id,
  stamp: v.pipe(v.string(), v.regex(/^win32:\d+:[a-f0-9-]{36}$/)),
  helperPid: id,
  helperStamp: v.pipe(v.string(), v.regex(/^win32:\d+$/))
})

/** Nur an einem vor dem Absturz geprüften Handle aufräumen. Das Testprogramm
 * beendet sich zusätzlich selbst, falls der Testprozess unerwartet weg ist. */
function watch(pid: number, stamp: string) {
  const kernel = systemLibrary('kernel32.dll')
  const open = kernel.func('void *OpenProcess(uint32_t, int, uint32_t)')
  const wait = kernel.func('uint32_t WaitForSingleObject(void *, uint32_t)')
  const close = kernel.func('int CloseHandle(void *)')
  const terminate = kernel.func('int TerminateProcess(void *, uint32_t)')
  const handle: unknown = open(0x100001, 0, pid) // SYNCHRONIZE | PROCESS_TERMINATE
  if (!handle) throw Error('Kein Prozess-Handle für den Absturztest')
  if (platformStart(pid, 'win32', stamp) !== stamp) {
    close(handle)
    throw Error('Der Prozess wechselte schon vor dem Absturz')
  }
  function ended() {
    const status: number = wait(handle, 0)
    if (status !== 0 && status !== 258) throw Error('Prozesszustand nicht lesbar')
    return status === 0
  }
  return {
    ended,
    async dispose() {
      try {
        if (!ended()) terminate(handle, 1)
        await vi.waitFor(() => expect(ended()).toBe(true), { timeout: 5000 })
      } finally {
        close(handle)
      }
    }
  }
}

async function verify(directory: string, report: v.InferOutput<typeof proof>) {
  const { pid, stamp } = report
  const jobs = previousJobs()
  expect(jobs.terminalPending(pid, stamp)).toBe(false)
  expect(await jobs.stopTerminal(pid, stamp, true)).toBe(false)
  expect(await jobs.stopTerminal(pid, stamp, false)).toBe(true)
  await vi.waitFor(async () => expect(await readFile(join(directory, 'soft'), 'utf8')).toBe('ok'), { timeout: 5000 })
  expect(platformStart(pid, 'win32', stamp)).toBe(stamp)
  expect(jobs.terminalPending(pid, stamp)).toBe(true)
  expect(await jobs.stopTerminal(pid, stamp, true)).toBe(true)
}

async function readProof(core: ChildProcess, directory: string) {
  const path = join(directory, 'crash.json')
  const limit = Date.now() + 40000
  while (!existsSync(path)) {
    if (core.exitCode !== null || core.signalCode !== null) throw Error('Electron endete vor dem Startbeleg')
    if (Date.now() > limit) throw Error('Startbeleg nicht innerhalb von 40 Sekunden erhalten')
    await sleep(100)
  }
  return v.parse(proof, JSON.parse(await readFile(path, 'utf8')))
}

export async function checkWindowsJob(electron: string, build: string, mode: 'crash' | 'helper') {
  const directory = await mkdtemp(join(build, mode + '-'))
  const entry = join(build, 'main', 'index.js')
  const args = ['--user-data-dir=' + join(directory, 'profile'), entry, process.execPath, mode, directory]
  const core = spawn(electron, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'] })
  const processes: ReturnType<typeof watch>[] = []
  try {
    await once(core, 'spawn')
    const report = await readProof(core, directory)
    const helper = watch(report.helperPid, report.helperStamp)
    processes.push(helper)
    const agent = watch(report.pid, report.stamp)
    processes.push(agent)
    if (mode === 'crash') {
      const exit = once(core, 'exit', { signal: AbortSignal.timeout(5000) })
      expect(core.kill('SIGKILL')).toBe(true)
      await exit
      // Beim Helferende schließt Windows den Job asynchron.
      await sleep(3000)
      console.log('Nach SIGKILL des Kerns', { helferBeendet: helper.ended(), agentBeendet: agent.ended() })
      if (agent.ended()) {
        console.log('Absturz: Agent bereits mit dem Kern beendet, keine Eskalation nötig')
        return
      }
    }
    expect(helper.ended()).toBe(false)
    expect(agent.ended()).toBe(false)
    await verify(directory, report)
    await vi.waitFor(() => expect(agent.ended()).toBe(true), { timeout: 5000 })
    if (mode === 'helper') {
      expect(core.exitCode).toBeNull()
      expect(core.signalCode).toBeNull()
      expect(helper.ended()).toBe(false)
      console.log('Laufender Kern: Vitest hat über den Helfer Strg+C quittieren lassen und den Agenten danach beendet')
    } else {
      console.log('Absturz: Überlebender Helfer hat Strg+C zugestellt und den Agenten nach Eskalation beendet')
    }
  } finally {
    await cleanUp(core, processes)
  }
}

async function cleanUp(core: ChildProcess, processes: ReturnType<typeof watch>[]) {
  try {
    if (core.pid && core.exitCode === null && core.signalCode === null) {
      const exit = once(core, 'exit', { signal: AbortSignal.timeout(5000) })
      core.kill('SIGKILL')
      await exit
    }
  } finally {
    await Promise.all(processes.map((item) => item.dispose()))
  }
}
