// Warteschlange für schwere Befehle aller Sessions eines Rechners (testarchitektur/101): Typprüfung, Tests, Bau und fallow
// aus verschiedenen Worktrees wussten nichts voneinander und rissen gemeinsam Speicher und Fristen. Jeder schwere Befehl
// legt eine Marke in einen Ordner des Benutzers und startet, sobald sein Anteil neben allen früheren Marken Platz hat.
//
// Es gibt keine Sperre und keinen Hintergrundprozess: Die Marken sind nach ihrem Namen geordnet, jeder sieht nur auf die
// früheren. Wer vorn steht, läuft immer, auch wenn sein Bedarf das Budget übersteigt; so wartet niemand ewig. Der Anteil
// ist der angemeldete Bedarf, nicht der gemessene: Sechs Befehle, die zugleich starten, sähen alle denselben freien
// Speicher.
import { randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { freemem, homedir, totalmem } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const GB = 1024 ** 3

/**
 * Der Bedarf je Befehl: Speicher in GB und Anteil an den Kernen. Speicher allein genügt nicht: `check:fast` neben
 * `quality:change` riss Fristen bei 27 GB freiem Speicher.
 */
export const NEEDS = {
  'check:fast': { gb: 8, cpu: 0.5 },
  'check:push': { gb: 5, cpu: 0.25 },
  'check:push --voll': { gb: 10, cpu: 0.6 },
  check: { gb: 10, cpu: 1 },
  'quality:change': { gb: 4, cpu: 0.6 },
  'test:mutation': { gb: 8, cpu: 0.6 },
  'test:e2e': { gb: 4, cpu: 0.25 },
  'test:e2e:parallel': { gb: 10, cpu: 0.6 },
  build: { gb: 3, cpu: 0.25 }
}

/** Höchstens so viel Speicher hat ein kleiner Rechner. */
const SMALL_BYTES = 12 * GB

/** Laufen die Schritte einer Prüfung nacheinander? `MINIMAP_KLEINER_RECHNER` (1 oder 0) geht vor; nie in der CI. */
export function isSmallMachine(env = process.env, bytes = totalmem()) {
  if (env['CI']) return false
  if (env['MINIMAP_KLEINER_RECHNER']) return env['MINIMAP_KLEINER_RECHNER'] === '1'
  return bytes <= SMALL_BYTES
}

/** Gibt es hier etwas zu warten? Nicht in der CI, abgeschaltet oder unter einem Befehl, der seinen Anteil schon hat. */
export function queues(env) {
  return !env['CI'] && env['MINIMAP_WARTESCHLANGE'] !== 'aus' && !env['MINIMAP_WARTESCHLANGE_ANTEIL']
}

/**
 * Darf ein Befehl mit dem Bedarf `need` neben den früheren Marken `earlier` starten? Drei Viertel des Speichers sind die
 * Grenze, und nie mehr, als frei war, bevor der vorderste startete (`room`).
 */
export function fits(need, earlier, totalGb) {
  if (earlier.length === 0) return true
  const budget = Math.min(totalGb * 0.75, earlier[0]?.room ?? Infinity)
  const sum = (key) => earlier.reduce((total, claim) => total + claim[key], need[key])
  // Anteile wie 0,6 und 0,4 ergeben als Gleitkommazahl nicht genau 1.
  return sum('gb') <= budget && sum('cpu') <= 1.001
}

/** So oft meldet sich ein Inhaber; so lange ohne Meldung gilt seine Marke noch. */
const BEAT_MS = 5_000
const STALE_MS = 60_000

function isAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM: Der Prozess gehört jemand anderem, lebt aber.
    return error instanceof Error && 'code' in error && error.code === 'EPERM'
  }
}

/** Die lebenden Marken in `dir`, die früheste zuerst. Verwaiste (Prozess fort oder ohne Meldung) räumt sie weg. */
function liveClaims(dir) {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .flatMap((file) => {
      const path = join(dir, file)
      try {
        const claim = JSON.parse(readFileSync(path, 'utf8'))
        // Die Prozessnummer allein genügt nicht: Windows vergibt sie bald neu.
        if (isAlive(claim.pid) && Date.now() - statSync(path).mtimeMs < STALE_MS) return [{ ...claim, file }]
        rmSync(path, { force: true })
      } catch {
        // Gerade freigegeben oder gerade ersetzt: zählt beim nächsten Blick.
      }
      return []
    })
}

