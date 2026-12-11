import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { crashFixture } from './delivery-crash-fixture'

const worker = `
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

// Der Kindprozess löst dieselben relativen TypeScript-Importe auf wie der Test-Runner.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@src/')) {
      specifier = new URL('../../../../src/' + specifier.slice('@src/'.length), process.argv[1]).href
    }
    if ((specifier.startsWith('.') || specifier.startsWith('file:')) && context.parentURL?.startsWith('file:')) {
      const target = new URL(specifier, context.parentURL)
      const path = target.pathname
      for (const suffix of ['.ts', '/index.ts']) {
        target.pathname = path + suffix
        if (!existsSync(fileURLToPath(target))) continue
        if (target.search === '?modulePath') {
          return next('data:text/javascript,' + encodeURIComponent('export default ' + JSON.stringify(fileURLToPath(target))), context)
        }
        return next(target.href, context)
      }
    }
    return next(specifier, context)
  }
})
const { crashFixture } = await import(process.argv[1])
const fixture = await crashFixture(process.argv[2], process.argv[3])
await fixture.seed()
await fixture.observe(true)
`

async function killAt(directory: string, boundary: string) {
  const source = new URL('./delivery-crash-fixture.ts', import.meta.url)
  const child = spawn(process.execPath, ['--input-type=module', '--eval', worker, source.href, directory, boundary], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  })
  const finished = once(child, 'close')
  let error = ''
  let output = ''
  child.stderr.setEncoding('utf8').on('data', (part: string) => {
    error += part
  })
  child.stdout.setEncoding('utf8').on('data', (part: string) => {
    output += part
    if (output.includes('Persistenzgrenze erreicht\n')) child.kill('SIGKILL')
  })
  const timeout = setTimeout(() => child.kill('SIGKILL'), 8_000)
  try {
    expect(await finished, error).toEqual([null, 'SIGKILL'])
    expect(output, error).toContain('Persistenzgrenze erreicht')
  } finally {
    clearTimeout(timeout)
  }
}

it.each([
  { boundary: 'before-queued', status: undefined, starts: 0, answers: 0 },
  { boundary: 'torn-queued', status: undefined, starts: 0, answers: 0 },
  { boundary: 'after-queued', status: 'completed', starts: 1, answers: 1 },
  { boundary: 'before-running', status: 'completed', starts: 1, answers: 1 },
  { boundary: 'torn-running', status: 'completed', starts: 1, answers: 1 },
  { boundary: 'after-running', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:before-approval', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:after-approval', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:torn-approval', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:before-answer', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'permission:after-answer', status: 'uncertain', starts: 0, answers: 1 },
  { boundary: 'permission:before-awaiting_approval', status: 'uncertain', starts: 0, answers: 1 },
  { boundary: 'permission:after-awaiting_approval', status: 'awaiting_approval', starts: 0, answers: 1 },
  { boundary: 'delegate:before-answer', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'delegate:after-answer', status: 'completed', starts: 1, answers: 1, delegated: true },
  { boundary: 'delegate:after-completed', status: 'completed', starts: 1, answers: 1, delegated: true },
  { boundary: 'before-answer', status: 'uncertain', starts: 0, answers: 0 },
  { boundary: 'after-answer', status: 'completed', starts: 0, answers: 1 },
  { boundary: 'before-completed', status: 'completed', starts: 0, answers: 1 },
  { boundary: 'torn-completed', status: 'completed', starts: 0, answers: 1 },
  { boundary: 'after-completed', status: 'completed', starts: 0, answers: 1 }
])(
  'stellt nach einem Prozess-Kill an $boundary nur bekannte Arbeit wieder her',
  async ({ boundary, status, starts, answers, delegated }) => {
    const directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-inbox-kill-')))
    try {
      await killAt(directory, boundary)
      const fixture = await crashFixture(directory)
      try {
        await fixture.observe(false)
        await vi.waitFor(() => expect(fixture.engine.snapshot().deliveries[0]?.status).toBe(status))
        if (delegated) {
          await vi.waitFor(() =>
            expect(fixture.engine.snapshot().deliveries.find(({ recipient }) => recipient === 'relay')).toMatchObject({
              status: 'completed',
              attempt: 1
            })
          )
        }
        const messages = await fixture.observe(false)
        expect(fixture.starts).toHaveLength(starts)
        expect(messages.filter(({ from }) => from === 'agent:tester')).toHaveLength(answers)
        expect(fixture.engine.snapshot().deliveries).toHaveLength(delegated ? 2 : Number(Boolean(status)))
      } finally {
        await fixture.engine.close()
      }
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  },
  12_000
)
