// Anfragen ohne Code und die Zahl der Absender begrenzt nichts (agenten-zugriff/58, KOPPLUNG-N2 und N3): Sie dürfen das
// übrige Protokoll nicht verdrängen.
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { pairing } from '@src/main/adapters/remote-control/identity'
import { folderLog } from '@src/main/diagnostics'

let folder: string
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-pairing-log-'))
})
afterEach(async () => {
  await rm(folder, { recursive: true, force: true })
})

it('behält bei einer Flut ohne Code die übrigen Zeilen und die falschen Codes, je Anfrage eine Zeile, begrenzt', async () => {
  const logs = join(folder, 'logs')
  const log = folderLog(logs, { stdout: false })
  log.error('Vorher', new Error('kaputt'))
  const devices = await pairing(folder, 'profil', log)
  const code = devices.invitation()
  const wrong = code === '000000' ? '000001' : '000000'
  await devices.exchange(wrong, '', '192.168.1.7')
  await devices.exchange('', '', '192.168.1.8')
  const files = async () => {
    const names = (await readdir(logs)).sort()
    return Promise.all(names.map(async (name) => [name, await readFile(join(logs, name), 'utf8')] as const))
  }
  const written = async () => (await files()).map(([, text]) => text).join('')
  const reasons = async (sender: string) =>
    (await written())
      .split('\n')
      .filter((line) => line.includes(JSON.stringify(sender)))
      .map((line) => JSON.parse(line).reason)
  expect(await reasons('192.168.1.8')).toEqual(['no-code'])
  // Lange Absender statt vieler Anfragen: 3 MiB, mehr als eine Datei und ihre vorige fassen.
  const flood = 'x'.repeat(4096)
  for (let i = 0; i < 768; i++) await devices.exchange('', '', flood)

  const text = await written()
  expect(text.includes('"Vorher"')).toBe(true)
  expect(await reasons('192.168.1.7')).toEqual(['wrong-code'])
  expect([text.includes(code), text.includes(wrong)]).toEqual([false, false])
  expect(text.length).toBeLessThan(3 * 1024 * 1024)
  // Die Einladung ist noch offen, und jede weitere Anfrage bekommt ihre Zeile.
  expect(devices.invitation()).toBe(code)
  await devices.exchange('', '', '192.168.1.9')
  expect(await reasons('192.168.1.9')).toEqual(['no-code'])
  expect((await files()).map(([name]) => name)).toEqual(['main.log', 'pairing.log', 'pairing.previous.log'])
  devices.close()
})

it('behält bei vielen Absendern ohne offene Einladung die übrigen Zeilen, je Absender eine Zeile, begrenzt', async () => {
  const logs = join(folder, 'logs')
  const log = folderLog(logs, { stdout: false })
  log.error('Vorher', new Error('kaputt'))
  const devices = await pairing(folder, 'profil', log)
  await devices.forget()
  const read = (name: string) => readFile(join(logs, name), 'utf8')
  const before = await read('main.log')
  const refused = async (sender: string) =>
    (await read('pairing.log'))
      .split('\n')
      .filter((line) => line.includes(JSON.stringify(sender)))
      .map((line) => JSON.parse(line).reason)
  // Lange Absender statt zehntausender: 3 MiB, mehr als eine Datei und ihre vorige fassen. Die Drossel hält keinen auf.
  const flood = 'x'.repeat(4096)
  for (let i = 0; i < 768; i++) await devices.exchange('123456', '', `${i}-${flood}`)
  for (let i = 0; i < 3; i++) await devices.exchange('123456', '', '192.168.1.7')

  expect(before).toContain('"Vorher"')
  expect(await read('main.log')).toBe(before)
  expect(await refused('192.168.1.7')).toEqual(['no-invitation'])
  expect((await readdir(logs)).sort()).toEqual(['main.log', 'pairing.log', 'pairing.previous.log'])
  const written = (await read('pairing.log')) + (await read('pairing.previous.log'))
  expect(written.length).toBeLessThan(3 * 1024 * 1024)
  devices.close()
})
