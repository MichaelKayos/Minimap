// Der Befehl `npm run ueberblick` (projektkarte/10, 11) ohne Prozess und Ausgabe. Liest nur.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { changedSince } from '../diagrams/sources.mjs'
import {
  type Herkunft,
  befundText,
  danebenText,
  epicText,
  herkunftZeile,
  kurzText,
  neuText,
  roadmapText,
  wartetText
} from './ausgabe.ts'
import {
  type Befund,
  ORDNER,
  type Thema,
  geaenderteQuellen,
  leseRoadmap,
  leseThema,
  roadmapBefunde,
  themaBefunde
} from './dokumente.ts'
import {
  ausgecheckt,
  commitVor,
  hauptzweig,
  leseAngaben,
  leseBereiche,
  leseConfig,
  leseDokumente,
  leseMerges,
  leseOffene
} from './lesen.ts'
import { type Bestand, nachEpic, nachVorhaben, nebenDerRoadmap, wartet } from './stand.ts'
import { plusTage, tageDer, wocheVon } from './zeit.ts'

interface Ergebnis {
  out: string
  err: string
  exitCode: 0 | 1 | 2
}

const AUFRUF = `Aufruf: npm run ueberblick [-- <befehl>] [--json]
  (ohne)                       Roadmap und Epics mit ihrem Stand, Merges der letzten 14 Tage
  neu [--seit <Datum|Ref>]     jeder Merge seitdem, sonst der letzten 7 Tage
  neu --woche <2026-W52>       jeder Merge dieser Woche
  entscheidungen               was auf den Nutzer wartet
  kurz                         das Wichtigste in einer Zeile, Merges der letzten 7 Tage
  pruefen                      Fehler und Veraltetes in docs/ueberblick/ (Exit-Code 1 bei Fehlern)`

const TAGE = 14
const WOCHE = 7
const falsch = (text: string): Ergebnis => ({ out: '', err: `${text}\n\n${AUFRUF}`, exitCode: 2 })

interface Zeitraum {
  /** Commits für `git log`. */
  commits: string
  bis?: string
  titel: string
}

type Haupt = NonNullable<Awaited<ReturnType<typeof hauptzweig>>>

async function seitTag(root: string, { ref }: Haupt, tag: string): Promise<string> {
  const anfang = await commitVor(root, ref, tag)
  return anfang ? `${anfang}..${ref}` : ref
}

async function zeitraum(root: string, haupt: Haupt, seit?: string, woche?: string): Promise<Zeitraum | undefined> {
  if (woche) {
    const tage = tageDer(woche)
    return tage && { commits: await seitTag(root, haupt, tage.von), bis: tage.bis, titel: `Neu in ${woche}` }
  }
  if (!seit) return undefined
  const istTag = /^\d{4}-\d{2}-\d{2}$/.test(seit)
  if (istTag) return { commits: await seitTag(root, haupt, seit), titel: `Neu seit ${seit}` }
  return seit.startsWith('-') ? undefined : { commits: `${seit}..${haupt.ref}`, titel: `Neu seit ${seit}` }
}

/** Alles, was die Ansichten brauchen. `undefined`: Den Anfang des Zeitraums kennt Git nicht. */
async function leseBestand(root: string, { commits, bis }: Zeitraum): Promise<Bestand | undefined> {
  const config = await leseConfig(root)
  const [{ bereiche, tickets }, angaben, offen, { roadmap }] = await Promise.all([
    leseBereiche(root, config.root),
    leseAngaben(root),
    leseOffene(root, config.root),
    leseDokumente(root)
  ])
  const merges = await leseMerges(root, commits, config.root, angaben)
  if (!merges) return undefined
  return {
    config,
    bereiche,
    tickets,
    offen,
    merges: merges.filter(({ tag }) => !bis || tag <= bis),
    roadmap: leseRoadmap(roadmap ?? '')
  }
}

async function veraltet(root: string, thema: Thema): Promise<Befund[]> {
  if (!thema.revision) return []
  const seit = await changedSince(root, thema.revision)
  const befund = (text: string): Befund[] => [{ datei: thema.datei, art: 'veraltet', text }]
  if (seit.state !== 'known' || !seit.paths) return befund(`Revision ${thema.revision} ist hier unbekannt`)
  const quellen = geaenderteQuellen(thema, seit.paths)
  return quellen.length ? befund(`seit ${thema.revision} geändert: ${quellen.join(', ')}`) : []
}

/** Die letzte abgeschlossene Woche vor dem Stand von main, wenn sie keinen Rückblick hat. */
function fehlenderRueckblick(tag: string, dateien: readonly string[]): Befund[] {
  const datei = `${ORDNER}/wochen/${wocheVon(plusTage(tag, -7))}.md`
  return dateien.includes(datei) ? [] : [{ datei, art: 'veraltet', text: 'Rückblick auf die letzte Woche fehlt' }]
}

/** Was allein am Arbeitsordner hängt: Der Unit-Test verlangt, dass hier nichts steht. */
export async function dokumentFehler(root: string): Promise<Befund[]> {
  const config = await leseConfig(root)
  const [{ bereiche }, { roadmap, themen }] = await Promise.all([leseBereiche(root, config.root), leseDokumente(root)])
  const bestand = {
    epics: new Set(config.epics.map(({ id }) => id)),
    bereiche: new Set(bereiche.map(({ id }) => id)),
    gibtEs: (pfad: string) => existsSync(join(root, pfad))
  }
  if (roadmap === undefined) return [{ datei: `${ORDNER}/roadmap.md`, art: 'fehler', text: 'fehlt' }]
  const fehler = themen.flatMap(({ datei, inhalt }) => themaBefunde(leseThema(datei, inhalt), bestand))
  return [...roadmapBefunde(roadmap, bestand), ...fehler]
}

