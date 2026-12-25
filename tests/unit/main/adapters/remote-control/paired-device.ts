/** Der lokale Server mit einem gekoppelten Gerät: Aufrufe gehen über HTTPS wie vom Handy, mit gültigem Zugang. */
import { mkdtemp, rm } from 'node:fs/promises'
import { request } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { listen } from '@src/main/adapters/remote-control'
import { identity, pairing } from '@src/main/adapters/remote-control/identity'
import type { RemoteChat, RemoteRights } from '@src/main/ports/remote-control'

interface Reply {
  status: number | undefined
  data: string
}

/** `patienceMs`: wie lange der Server auf ein Angebot oder einen Start wartet. `cleanups` räumt der Aufrufer nach dem Test in umgekehrter Reihenfolge ab. */
export async function pairedDevice(
  chat: RemoteChat,
  cleanups: (() => unknown)[],
  rights?: Partial<RemoteRights>,
  patienceMs?: number
) {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-device-'))
  cleanups.push(() => rm(folder, { recursive: true, force: true }))
  const devices = await pairing(folder, chat.id)
  const keys = await identity(folder, ['127.0.0.1'])
  if (!keys) throw Error()
  const server = await listen(chat, keys, devices, { page: new Map(), patienceMs }, 0)
  if ('reason' in server) throw Error()
  cleanups.push(() => server.dispose())
  const { url } = server
  function send(path: string, bearer: string, body?: object) {
    const text = body && JSON.stringify(body)
    const headers = {
      Origin: url,
      Authorization: 'Bearer ' + bearer,
      ...(text && { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text) })
    }
    const sent = request(url + path, { method: path === '/pair' || text ? 'POST' : 'GET', ca: keys?.cert, headers })
    sent.end(text)
    return sent
  }
  const call = (path: string, bearer: string, body?: object) =>
    new Promise<Reply>((resolve, reject) => {
      const sent = send(path, bearer, body)
      sent.on('error', reject)
      sent.on('response', (response) => {
        let data = ''
        response.on('data', (chunk) => (data += chunk))
        response.on('end', () => resolve({ status: response.statusCode, data }))
      })
    })
  const token = (await call('/pair', server.code)).data
  const { id } = devices.devices()[0]!
  if (rights) await devices.manage(id, rights)
  return {
    folder,
    url,
    devices,
    grant: (next: Partial<RemoteRights>) => devices.manage(id, next),
    call: (path: string, body?: object) => call(path, token, body),
    /** Der offene Strom der Änderungen: seine Kopfzeilen und sein Ende. */
    follow: () =>
      new Promise<{ headers: Record<string, unknown>; ended: Promise<void> }>((resolve, reject) => {
        const sent = send('/events/', token)
        sent.on('error', reject)
        sent.on('response', (response) => {
          response.resume()
          resolve({ headers: response.headers, ended: new Promise((done) => response.on('end', done)) })
        })
      })
  }
}
