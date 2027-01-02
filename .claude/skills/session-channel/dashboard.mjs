#!/usr/bin/env node
/**
 * Das Dashboard des Nutzers: eine HTML-Seite aus dem Kanal (Skill `session-channel`). Gerechnet wird nur in
 * `channel.mjs`, hier wird geordnet und gezeichnet, in `dashboard-page.mjs`. Kein Modell formuliert etwas, und die Uhr
 * des Rechners spielt keine Rolle: Derselbe Commit ergibt Byte für Byte dieselbe Seite.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { pageOf } from './dashboard-page.mjs'

const USAGE = `Aufruf: node dashboard.mjs --aus <datei.html> [--commit <c>] [--tage 7]
  Liest den Kanal, bei dem dieser Klon angemeldet ist, und schreibt eine Seite, die sich ohne Server öffnen lässt.
  --commit  ein Commit auf dem Branch des Kanals, sonst sein Kopf
  --tage    wie weit Verlauf und erledigte Arbeit zurückreichen; Offenes steht immer da`

const DAY = 86_400_000
const CHANNEL = join(dirname(fileURLToPath(import.meta.url)), 'channel.mjs')

function readChannel(commit) {
  const args = [CHANNEL, 'fortschritt', '--json', '--alles', '--commit', commit]
  const { status, stdout, stderr, error } = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (error) throw error
  if (status !== 0) throw new Error(stderr.trim())
  return JSON.parse(stdout)
}

/** Zu jeder Nachricht die erste ihres Fadens: `zu` führt Schritt für Schritt dorthin. */
function threadsOf(messages) {
  const byId = new Map(messages.map((one) => [one.id, one]))
  const rootOf = (message) => {
    const seen = new Set()
    let at = message
    while (byId.has(at.zu) && !seen.has(at.id)) {
      seen.add(at.id)
      at = byId.get(at.zu)
    }
    return at.id
  }
  const threads = new Map()
  for (const message of messages) {
    const root = rootOf(message)
    threads.set(root, [...(threads.get(root) ?? []), message])
  }
  return threads
}

/** Was auf diese Nachricht folgte, über alle Stufen. Uhren gehen auseinander: Eine Antwort kann vor ihrer Frage datiert sein. */
function repliesTo({ id }, thread) {
  const found = new Set([id])
  for (let before = 0; before < found.size; ) {
    before = found.size
    for (const one of thread) if (found.has(one.zu)) found.add(one.id)
  }
  return thread.filter((one) => one.id !== id && found.has(one.id))
}

/** Aufträge oder Fragen mit ihrem Zustand je Empfänger, wie `fortschritt` ihn nennt, und allem, was darauf kam. */
function tasksOf({ nachrichten, rollen }, art, done) {
  const waiting = new Map()
  for (const { id: role, offen, angenommen } of rollen) {
    for (const { id } of angenommen) waiting.set(`${id} ${role}`, 'angenommen')
    for (const { id } of offen) waiting.set(`${id} ${role}`, 'offen')
  }
  const threads = [...threadsOf(nachrichten).values()]
  return threads.flatMap((thread) =>
    thread
      .filter((one) => one.art === art)
      .map((message) => {
        const everyone = rollen.map(({ id }) => id).filter((id) => id !== message.von)
        const to = message.an.includes('alle') ? everyone : message.an
        const states = to.map((role) => ({ role, state: waiting.get(`${message.id} ${role}`) ?? done }))
        const worst = ['offen', 'angenommen'].find((state) => states.some((one) => one.state === state)) ?? done
        const replies = repliesTo(message, thread)
        return { message, states, state: worst, replies, last: replies.at(-1)?.zeit ?? message.zeit }
      })
  )
}

const newestFirst = (a, b) => (a.last + a.message.id < b.last + b.message.id ? 1 : -1)

/** Die Seite als Daten: was zu sehen ist und in welcher Reihenfolge. */
function viewOf(channel, days) {
  const since = new Date(Date.parse(channel.zeit) - days * DAY).toISOString()
  const recent = ({ state, last }, done) => state !== done || last >= since
  const auftraege = tasksOf(channel, 'auftrag', 'geliefert').filter((one) => recent(one, 'geliefert')).toSorted(newestFirst)
  const fragen = tasksOf(channel, 'frage', 'beantwortet').filter((one) => recent(one, 'beantwortet')).toSorted(newestFirst)
  const needed = new Set([...auftraege, ...fragen].flatMap(({ message, replies }) => [message.id, ...replies.map(({ id }) => id)]))
  const verlauf = channel.nachrichten.filter(({ id, zeit }) => zeit >= since || needed.has(id)).toReversed()
  const contact = channel.rollen.filter(({ anlaufstelle }) => anlaufstelle).map(({ id }) => id)
  const isForUser = ({ states }) => states.some(({ role, state }) => state === 'offen' && contact.includes(role))
  return {
    ...channel,
    ...{ days, auftraege, verlauf, hatAnlaufstelle: contact.length > 0 },
    wartet: [...fragen, ...auftraege].filter(isForUser).toReversed(),
    fragen: fragen.filter((one) => !isForUser(one)),
    aelter: channel.nachrichten.length - verlauf.length
  }
}

function main() {
  const { values } = parseArgs({ options: { aus: { type: 'string' }, commit: { type: 'string' }, tage: { type: 'string' } } })
  const days = Number(values.tage ?? 7)
  if (!values.aus || !(days > 0 && days < 10_000)) throw new Error(USAGE)
  const channel = readChannel(values.commit ?? 'kopf')
  const file = resolve(values.aus)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, pageOf(viewOf(channel, days)))
  process.stdout.write(`${file}\nStand ${channel.zeit}, Commit ${channel.commit}\n`)
}

try {
  main()
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`)
  process.exitCode = 2
}
