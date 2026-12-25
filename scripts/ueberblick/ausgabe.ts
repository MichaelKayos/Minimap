// Der Text des Kommandos als Markdown: lesbar im Terminal, im Chat und in einem Dokument.
import { type Befund, HORIZONTE, type Vorhaben } from './dokumente.ts'
import type { Daneben, Gruppe, Merge, OffenerPr, Rolle, VorhabenStand, Wartendes } from './stand.ts'

const zahl = (anzahl: number, einzahl: string, mehrzahl: string): string =>
  `${anzahl} ${anzahl === 1 ? einzahl : mehrzahl}`

function prZeile({ pr, titel, stufe, entwurf, labels }: OffenerPr): string {
  // Ein Entwurf ist vor dem Review der Normalfall; erst dort überrascht er.
  const zusatz = [stufe === 'in-review' && entwurf ? 'noch Entwurf' : '', labels.includes('blocked') ? 'blockiert' : '']
  return [`- #${pr} ${titel}`, stufe || 'ohne Stufe', ...zusatz.filter(Boolean)].join(' · ')
}

/** Spalten in Worten, die ohne das Board verständlich sind. */
const WORTE: Record<Exclude<Rolle, ''>, string> = {
  einordnen: 'nicht eingeordnet',
  klaeren: 'mit Rückfrage',
  bereit: 'bereit',
  bau: 'im Bau',
  abnahme: 'gebaut, nicht abgenommen',
  fertig: 'abgenommen'
}

const spaltenText = (spalten: Gruppe['spalten']): string =>
  spalten.map(({ titel, rolle, anzahl }) => `${anzahl} ${rolle ? WORTE[rolle] : titel}`).join(' · ') || 'keine Tickets'

/** Was nur der Nutzer tun kann. */
const AUFGABEN: Partial<Record<Rolle, string>> = {
  klaeren: 'mit Rückfrage',
  einordnen: 'einordnen',
  abnahme: 'abnehmen'
}

/** Die Tickets eines Vorhabens: erst, was beim Nutzer liegt, dann der Rest. Jede Zahl steht nur einmal da. */
function ticketZeilen(spalten: Gruppe['spalten']): string[] {
  const beimNutzer = spalten.flatMap(({ rolle, anzahl }) => (AUFGABEN[rolle] ? [`${anzahl} ${AUFGABEN[rolle]}`] : []))
  const rest = spalten.filter(({ rolle }) => !AUFGABEN[rolle])
  return [
    ...(beimNutzer.length ? [`- Bei dir: ${beimNutzer.join(' · ')}`] : []),
    ...(rest.length ? [`- Übrige Tickets: ${spaltenText(rest)}`] : [])
  ]
}

const absatz = (titel: string, zeilen: string[]): string[] => (zeilen.length ? ['', titel, '', ...zeilen] : [])

/** Woher die Zahlen stammen: ohne diese Zeile ist ein Stand wertlos. */
export interface Herkunft {
  ref: string
  commit: string
  tag: string
  github: boolean
  /** Der ausgecheckte Stand, aus dem Tickets und Roadmap kommen, und wie viele Commits ihm zu `ref` fehlen. */
  ordner: { branch: string; fehlen: number }
}

export const herkunftZeile = ({ ref, commit, tag, github, ordner }: Herkunft): string =>
  [
    `Stand: Merges aus ${ref} ${commit} vom ${tag}.`,
    `Tickets und Roadmap aus ${ordner.branch}${ordner.fehlen ? `, dem ${zahl(ordner.fehlen, 'Commit', 'Commits')} von ${ref} fehlen` : ''}.`,
    github ? 'Offene Pull Requests von GitHub.' : 'GitHub nicht erreichbar: offene Pull Requests fehlen.'
  ].join(' ')

function vorhabenText({ vorhaben, merges, ohneAngabe, offen, spalten }: VorhabenStand, von: string): string[] {
  const { titel, warum, fertigWenn, entschieden } = vorhaben
  return [
    '',
    `### ${titel}${entschieden ? '' : ' (Vorschlag)'}`,
    '',
    warum,
    ...(fertigWenn ? ['', `Fertig, wenn: ${fertigWenn}`] : []),
    '',
    `- Seit ${von} gemergt: ${merges.length}${ohneAngabe ? ` (dazu ${ohneAngabe} in seinen Bereichen ohne Angabe)` : ''}, offen: ${offen.length}`,
    ...ticketZeilen(spalten),
    ...offen.map(prZeile)
  ]
}

export function roadmapText(staende: readonly VorhabenStand[], von: string): string[] {
  if (!staende.length) return ['', 'Es gibt noch keine Roadmap (docs/ueberblick/roadmap.md).']
  return HORIZONTE.flatMap((horizont) => {
    const eigene = staende.filter(({ vorhaben }) => vorhaben.horizont === horizont)
    if (!eigene.length) return []
    if (horizont !== 'Nicht') return ['', `## ${horizont}`, ...eigene.flatMap((stand) => vorhabenText(stand, von))]
    return ['', '## Nicht', '', ...eigene.map(({ vorhaben }) => `- ${vorhaben.titel}: ${vorhaben.warum}`)]
  })
}

