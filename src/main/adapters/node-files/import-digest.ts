import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { openNoFollow } from './no-follow'

/** Vergleicht auch gleich große Änderungen bei erhaltenem Zeitstempel ohne den Inhalt zu puffern. */
export async function fileDigest(path: string, signal?: AbortSignal): Promise<string> {
  const file = await openNoFollow(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0))
  try {
    if (!(await file.stat()).isFile()) throw Error('invalid')
    const hash = createHash('sha256')
    await pipeline(file.createReadStream({ autoClose: false }), hash, { signal })
    return hash.digest('hex')
  } finally {
    await file.close()
  }
}