async function pruefe(root: string, haupt: Haupt, json: boolean): Promise<Ergebnis> {
  const [fehler, { themen, wochen }] = await Promise.all([dokumentFehler(root), leseDokumente(root)])
  const alt = await Promise.all(themen.map(({ datei, inhalt }) => veraltet(root, leseThema(datei, inhalt))))
  const rueckblick = fehlenderRueckblick(
    haupt.tag,
    wochen.map(({ datei }) => datei)
  )
  const befunde = [...fehler, ...alt.flat(), ...rueckblick]
  const { branch, fehlen } = await ausgecheckt(root, haupt.ref)
  const hinweis = fehlen ? [`Geprüft ist ${branch}; ${haupt.ref} ist weiter und kann mehr veralten lassen.`] : []
  const out = json ? JSON.stringify(befunde, null, 2) : [...befundText(befunde), ...hinweis].join('\n')
  return { out, err: '', exitCode: fehler.length ? 1 : 0 }
}

interface Ansicht {
  daten: unknown
  zeilen: string[]
}

function ansicht(befehl: string, bestand: Bestand, titel: string, von: string): Ansicht {
  if (befehl === 'entscheidungen') {
    const wartendes = wartet(bestand)
    return { daten: wartendes, zeilen: ['# Das wartet auf dich', ...wartetText(wartendes)] }
  }
  const daneben = nebenDerRoadmap(bestand)
  if (befehl === 'kurz') {
    const zeile = kurzText(bestand.roadmap, daneben, bestand.merges.length, wartet(bestand))
    return { daten: zeile, zeilen: [zeile] }
  }
  const epics = nachEpic(bestand)
  if (befehl === 'neu') return { daten: epics, zeilen: [`# ${titel}`, ...neuText(epics)] }
  const vorhaben = nachVorhaben(bestand)
  return {
    daten: { vorhaben, daneben, epics },
    zeilen: ['# Wo stehen wir?', ...roadmapText(vorhaben, von), ...danebenText(daneben, von), ...epicText(epics, von)]
  }
}

function lies(args: string[]) {
  try {
    const optionen = { seit: { type: 'string' }, woche: { type: 'string' }, json: { type: 'boolean' } } as const
    return parseArgs({ args, options: optionen, allowPositionals: true })
  } catch {
    return undefined
  }
}

interface Werte {
  seit?: string | undefined
  woche?: string | undefined
  json: boolean
}

/** Ab welchem Tag der Befehl zählt: die letzte Woche für `neu` und `kurz`, sonst zwei. */
const vonTag = (befehl: string, tag: string): string =>
  plusTage(tag, befehl === 'neu' || befehl === 'kurz' ? -WOCHE : -TAGE)

function ausgabe(befehl: string, herkunft: Herkunft, { daten, zeilen }: Ansicht, json: boolean): string {
  if (json) return JSON.stringify({ herkunft, daten }, null, 2)
  return [...zeilen, ...(befehl === 'kurz' ? [] : ['', herkunftZeile(herkunft)])].join('\n')
}

/** Liest den Bestand und zeigt ihn in der Ansicht von `befehl`. `seit` und `woche` gelten nur für `neu`. */
async function zeige(root: string, haupt: Haupt, befehl: string, werte: Werte): Promise<Ergebnis> {
  const von = vonTag(befehl, haupt.tag)
  const { seit, woche } = befehl === 'neu' ? werte : { seit: undefined, woche: undefined }
  const anfang = seit || von
  const raum = await zeitraum(root, haupt, anfang, woche)
  if (!raum) return falsch('Den Zeitraum verstehe ich nicht.')
  const bestand = await leseBestand(root, raum)
  if (!bestand) return { out: '', err: `Git kennt den Anfang nicht: ${woche ?? anfang}`, exitCode: 1 }
  const ordner = await ausgecheckt(root, haupt.ref)
  const herkunft: Herkunft = { ...haupt, github: bestand.offen !== undefined, ordner }
  return { out: ausgabe(befehl, herkunft, ansicht(befehl, bestand, raum.titel, von), werte.json), err: '', exitCode: 0 }
}

const BEFEHLE = ['stand', 'neu', 'entscheidungen', 'kurz', 'pruefen']

export async function ueberblick(args: string[], root: string): Promise<Ergebnis> {
  const gelesen = lies(args)
  const [befehl = 'stand', ...zuViel] = gelesen?.positionals ?? []
  if (!gelesen || zuViel.length || !BEFEHLE.includes(befehl)) return falsch('Das verstehe ich nicht.')
  const { seit, woche, json = false } = gelesen.values
  const haupt = await hauptzweig(root)
  if (!haupt) return { out: '', err: 'Hier gibt es kein Git-Repository mit Commits.', exitCode: 1 }
  if (befehl === 'pruefen') return pruefe(root, haupt, json)
  return zeige(root, haupt, befehl, { seit, woche, json })
}
