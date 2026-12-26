import { createHash, randomUUID, randomBytes, timingSafeEqual, X509Certificate } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { networkInterfaces } from 'node:os'
import { generate } from 'selfsigned'
import * as v from 'valibot'
import { createSerially } from '../../../shared/util/serially'
import type { RemoteUnsaved } from '../../../shared/remote'
import type { RemoteRights } from '../../ports/remote-control'
import { invitations } from './invitation'
import { pairingLog, type RemoteLog } from './pairing-log'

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

const MAX_DEVICES = 16

/** So lange gilt eine Kopplung, vom Koppeln an. */
const LIFETIME_MS = 90 * 86400_000

const digest = (value: string) => createHash('sha256').update(value).digest('hex')

/** Ob `value` diesen Prüfwert hat, verglichen in fester Zeit: Die Dauer verrät nichts über Code oder Zugang. */
const matches = (value: string, hash: string) => timingSafeEqual(Buffer.from(digest(value)), Buffer.from(hash))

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

type Withdrawal = RemoteUnsaved['reason']

/**
 * Was je Datei im Speicher gilt, für alle Freigaben derselben Datei: Ein Entzug über die alte wirkt so auch in der
 * neuen, die gerade liest. `unsaved` ist der Bestand, dessen Entzug noch nicht gespeichert ist, mit dem Grund, den die
 * Freigabe dafür nennt. Er überlebt das Aus- und Einschalten der Freigabe, das die Datei neu liest: Ein entferntes
 * Gerät käme sonst zurück, wenn das Schreiben scheiterte.
 */
interface Stock {
  phones: Device[]
  unsaved?: { phones: Device[]; reason: Withdrawal } | undefined
  listeners: Set<() => void>
}
const stocks = new Map<string, Stock>()

function stockOf(file: string) {
  const stock = stocks.get(file) ?? { phones: [], listeners: new Set() }
  stocks.set(file, stock)
  return stock
}

/** Je Datei liest und schreibt nur einer zur selben Zeit. */
const inOrder = createSerially()

async function save(file: string, phones: Device[]) {
  if (!phones.length) return rm(file, { force: true })
  const tmp = file + '.' + randomUUID()
  try {
    await writeFile(tmp, JSON.stringify(phones), { mode: 0o600, flag: 'wx' })
    await rename(tmp, file)
  } finally {
    await rm(tmp, { force: true })
  }
}

async function load(file: string): Promise<Device[]> {
  const stored = v.safeParse(saved, await readFile(file, 'utf8').catch(() => ''))
  if (!stored.success) return []
  if (Array.isArray(stored.output)) return stored.output
  return [{ ...stored.output, id: randomUUID(), name: '', control: false, start: false }]
}

