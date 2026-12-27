import { createHash, randomInt, randomUUID, randomBytes, X509Certificate } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { networkInterfaces } from 'node:os'
import { generate } from 'selfsigned'
import * as v from 'valibot'
import type { RemoteRights } from '../../ports/remote-control'

export function privateAddress(ip: string) {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
}

export function addresses() {
  return Object.entries(networkInterfaces())
    .flatMap(([name, items]) =>
      (items ?? [])
        .filter((info) => info.family === 'IPv4' && !info.internal && privateAddress(info.address))
        .map((info) => ({ address: info.address, name }))
    )
    .sort(
      (a, b) =>
        Number(/virtual|vEthernet|docker|vmware|vbox|wsl/i.test(a.name)) -
        Number(/virtual|vEthernet|docker|vmware|vbox|wsl/i.test(b.name))
    )
    .map((info) => info.address)
}

export async function identity(folder: string, ips: string[]) {
  await mkdir(folder, { recursive: true, mode: 0o700 })
  const custom = await readFile(join(folder, 'cert.pem'), 'utf8').catch(() => undefined)
  const file = join(folder, 'local.pem')
  const pem = custom ?? (await readFile(file, 'utf8').catch(() => undefined))
  if (pem) {
    const cert = new X509Certificate(pem)
    const address = ips.find((ip) => cert.checkIP(ip))
    if (address && Date.parse(cert.validTo) > Date.now() && Date.parse(cert.validFrom) <= Date.now()) {
      return {
        address,
        cert: custom ?? cert.toString(),
        key: custom ? await readFile(join(folder, 'key.pem'), 'utf8') : pem,
        custom: !!custom
      }
    }
    if (custom) return undefined
  }
  const address = ips[0]
  if (!address) return undefined
  const pair = await generate([{ name: 'commonName', value: 'Minimap' }], {
    algorithm: 'sha256',
    keySize: 2048,
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'subjectAltName', altNames: [{ type: 7, ip: address }] }
    ]
  })
  await writeFile(file, pair.cert + '\n' + pair.private, { mode: 0o600 })
  return { address, cert: pair.cert, key: pair.private, custom: false }
}

/** Nach so vielen falschen Codes endet die Einladung: Sechs Ziffern ließen sich sonst durchprobieren. */
const MAX_WRONG_CODES = 5

const digest = (value: string) => createHash('sha256').update(value).digest('hex')

const legacy = v.strictObject({ hash: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)), until: v.number() })
const device = v.strictObject({
  ...legacy.entries,
  id: v.pipe(v.string(), v.uuid()),
  name: v.pipe(v.string(), v.maxLength(60)),
  control: v.boolean(),
  // Fehlt in Dateien von vor remote-control/10: Das Gerät bleibt gekoppelt und hat das Recht nicht.
  start: v.optional(v.boolean(), false)
})
const saved = v.pipe(v.string(), v.parseJson(), v.union([legacy, v.array(device)]))
type Device = v.InferOutput<typeof device>

export async function pairing(folder: string, id: string) {
  const file = join(folder, digest(id) + '.json')
  const stored = v.safeParse(saved, await readFile(file, 'utf8').catch(() => ''))
  let phones: Device[] = !stored.success
    ? []
    : Array.isArray(stored.output)
      ? stored.output
      : [{ ...stored.output, id: randomUUID(), name: '', control: false, start: false }]
  let code = '',
    expiry = 0,
    wrong = 0
  const active = () => phones.filter((phone) => Date.now() < phone.until)
  const find = (token: string) => active().find((phone) => phone.hash === digest(token))
  const invitation = () => (Date.now() < expiry ? code : '')
  function invite() {
    // Kurz genug zum Abtippen; der Zugang, den es dafür gibt, ist lang.
    code = String(randomInt(1_000_000)).padStart(6, '0')
    wrong = 0
    expiry = Date.now() + 30 * 60_000
  }
  if (!active().length) invite()
  const listeners = new Set<() => void>()
  let tail = Promise.resolve()
  function update(edit: (phones: Device[]) => Device[]) {
    const run = tail.then(async () => {
      const next = edit(active())
      if (next.length) {
        const tmp = file + '.' + randomUUID()
        try {
          await writeFile(tmp, JSON.stringify(next), { mode: 0o600, flag: 'wx' })
          await rename(tmp, file)
        } finally {
          await rm(tmp, { force: true })
        }
      } else await rm(file, { force: true })
      phones = next
      for (const listener of [...listeners]) listener()
    })
    tail = run.catch(() => {})
    return run
  }
  return {
    scope: digest(id),
    invitation,
    invite,
    remembered: () => active().length > 0,
    allows: (token: string) => !!find(token),
    label: (token: string) => find(token)?.id.slice(0, 6),
    controls: (token: string) => !!find(token)?.control,
    starts: (token: string) => !!find(token)?.start,
    /** Meldet jede Änderung an Kopplungen und Rechten, sobald sie gilt; zurück kommt das Abmelden. */
    onChange(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    devices: () => active().map(({ id, name, until, control, start }) => ({ id, name, until, control, start })),
    async exchange(input: string, name = '') {
      if (!input || !invitation() || active().length >= 16) return
      if (input !== code) {
        if (++wrong >= MAX_WRONG_CODES) code = ''
        return
      }
      code = ''
      const token = randomBytes(32).toString('hex')
      const entry = {
        id: randomUUID(),
        name: name.slice(0, 60),
        control: false,
        start: false,
        hash: digest(token),
        until: Date.now() + 90 * 86400_000
      }
      await update((items) => [...items, entry])
      return token
    },
    async manage(id: string, rights?: Partial<RemoteRights>) {
      await update((items) =>
        rights
          ? items.map((phone) => (phone.id === id ? { ...phone, ...rights } : phone))
          : items.filter((phone) => phone.id !== id)
      )
    },
    async forget() {
      code = ''
      await update(() => [])
    }
  }
}
