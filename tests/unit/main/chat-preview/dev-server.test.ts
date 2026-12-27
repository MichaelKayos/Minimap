import { it, expect, vi } from 'vitest'
import { join } from 'node:path'
import { entryPath, absolutePath } from '@src/shared/brands'
import { devScripts, devServer, type DevHost } from '@src/main/chat-preview/dev-server'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePtyPort } from '@tests/fakes/pty'

const cwd = absolutePath('/work')
const script = { id: 'dev:client', command: 'dev:client · vite', version: 'first' }
function setup(id: 'win32' | 'darwin' = 'win32', startedAtOnce = true) {
  const files = memoryFiles({
    'package.json': JSON.stringify({
      scripts: {
        dev: 'vite',
        start: '',
        test: 'tests',
        postdev: 'stop',
        'dev:client': 'app',
        'dev;bad': 'bad',
        preview: '\u001b[33mhidden'
      }
    })
  })
  const path = absolutePath(join(cwd, 'package.json'))
  files.resolve = async () => ({ kind: 'entry', path, target: path, entry: entryPath('package.json') })
  const { port, last, spawned } = fakePtyPort({ startedAtOnce })
  const env = {
    PATH: 'tools',
    HOME: 'user',
    ACCESS_TOKEN: 'secret',
    GH_TOKEN: 'hidden',
    DATABASE_URL: 'secret',
    SSH_AUTH_SOCK: 'hidden',
    NODE_OPTIONS: '--require x',
    BROWSER: 'true'
  }
  const host: DevHost = {
    files,
    platform: { id, shellTerminal: () => ({ file: 'shell', args: [], name: 'shell', env }) },
    pty: port
  }
  const ended = vi.fn()
  const lease = { dispose: vi.fn() }
  const server = devServer(host, ended)
  return { host, files, ended, lease, server, spawned, last }
}

it('liest nur erwartete Skripte und gewöhnliche Dateien in der Projektwurzel', async () => {
  const { host, files } = setup()
  const scripts = await devScripts(host, cwd)
  expect(scripts.map((item) => item.id)).toEqual(['dev', 'dev:client'])
  expect(scripts[0]?.command).toBe('dev · vite\npostdev · stop')
  files.resolve = async () => ({ kind: 'outside' })
  expect(await devScripts(host, cwd)).toEqual([])
})
it.each(['win32', 'darwin'] as const)('startet einen eigenen Prozessbaum ohne geheime Variablen · %s', async (id) => {
  const { server, lease, last, ended } = setup(id)
  expect(await server.start(cwd, script, lease)).toBe(true)
  expect(last().request).toMatchObject({
    cwd,
    tree: 'session',
    args:
      id === 'win32'
        ? ['-NoProfile', '-NonInteractive', '-Command', 'npm.cmd run dev:client']
        : ['-c', 'npm run dev:client']
  })
  expect(last().request.env).toEqual({ PATH: 'tools', HOME: 'user', HOST: '127.0.0.1', BROWSER: 'none' })
  last().output('x'.repeat(20000))
  last().output('\u001b[31mred\u001b[0m')
  expect(server.output.length).toBe(16000)
  expect(server.output.endsWith('red')).toBe(true)
  const extra = { dispose: vi.fn() }
  expect(await server.start(cwd, script, extra)).toBe(false)
  expect(extra.dispose).toHaveBeenCalledOnce()
  server.stop()
  server.stop()
  expect(last().kills).toEqual(['force'])
  expect(lease.dispose).not.toHaveBeenCalled()
  last().exit()
  expect(server.state).toBe('stopped')
  expect(lease.dispose).toHaveBeenCalledOnce()
  expect(ended).toHaveBeenCalledOnce()
})
it('lehnt Shell-Metazeichen ab und gibt den Ordner bei fehlendem Programm frei', async () => {
  const { host, server, lease, spawned } = setup()
  expect(await server.start(cwd, { ...script, id: 'dev;echo' }, lease)).toBe(false)
  expect(spawned).toHaveLength(0)
  host.pty.spawn = () => {
    throw Error('missing')
  }
  expect(await server.start(cwd, script, lease)).toBe(false)
  expect(server.state).toBe('failed')
  expect(lease.dispose).toHaveBeenCalledTimes(2)
})
it('wartet auch nach unbestätigtem Start mit der Freigabe auf das Prozessende', async () => {
  const { server, last, lease } = setup('win32', false)
  const start = server.start(cwd, script, lease)
  last().start(false)
  expect(await start).toBe(false)
  expect(last().kills).toEqual(['force'])
  expect(lease.dispose).not.toHaveBeenCalled()
  last().exit({ kind: 'host-lost' })
  expect(lease.dispose).toHaveBeenCalledOnce()
  expect(server.state).toBe('failed')
})