const LOCKED = new Set(['EPERM', 'EACCES', 'EBUSY'])

/**
 * Führt `change` aus und versucht es erneut, solange Windows die Datei sperrt: Ein anderer Befehl liest die Marke gerade,
 * oder ein Virenscanner prüft sie (gesehen bei sechs `check:fast` zugleich). Gibt zurück, ob es gelang.
 */
export async function whileLocked(change, { tries = 40, waitMs = 25 } = {}) {
  for (let left = tries; left > 0; left--) {
    try {
      change()
      return true
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && LOCKED.has(String(error.code)))) throw error
      await sleep(waitMs)
    }
  }
  return false
}

const queueDir = (env) => env['MINIMAP_WARTESCHLANGE_ORDNER'] || join(homedir(), '.minimap-dev', 'warteschlange')

/**
 * Wartet, bis für den Befehl `name` Platz ist, und hält seinen Anteil bis zum Ende dieses Prozesses oder bis zum Aufruf
 * der zurückgegebenen Funktion. Kindprozesse erben ihn über `MINIMAP_WARTESCHLANGE_ANTEIL` und warten nicht noch einmal.
 * Der Prozess darf nicht länger als `STALE_MS` am Stück blockieren, sonst gilt seine Marke als verwaist.
 */
export async function takeTurn(name, { env = process.env, need = NEEDS[name], pollMs = 1_000, beatMs = BEAT_MS } = {}) {
  if (!queues(env)) return () => {}
  const dir = queueDir(env)
  mkdirSync(dir, { recursive: true })
  const file = `${String(Date.now()).padStart(15, '0')}-${process.pid}-${randomBytes(4).toString('hex')}.json`
  const path = join(dir, file)
  // Erst vollständig schreiben, dann umbenennen: Niemand liest eine halbe Marke.
  const write = (claim) =>
    whileLocked(() => {
      writeFileSync(`${path}.neu`, JSON.stringify(claim))
      renameSync(`${path}.neu`, path)
    })
  const claim = { pid: process.pid, name, cwd: process.cwd(), gb: need.gb, cpu: need.cpu }
  // Ohne Marke lieber gleich laufen als die Prüfung scheitern lassen.
  if (!(await write(claim))) {
    console.error(`${name} läuft ohne Warteschlange: ${dir} ist gesperrt.`)
    return () => {}
  }
  const beat = setInterval(() => {
    try {
      utimesSync(path, new Date(), new Date())
    } catch (error) {
      // Nach einem Ruhezustand hat ein anderer die Marke weggeräumt. Eine gesperrte meldet sich beim nächsten Mal.
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') write(claim).catch(() => {})
    }
  }, beatMs)
  beat.unref()
  const release = () => {
    clearInterval(beat)
    try {
      rmSync(path, { force: true })
    } catch {
      // Gerade gelesen: Ohne Meldung und ohne Prozess gilt sie ohnehin nicht mehr.
    }
  }
  process.once('exit', release)
  // Wer im selben Augenblick mit früherem Namen kam, hat seine Marke jetzt geschrieben.
  await sleep(Math.min(200, pollMs))
  let told = ''
  for (;;) {
    const earlier = liveClaims(dir).filter((other) => other.file < file)
    if (fits(need, earlier, totalmem() / GB)) {
      claim.room = earlier[0]?.room ?? freemem() / GB
      await write(claim)
      break
    }
    const ahead = earlier.map((other) => `${other.name} in ${other.cwd} (Prozess ${other.pid})`).join('; ')
    if (ahead !== told) console.error(`${name} wartet auf: ${ahead}. Ohne Warten: MINIMAP_WARTESCHLANGE=aus`)
    told = ahead
    await sleep(pollMs)
  }
  if (told) console.error(`${name} startet.`)
  env['MINIMAP_WARTESCHLANGE_ANTEIL'] = file
  return () => {
    delete env['MINIMAP_WARTESCHLANGE_ANTEIL']
    release()
  }
}
