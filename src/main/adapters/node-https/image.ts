import { lookup } from 'node:dns/promises'
import { get } from 'node:https'
import type { IncomingMessage } from 'node:http'
import { BlockList, isIPv4, isIPv6 } from 'node:net'
import { publicIPv4 } from './public-ipv4'
import { imageAddress } from '../../../shared/external-image'
import { bytesOf } from '../../../shared/util/async-iterable'
import type { ImageNetwork } from '../../ports/image-network'

type Reply = Awaited<ReturnType<ImageNetwork>>
const failed = { reason: 'failed' } as const

/** Nur weltweit routbare Unicast-Adressen. Auch Übergangsnetze und abgebildete IPv4-Adressen bleiben gesperrt. */
export function publicAddress(ip: string) {
  if (isIPv4(ip)) return publicIPv4(ip)
  if (!isIPv6(ip)) return false
  const allowed = new BlockList()
  allowed.addSubnet('2000::', 3, 'ipv6')
  const special = new BlockList()
  special.addSubnet('2001::', 23, 'ipv6')
  special.addSubnet('2001:db8::', 32, 'ipv6')
  special.addSubnet('2002::', 16, 'ipv6')
  special.addSubnet('3fff::', 20, 'ipv6')
  return allowed.check(ip, 'ipv6') && !special.check(ip, 'ipv6')
}

/** Die Verbindung geht direkt an die geprüfte IP. TLS prüft das Zertifikat für den ursprünglichen Namen. */
export function imageRequest(url: URL, ip: string) {
  return {
    hostname: ip,
    servername: url.hostname,
    port: 443,
    agent: false as const,
    rejectUnauthorized: true,
    path: url.pathname + url.search,
    headers: { Host: url.hostname, Accept: 'image/png,image/jpeg,image/gif,image/webp' }
  }
}

async function readResponse(response: IncomingMessage, limit: number): Promise<Reply> {
  const { statusCode, headers } = response
  if (headers.location && [301, 302, 303, 307, 308].includes(statusCode ?? 0)) return { redirect: headers.location }
  if (statusCode !== 200 || (headers['content-encoding'] && headers['content-encoding'] !== 'identity')) return failed
  if (Number(headers['content-length']) > limit) return { reason: 'too-large' }
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of bytesOf(response)) {
    size += chunk.length
    if (size > limit) return { reason: 'too-large' }
    chunks.push(chunk)
  }
  return {
    data: Buffer.concat(chunks, size),
    mimeType: headers['content-type']?.split(';')[0]?.trim().toLowerCase() ?? ''
  }
}

async function fetchImage(url: URL, limit: number, signal: AbortSignal): Promise<Reply> {
  const targets = await lookup(url.hostname, { all: true })
  const first = targets[0]
  if (!first || !targets.every((target) => publicAddress(target.address))) return { reason: 'blocked' }
  if (signal.aborted) return failed
  return new Promise((resolve) => {
    const request = get({ ...imageRequest(url, first.address), signal }, (response) => {
      void readResponse(response, limit)
        .then(resolve, () => resolve(failed))
        .finally(() => response.destroy())
    })
    request.on('error', () => resolve(failed))
  })
}

export const imageNetwork: ImageNetwork = async (address, limit) => {
  const url = imageAddress(address)
  if (!url) return { reason: 'blocked' }
  const signal = AbortSignal.timeout(10000)
  const timeout = new Promise<Reply>((resolve) =>
    signal.addEventListener('abort', () => resolve(failed), { once: true })
  )
  return Promise.race([fetchImage(url, limit, signal).catch(() => failed), timeout])
}