/** Die gekoppelten Geräte des Profils `id` und seine Einladung. Fehlversuche und Enden der Einladung nennt `log`. */
/** `invites`: Ohne gekoppeltes Gerät steht sofort eine Einladung offen. */
export async function pairing(folder: string, id: string, log?: RemoteLog, invites = true) {
  const notes = pairingLog(log)
  const invitation = invitations(notes)
  const file = join(folder, digest(id) + '.json')
  const stock = stockOf(file)
  const active = () => stock.phones.filter((phone) => Date.now() < phone.until)
  const find = (token: string) => active().find((phone) => matches(token, phone.hash))
  function apply(next: Device[]) {
    stock.phones = next
    for (const listener of [...stock.listeners]) listener()
  }
  function withdraw(phones: Device[], reason: Withdrawal) {
    // Ein entferntes Gerät bleibt genannt, auch wenn danach nur noch ein Recht wegfällt.
    stock.unsaved = { phones, reason: stock.unsaved?.reason === 'removal-unsaved' ? 'removal-unsaved' : reason }
    apply(phones)
  }
  /**
   * Speichert der Reihe nach. Was dazukommt, gilt erst, wenn es in der Datei steht. `withdraws`: Die Änderung nimmt nur
   * weg, und so heißt sie ungespeichert; sie gilt sofort und auch dann, wenn das Schreiben scheitert.
   */
  function update(edit: (phones: Device[]) => Device[], withdraws?: Withdrawal) {
    if (withdraws) withdraw(edit(active()), withdraws)
    return inOrder(file, async () => {
      const next = edit(active())
      // Noch einmal: Vorher kann ein Gerät dazugekommen sein, das beim Aufruf noch gespeichert wurde.
      if (withdraws) withdraw(next, withdraws)
      const mark = stock.unsaved
      await save(file, next)
      if (stock.unsaved === mark) stock.unsaved = undefined
      // Auf dem Stand von jetzt: Ein Entzug während des Schreibens bleibt.
      if (!withdraws) apply(edit(active()))
    })
  }
  /** Ein Entzug gilt auch ungespeichert; der Schreibfehler steht im Protokoll, der Aufrufer bekommt den Grund. */
  async function revoke(edit: (phones: Device[]) => Device[], reason: Withdrawal) {
    try {
      await update(edit, reason)
    } catch (error) {
      notes.unsaved(error)
      return { reason }
    }
  }
  /** Schreibt den Bestand, wie er gilt; scheitert es, steht der Fehler im Protokoll und `stock.unsaved` bleibt. */
  const rewrite = () => update((items) => items).catch((error: unknown) => notes.unsaved(error))
  // Erst nach allem, was für diese Datei noch schreibt: Vorher stünde ein entferntes Gerät noch darin.
  const behind = await inOrder(file, async () => {
    const read = await load(file)
    // Koppeln setzt nie eine längere Frist: Ein späterer Ablauf steht nur von Hand in der Datei (E169).
    const latest = Date.now() + LIFETIME_MS
    // Erst nach dem Lesen: Währenddessen kann ein Entzug dazugekommen sein.
    apply(stock.unsaved?.phones ?? read.map((phone) => ({ ...phone, until: Math.min(phone.until, latest) })))
    return !!stock.unsaved || read.some((phone) => phone.until > latest)
  })
  if (behind) await rewrite()
  if (invites && !active().length) invitation.open()
  return {
    scope: digest(id),
    invitation: invitation.current,
    invite: invitation.open,
    /** Beendet eine offene Einladung mit der Freigabe; die Geräte bleiben gekoppelt. */
    close: () => invitation.end('stopped'),
    remembered: () => active().length > 0,
    allows: (token: string) => !!find(token),
    label: (token: string) => find(token)?.id.slice(0, 6),
    controls: (token: string) => !!find(token)?.control,
    starts: (token: string) => !!find(token)?.start,
    /** Meldet jede Änderung an Kopplungen und Rechten, sobald sie gilt; zurück kommt das Abmelden. */
    onChange(listener: () => void) {
      stock.listeners.add(listener)
      return () => void stock.listeners.delete(listener)
    },
    devices: () => active().map(({ id, name, until, control, start }) => ({ id, name, until, control, start })),
    /** Das Zugangsgeheimnis für den Code der offenen Einladung, sonst nichts. `sender` steht nur im Protokoll. */
    async exchange(input: string, name = '', sender = '') {
      const code = invitation.check()
      if (!code) return notes.uninvited(sender)
      if (!input) return notes.uncounted(sender, 'no-code')
      if (!matches(input, digest(code))) return invitation.wrongCode(sender)
      if (active().length >= MAX_DEVICES) return notes.uncounted(sender, 'full')
      // Vor dem Speichern: Derselbe Code koppelt währenddessen kein zweites Gerät.
      invitation.take()
      const token = randomBytes(32).toString('hex')
      const entry = {
        id: randomUUID(),
        name: name.slice(0, 60),
        control: false,
        start: false,
        hash: digest(token),
        until: Date.now() + LIFETIME_MS
      }
      try {
        await update((items) => [...items, entry])
      } catch (error) {
        notes.unsaved(error)
        notes.ended('not-saved', sender)
        throw error
      }
      notes.ended('paired', sender)
      return token
    },
    /** Ändert Rechte oder entfernt das Gerät. Ein Grund kommt nur bei einem Entzug zurück, der gilt, aber nicht gespeichert ist. */
    async manage(id: string, rights?: Partial<RemoteRights>): Promise<RemoteUnsaved | undefined> {
      if (!rights) return revoke((items) => items.filter((phone) => phone.id !== id), 'removal-unsaved')
      const edit = (items: Device[]) => items.map((phone) => (phone.id === id ? { ...phone, ...rights } : phone))
      if (!Object.values(rights).includes(true)) return revoke(edit, 'right-unsaved')
      await update(edit)
      return undefined
    },
    async forget(): Promise<RemoteUnsaved | undefined> {
      invitation.end('forgotten')
      return revoke(() => [], 'removal-unsaved')
    },
    unsaved: () => stock.unsaved?.reason,
    async save() {
      if (stock.unsaved) await rewrite()
    }
  }
}
