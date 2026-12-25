// Die eingecheckten Dokumente unter docs/ueberblick/: Roadmap, Themen und Wochenrückblicke. Reine Auswertung von Text.
import { frontmatterField, normalize, readList, scalar, splitMarkdown } from '../../src/shared/workflow/markdown.ts'

export const ORDNER = 'docs/ueberblick'
export const HORIZONTE = ['Jetzt', 'Danach', 'Später', 'Nicht'] as const
type Horizont = (typeof HORIZONTE)[number]

/**
 * Was zu einem Vorhaben gehört: ein Epic, ein Bereich unter `.scratch/`, ein Pull Request, alle Tickets (`alle`) oder
 * alle Bug-Tickets (`bugs`). `ohne:<bereich>` nimmt einen Bereich davon aus.
 */
export type Verweis =
  | { art: 'epic' | 'bereich' | 'ohne'; id: string }
  | { art: 'pr'; id: number }
  | { art: 'alle' | 'bugs' }

export interface Vorhaben {
  titel: string
  horizont: Horizont
  warum: string
  fertigWenn: string
  /** Der Tag der Entscheidung und das GitHub-Konto, das sie traf; leer heißt Vorschlag. */
  entschieden: string
  verweise: Verweis[]
}

export interface Thema {
  datei: string
  titel: string
  revision: string
  quellen: string[]
}

export interface Befund {
  datei: string
  /** `fehler` macht die Prüfung rot, `veraltet` bittet um Pflege. */
  art: 'fehler' | 'veraltet'
  text: string
}

function verweis(text: string): Verweis {
  if (text === 'alle' || text === 'bugs') return { art: text }
  const pr = /^#(\d+)$/.exec(text)
  if (pr) return { art: 'pr', id: Number(pr[1]) }
  const [, art, id] = /^(epic|ohne):(.+)$/.exec(text) ?? []
  return art && id ? { art: art === 'epic' ? 'epic' : 'ohne', id } : { art: 'bereich', id: text }
}

/** `**Label:** Wert` bis zum Ende des Absatzes. */
function feld(block: string, label: string): string {
  const treffer = new RegExp(
    `^\\*\\*${label}:\\*\\*[ \\t]*([\\s\\S]*?)(?=\\n\\s*\\n|\\n\\*\\*|$(?![\\s\\S]))`,
    'm'
  ).exec(block)
  return (treffer?.[1] ?? '').replace(/\s+/g, ' ').trim()
}

function abschnitte(text: string, ebene: string): { titel: string; block: string }[] {
  return text
    .split(new RegExp(`^${ebene} +`, 'm'))
    .slice(1)
    .map((teil) => ({ titel: (teil.split('\n', 1)[0] ?? '').trim(), block: teil.slice(teil.indexOf('\n') + 1) }))
}

/** `2026-12-24 · Luis85`: Tag und GitHub-Konto. */
function istEntscheidung(text: string): boolean {
  const tag = /^(\d{4}-\d{2}-\d{2}) · [\w-]+$/.exec(text)?.[1]
  return tag !== undefined && !Number.isNaN(Date.parse(tag))
}

function vorhabenAus(horizont: Horizont, { titel, block }: { titel: string; block: string }): Vorhaben {
  return {
    titel,
    horizont,
    warum: feld(block, 'Warum'),
    fertigWenn: feld(block, 'Fertig, wenn'),
    entschieden: feld(block, 'Entschieden'),
    verweise: feld(block, 'Gehört dazu')
      .split(',')
      .map((teil) => teil.replace(/`/g, '').trim())
      .filter(Boolean)
      .map(verweis)
  }
}

/** Die Vorhaben der Roadmap in ihrer Reihenfolge. Ein unbekannter Abschnitt zählt nicht; das meldet `roadmapBefunde`. */
export function leseRoadmap(markdown: string): Vorhaben[] {
  return abschnitte(splitMarkdown(normalize(markdown)).body, '##').flatMap(({ titel, block }) => {
    const horizont = HORIZONTE.find((name) => name === titel)
    return horizont ? abschnitte(block, '###').map((teil) => vorhabenAus(horizont, teil)) : []
  })
}

export function leseThema(datei: string, markdown: string): Thema {
  const { frontmatter } = splitMarkdown(normalize(markdown))
  const text = (key: string): string => {
    const wert = frontmatterField(frontmatter, key)
    return Array.isArray(wert) ? '' : scalar(wert)
  }
  return {
    datei,
    titel: text('title'),
    revision: text('revision'),
    quellen: readList(frontmatterField(frontmatter, 'sources'))
  }
}

/** Was es im Projekt gibt, für die Prüfung der Verweise. */
interface Bestand {
  epics: ReadonlySet<string>
  bereiche: ReadonlySet<string>
  gibtEs: (pfad: string) => boolean
}

function verweisFehler(v: Verweis, { epics, bereiche }: Bestand): string[] {
  if (v.art === 'epic') return epics.has(v.id) ? [] : [`unbekanntes Epic ${v.id}`]
  if (v.art === 'bereich' || v.art === 'ohne') return bereiche.has(v.id) ? [] : [`unbekannter Bereich ${v.id}`]
  return []
}

function vorhabenFehler({ titel, warum, fertigWenn, entschieden, horizont, verweise }: Vorhaben, bestand: Bestand) {
  const fehler: string[] = []
  if (!warum) fehler.push('ohne „Warum“')
  if (!fertigWenn && horizont !== 'Nicht') fehler.push('ohne „Fertig, wenn“')
  if (entschieden && !istEntscheidung(entschieden))
    fehler.push(`„Entschieden“ braucht Tag und Konto wie „2026-12-24 · name“: ${entschieden}`)
  fehler.push(...verweise.flatMap((v) => verweisFehler(v, bestand)))
  return fehler.map((text) => `${titel}: ${text}`)
}

export function roadmapBefunde(markdown: string, bestand: Bestand): Befund[] {
  const datei = `${ORDNER}/roadmap.md`
  const fremd = abschnitte(splitMarkdown(normalize(markdown)).body, '##')
    .filter(({ titel }) => !HORIZONTE.some((name) => name === titel))
    .map(({ titel }) => `unbekannter Abschnitt „${titel}“, erlaubt sind ${HORIZONTE.join(', ')}`)
  const fehler = leseRoadmap(markdown).flatMap((vorhaben) => vorhabenFehler(vorhaben, bestand))
  return [...fremd, ...fehler].map((text) => ({ datei, art: 'fehler', text }))
}

export function themaBefunde(thema: Thema, bestand: Bestand): Befund[] {
  const fehler: string[] = []
  if (!thema.titel) fehler.push('ohne `title`')
  if (!thema.revision) fehler.push('ohne `revision`')
  if (!thema.quellen.length) fehler.push('ohne `sources`')
  for (const quelle of thema.quellen) if (!bestand.gibtEs(quelle)) fehler.push(`Quelle fehlt: ${quelle}`)
  return fehler.map((text) => ({ datei: thema.datei, art: 'fehler', text }))
}

/** Eine Quelle ist eine Datei oder ein Ordner; geändert ist ein Ordner mit jeder Datei darin. */
export function geaenderteQuellen(thema: Thema, geaendert: ReadonlySet<string>): string[] {
  return thema.quellen.filter((quelle) => {
    const ordner = `${quelle.replace(/\/$/, '')}/`
    return [...geaendert].some((pfad) => pfad === quelle || pfad.startsWith(ordner))
  })
}