/** Arbeit ohne Vorhaben: sichtbar, nicht verboten. */
export function danebenText({ merges, offen, ohneAngabe }: Daneben, von: string): string[] {
  if (!merges.length && !offen.length) return []
  const zeilen = [`- Seit ${von} gemergt: ${merges.length}, offen: ${offen.length}`]
  if (ohneAngabe) zeilen.push(`- ${ohneAngabe} dieser ${merges.length + offen.length} sagen nichts über ein Vorhaben`)
  return ['', '## Neben der Roadmap', '', ...zeilen]
}

/** Der Überblick in einer Zeile, für Skills, die ihn nebenbei zeigen. */
export function kurzText(roadmap: readonly Vorhaben[], daneben: Daneben, gemergt: number, wartendes: Wartendes) {
  const jetzt = roadmap.filter(({ horizont }) => horizont === 'Jetzt').map(({ titel }) => titel)
  const abnahme = wartendes.abnahme.reduce((bisher, { anzahl }) => bisher + anzahl, 0)
  return [
    `Jetzt: ${jetzt.join(', ') || 'nichts'}`,
    `letzte 7 Tage: ${zahl(gemergt, 'Merge', 'Merges')}, davon ${daneben.merges.length} ohne Vorhaben`,
    `warten auf Abnahme: ${zahl(abnahme, 'Ticket', 'Tickets')}`
  ].join(' · ')
}

export function epicText(gruppen: readonly Gruppe[], von: string): string[] {
  const zeilen = gruppen.map(
    ({ titel, merges, offen, spalten }) => `| ${titel} | ${merges.length} | ${offen.length} | ${spaltenText(spalten)} |`
  )
  return [
    '',
    '## Epics',
    '',
    `| Epic | Gemergt seit ${von} | Offen | Tickets |`,
    '| --- | --- | --- | --- |',
    ...zeilen
  ]
}

/** So viel sagt eine Zeile zu einem Merge; `--json` nennt den ganzen Absatz. */
const KURZ = 180

/** Der erste Satz, hart gekürzt, wenn er zu lang ist. */
function kurz(text: string): string {
  const satz = /^.*?[.!?](?=\s+\p{Lu}|$)/u.exec(text)?.[0] ?? text
  return satz.length > KURZ ? `${satz.slice(0, KURZ).replace(/\s+\S*$/, '')} …` : satz
}

const mergeZeile = ({ pr, titel, tag, nurDoku, worum }: Merge): string =>
  `- **${titel}** (#${pr}, ${tag}${nurDoku ? ', nur Doku' : ''})${worum && `: ${kurz(worum)}`}`

export function neuText(gruppen: readonly Gruppe[]): string[] {
  const zeilen = gruppen.flatMap(({ titel, merges }) =>
    absatz(`## ${titel} (${merges.length})`, merges.map(mergeZeile))
  )
  return zeilen.length ? zeilen : ['', 'Nichts gemergt.']
}

/** So viele Stapel nennt die Ausgabe einzeln; `--json` nennt alle. */
const STAPEL = 5

function abnahmeZeilen(abnahme: Wartendes['abnahme']): string[] {
  const summe = abnahme.reduce((bisher, { anzahl }) => bisher + anzahl, 0)
  const groesste = abnahme.slice(0, STAPEL).map(({ bereich, anzahl }) => `${bereich} ${anzahl}`)
  return summe
    ? [
        `${zahl(summe, 'Ticket', 'Tickets')} in ${zahl(abnahme.length, 'Bereich', 'Bereichen')}, am meisten: ${groesste.join(', ')}.`
      ]
    : []
}

export function wartetText(wartendes: Wartendes): string[] {
  const { vorschlaege, imReview, blockiert, rueckfragen, weitereRueckfragen, einordnen, abnahme } = wartendes
  const offene = vorschlaege.filter(({ horizont }) => horizont !== 'Nicht')
  const ausschluesse = vorschlaege.length - offene.length
  const zeilen = [
    ...absatz('## Gebaut, wartet auf Abnahme', abnahmeZeilen(abnahme)),
    ...absatz('## Nicht eingeordnet', einordnen ? [`${zahl(einordnen, 'Ticket', 'Tickets')}.`] : []),
    ...absatz(
      '## Vorhaben ohne deine Entscheidung',
      offene.map(({ titel, horizont }) => `- ${titel} · ${horizont}`)
    ),
    ...(ausschluesse ? ['', `Dazu unter „Nicht“: ${ausschluesse}.`] : []),
    ...absatz(
      '## Rückfragen zu „Jetzt“',
      rueckfragen.map(({ title, path }) => `- ${title} · ${path}`)
    ),
    ...(weitereRueckfragen ? ['', `Rückfragen in anderen Bereichen: ${weitereRueckfragen}.`] : []),
    ...absatz('## Im Review', imReview.map(prZeile)),
    ...absatz('## Blockiert', blockiert.map(prZeile))
  ]
  return zeilen.length ? zeilen : ['', 'Nichts wartet auf dich.']
}

export function befundText(befunde: readonly Befund[]): string[] {
  if (!befunde.length) return ['Alle Dokumente sind gültig und aktuell.']
  return befunde.map(({ datei, art, text }) => `${art === 'fehler' ? 'Fehler' : 'Veraltet'} · ${datei} · ${text}`)
}
