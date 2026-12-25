/**
 * Änderungen an `lauf.json`, als Tabelle: je Befehl die Felder mit Option, Name in der Datei und Wort für die Meldung.
 * Geändert wird das rohe JSON, damit Reihenfolge und unbekannte Felder bleiben. Ob das Ergebnis gültig ist, prüft erst
 * das Schreiben, für die Kommandozeile und für JSON von der Eingabe gleich.
 */
import { asObject, isRecord } from '../../src/shared/util/as-object.ts'
import { Refusal } from './dateien.ts'
import { safePath, safeRef } from './git.ts'
import { parseJson } from './json.ts'
import { questionId } from './fragen.ts'
import { FINDING_STATES, PACES, SEVERITIES } from './schema.ts'

type Raw = Record<string, unknown>
export interface Field {
  /** Name in der Datei. */
  key: string
  label: string
  /** `json` nimmt ein Objekt oder eine Liste ganz, `merge` ergänzt das Objekt, das schon da ist. */
  type?: 'number' | 'list' | 'flag' | 'json' | 'merge' | 'branch' | 'path'
  /** Die Wörter, die es gibt. */
  oneOf?: readonly string[]
  /** Wie der Wert aussieht, wenn die Art allein es nicht sagt. */
  example?: string
}
type Fields = Readonly<Record<string, Field>>

export interface Change {
  usage: string
  what: string
  fields: Fields
  /** Ändert `raw` nach `item` und sagt in einer Zeile, was sich änderte. */
  apply(raw: Raw, item: unknown, now: string, places?: Places): string
}
/** Die Meilensteine eines Strangs, wie sie vor dem Aufruf standen: Ihre Nummern rutschen während des Aufrufs nicht. */
type Places = Map<unknown, unknown[]>

const LAST_RECENT = 6

/** `88,20` und `1.118,40` sind im Deutschen Zahlen, für JavaScript nicht. */
function numberFrom(option: string, value: unknown): number {
  const text = typeof value === 'string' ? value.trim() : value
  const german = typeof text === 'string' && /^\d+(?:\.\d{3})*,\d+$/.test(text)
  const read = german ? Number(text.replaceAll('.', '').replace(',', '.')) : text === '' ? NaN : Number(text)
  if ((typeof value === 'string' || typeof value === 'number') && !Number.isNaN(read)) return read
  throw new Refusal(`${option}: erwartet eine Zahl`)
}

function listFrom(option: string, key: string, value: unknown): unknown[] {
  const items = typeof value === 'string' ? [value] : value
  if (!Array.isArray(items)) throw new Refusal(`${option}: erwartet eine Liste`)
  // Tickets haben kein Komma im Namen, Sätze schon.
  if (key === 'tickets')
    return items.flatMap((one) => (typeof one === 'string' ? one.split(/[\s,]+/).filter(Boolean) : [one]))
  return items.filter((one) => one !== '')
}

function jsonFrom(option: string, value: unknown): unknown {
  const read = typeof value === 'string' ? parseJson(value) : { value }
  if (read.problem !== undefined || typeof read.value !== 'object') throw new Refusal(`${option}: erwartet JSON`)
  return read.value
}

function mergedJson(option: string, value: unknown, before: unknown): unknown {
  const parts = Object.entries({ ...asObject(before), ...asObject(jsonFrom(option, value)) })
  return Object.fromEntries(parts.filter(([, part]) => !empty(part)))
}

/** Ein Name, den Git nicht annimmt, fiele sonst erst beim Lesen auf, als fehlende Datei. */
function gitName(option: string, value: unknown, allowed: (name: string) => boolean): string {
  const name = String(value)
  if (allowed(name)) return name
  throw new Refusal(`${option}: „${name}“ ist als Name in Git nicht erlaubt`)
}

function converted(option: string, { key, type, oneOf }: Field, value: unknown, before: unknown): unknown {
  if (oneOf && !oneOf.some((word) => word === value)) throw new Refusal(`${option}: möglich sind ${oneOf.join(', ')}`)
  if (type === 'number') return numberFrom(option, value)
  if (type === 'list') return listFrom(option, key, value)
  if (type === 'json') return jsonFrom(option, value)
  if (type === 'merge') return mergedJson(option, value, before)
  if (type === 'branch') return gitName(option, value, safeRef)
  if (type === 'path') return gitName(option, String(value).replaceAll('\\', '/'), safePath)
  return value
}

/** Was der Aufrufer außer den Feldern nennen darf. */
const CONTROL = new Set(['id', 'entfernen', 'zuerst', 'nach'])
const empty = (value: unknown): boolean =>
  value === null || value === undefined || (typeof value === 'string' && !value.trim())

function fieldFor(fields: Fields, option: string): Field {
  const field =
    (Object.hasOwn(fields, option) ? fields[option] : undefined) ??
    Object.values(fields).find(({ key }) => key === option)
  if (field) return field
  throw new Refusal(`„${option}“ gibt es hier nicht. Möglich: ${Object.keys(fields).join(', ')}`)
}

/** Setzt die Felder; ein leerer Wert nimmt eines heraus. Die Antwort nennt, was sich wirklich änderte. */
function assign(target: Raw, fields: Fields, item: Raw): string[] {
  return Object.entries(item)
    .filter(([option]) => !CONTROL.has(option))
    .flatMap(([option, value]) => {
      const field = fieldFor(fields, option)
      const { key, label, type } = field
      const before = target[key]
      const after = empty(value) ? undefined : converted(option, field, value, before)
      if (JSON.stringify(before) === JSON.stringify(after)) return []
      if (after === undefined) delete target[key]
      else target[key] = after
      return [type === 'number' ? `${label} ${before ?? 'leer'} → ${after ?? 'leer'}` : label]
    })
}

function listIn(holder: Raw, key: string): unknown[] {
  if (Array.isArray(holder[key])) return holder[key]
  const list: unknown[] = []
  holder[key] = list
  return list
}

const sentence = (subject: string, done: string, changed: readonly string[]): string =>
  changed.length ? `${subject} ${done}: ${changed.join(', ')}.` : `${subject} unverändert.`

interface Place {
  list: unknown[]
  /** Platz des Eintrags, -1, wenn es ihn noch nicht gibt. */
  at: number
  /** Findet einen anderen Eintrag für `nach`. */
  find: (name: string) => number
  /** Womit ein neuer Eintrag beginnt. */
  fresh: Raw
  subject: string
}

/** Der Eintrag, hinter dem `target` stehen soll. */
function anchorOf({ list, find }: Place, target: Raw, name: string): unknown {
  const anchor = list[find(name)]
  if (!anchor) throw new Refusal(`nach: „${name}“ gibt es nicht.`)
  if (anchor === target) throw new Refusal('nach: Ein Eintrag kann nicht hinter sich selbst stehen.')
  return anchor
}

/** Stellt den Eintrag nach vorn oder hinter einen anderen und sagt es; `undefined`, wenn er dort schon steht. */
function move(place: Place, target: Raw, { zuerst, nach }: Raw): string | undefined {
  if (!zuerst && empty(nach)) return undefined
  const { list } = place
  const anchor = zuerst ? undefined : anchorOf(place, target, String(nach))
  const from = list.indexOf(target)
  list.splice(from, 1)
  const to = anchor ? list.indexOf(anchor) + 1 : 0
  list.splice(to, 0, target)
  if (to === from) return undefined
  return anchor ? `steht jetzt hinter „${String(nach)}“` : 'steht jetzt vorn'
}

/** Legt einen Eintrag einer Liste an, ändert, verschiebt oder entfernt ihn. */
function change(
  place: Place,
  fields: Fields,
  item: Raw,
  also: (target: Raw, changed: readonly string[]) => string[] = () => []
): string {
  const { list, at, fresh, subject } = place
  const known = at >= 0
  if (item['entfernen']) {
    if (!known) throw new Refusal(`${subject} gibt es nicht.`)
    list.splice(at, 1)
    return `${subject} entfernt.`
  }
  const target = known ? asObject(list[at]) : fresh
  const assigned = assign(target, fields, item)
  const changed = [...assigned, ...also(target, assigned)]
  if (!known) list.push(target)
  const moved = move(place, target, item)
  return sentence(subject, known ? 'geändert' : 'angelegt', moved ? [...changed, moved] : changed)
}

/** Alles andere als ein Objekt verschwände sonst wortlos. */
function objectFor(command: string, item: unknown): Raw {
  if (isRecord(item)) return item
  throw new Refusal(`${command}: erwartet ein Objekt wie {"${command === 'kurz' ? 'schlagzeile' : 'titel'}": …}`)
}

function idOf(item: Raw, command: string): string {
  const id = item['id']
  if (typeof id === 'string' && id.trim()) return id.trim()
  throw new Refusal(`${command}: Die Kennung (id) fehlt.`)
}

const NO_PACKAGE = 'ohne Paket'
const packageName = (pack: unknown): string => (empty(pack) ? NO_PACKAGE : String(pack))

/** Die Stelle des Befunds in genau diesem Paket. Nennt der Befehl keins oder hat der einzige noch keins, ist er gemeint. */
function inPackage(same: readonly { at: number; pack: string }[], wanted: string): number {
  const [only] = same
  const loose = same.length === 1 && [wanted, only?.pack].includes(NO_PACKAGE)
  return (loose ? only : same.find(({ pack }) => pack === wanted))?.at ?? -1
}

/**
 * Welcher Befund gemeint ist. Dieselbe Kennung in zwei Paketen sind zwei Befunde: Träfe der Befehl dann einfach den ersten,
 * überschriebe er einen anderen offenen. Ein anderes Paket als das, was dasteht, legt darum einen neuen an.
 */
function findingAt(list: readonly unknown[], id: string, item: Raw): number {
  const same = list
    .map(asObject)
    .flatMap((one, at) => (one['id'] === id ? [{ at, pack: packageName(one['package']) }] : []))
    // Zweimal im selben Paket zählt der erste.
    .filter(({ pack }, at, all) => all.findIndex((one) => one.pack === pack) === at)
  const at = inPackage(same, packageName(item['paket'] ?? item['package']))
  if (at < 0 && same.length > 1)
    throw new Refusal(
      `befund: „${id}“ steht mehrfach da (${same.map(({ pack }) => pack).join(', ')}). Nenne mit paket, welcher gemeint ist.`
    )
  return at
}

/** Ein Befehl für die Einträge einer Liste, gefunden nach ihrer Kennung. */
const listChange = (
  command: string,
  word: string,
  key: string,
  what: string,
  fields: Fields,
  /** Was die neuen Angaben am Eintrag sonst noch ändern, und wie die Meldung es nennt. */
  also: (target: Raw, more: { item: Raw; changed: readonly string[]; now: string }) => string[] = () => []
): Change => ({
  usage: `${command} <id>`,
  what,
  fields,
  apply(raw, item, now) {
    const values = objectFor(command, item)
    const asId = (id: string): string => (key === 'questions' ? questionId({ id }) : id)
    const id = asId(idOf(values, command))
    const list = listIn(raw, key)
    const find = (name: string): number =>
      list.findIndex((one) => isRecord(one) && (key === 'questions' ? questionId(one) : one['id']) === asId(name))
    const at = key === 'findings' ? findingAt(list, id, values) : find(id)
    const place = { list, at, find, fresh: { id }, subject: `${word} „${id}“` }
    return change(place, fields, values, (target, changed) => also(target, { item: values, changed, now }))
  }
})

const isNumber = (name: string): boolean => /^\d+$/.test(name)
/** Eine Kennung oder die Nummer ab 1. */
const placeOf = (list: readonly unknown[], name: string): number => {
  const byId = list.findIndex((one) => asObject(one)['id'] === name)
  return byId < 0 && isNumber(name) && Number(name) <= list.length ? Number(name) - 1 : byId
}

/** Woraus `zaehlen` rechnet, an einem Strang wie an einem Meilenstein. */
const COUNTED = {
  tickets: { key: 'tickets', label: 'Tickets', type: 'list', example: 'kasse/04,kasse/05' },
  stand: { key: 'stand', label: 'eigener Stand-Branch', type: 'branch' }
} satisfies Fields

const MILESTONE = {
  titel: { key: 'title', label: 'Titel' },
  gesamt: { key: 'total', label: 'gesamt', type: 'number' },
  gebaut: { key: 'built', label: 'gebaut', type: 'number' },
  belegt: { key: 'proven', label: 'belegt', type: 'number' },
  uebertragen: { key: 'delivered', label: 'im Hauptprojekt', type: 'number' },
  ...COUNTED
} satisfies Fields
const milestoneName = (id: string): string => `Meilenstein „${id}“`

/** Setzt gezählte Zahlen an genau diesem Meilenstein; `id` ist nur sein Name in der Meldung. */
export const setCounts = (target: unknown, id: string, counts: Raw): string =>
  sentence(milestoneName(id), 'geändert', assign(asObject(target), MILESTONE, counts))

/** Den Strang und den Namen des Meilensteins darin, aus `<strang>/<nummer oder id>`. */
function strandAt(raw: Raw, id: string): { strand: Raw; strandName: string; name: string } {
  const slash = id.lastIndexOf('/')
  const [strandName, name] = [id.slice(0, Math.max(slash, 0)), id.slice(slash + 1)]
  const strands = listIn(raw, 'strands')
  const strand = strands[placeOf(strands, strandName)]
  if (isRecord(strand)) return { strand, strandName, name }
  throw new Refusal(`Den Strang „${strandName}“ gibt es nicht. Aufruf: ${milestone.usage}`)
}

/** Der Meilenstein mit diesem Namen in der Liste vor dem Aufruf, oder keiner, wenn er neu angelegt werden darf. */
function milestoneIn(before: readonly unknown[], list: readonly unknown[], strandName: string, name: string): unknown {
  const held = before[placeOf(before, name)]
  const subject = milestoneName(`${strandName}/${name}`)
  if (!held && isNumber(name) && Number(name) !== before.length + 1)
    throw new Refusal(`${subject} gibt es nicht. Der nächste freie ist ${strandName}/${before.length + 1}.`)
  if (held && !list.includes(held)) throw new Refusal(`${subject} ist schon entfernt.`)
  return held
}

const milestone: Change = {
  usage: 'meilenstein <strang>/<nummer oder id>',
  what: 'Meilenstein eines Strangs anlegen, umbenennen oder mit Zahlen versehen; mit Tickets rechnet „zaehlen“ die Zahlen',
  fields: MILESTONE,
  apply(raw, item, _now, places: Places = new Map()) {
    const values = objectFor('meilenstein', item)
    const id = idOf(values, 'meilenstein')
    const { strand, strandName, name } = strandAt(raw, id)
    const list = listIn(strand, 'milestones')
    const before = places.get(strand) ?? [...list]
    places.set(strand, before)
    const held = milestoneIn(before, list, strandName, name)
    const fresh = isNumber(name) ? {} : { id: name }
    const find = (other: string): number =>
      list.indexOf(before[placeOf(before, other.slice(other.lastIndexOf('/') + 1))])
    const place = { list, at: held ? list.indexOf(held) : -1, find, fresh, subject: milestoneName(id) }
    const line = change(place, MILESTONE, values)
    if (!held) before.push(fresh)
    return line
  }
}

/** Ein Befehl für ein einzelnes Objekt: das Vorhaben selbst, die Kurzfassung, die Kosten. */
const partChange = (
  command: string,
  usage: string,
  what: string,
  subject: string,
  fields: Fields,
  target: (raw: Raw, now: string, item: Raw) => Raw
): Change => ({
  usage,
  what,
  fields,
  apply(raw, item, now) {
    const values = objectFor(command, item)
    const stray = Object.keys(values).find((option) => CONTROL.has(option))
    if (stray) fieldFor(fields, stray)
    return sentence(subject, 'geändert', assign(target(raw, now, values), fields, values))
  }
})

function part(raw: Raw, key: string): Raw {
  const held = raw[key]
  if (isRecord(held)) return held
  const fresh: Raw = {}
  raw[key] = fresh
  return fresh
}

/** Was ein Fachbereich ohne Branch hier über sich sagt; mit Branch steht es in seiner eigenen Datei. */
const OWN: Fields = {
  zustand: { key: 'state', label: 'Zustand' },
  tut: { key: 'doing', label: 'was er tut' },
  sitzung: { key: 'session', label: 'Sitzung' },
  pakete: { key: 'packages', label: 'Pakete', type: 'json' },
  befunde: { key: 'findings', label: 'Befunde', type: 'json' },
  fragen: { key: 'questions', label: 'Fragen', type: 'json' },
  fortschritt: { key: 'progress', label: 'Fortschritt', type: 'json' }
}

/** Eigene Angaben eines Fachbereichs ohne Branch gelten ab jetzt. */
function stampOwn(target: Raw, { item, now }: { item: Raw; now: string }): string[] {
  const own = Object.entries(OWN).find(([option, { key }]) => !empty(item[option] ?? item[key]))
  if (target['branch'] && own)
    throw new Refusal(
      `fachbereich: „${own[0]}“ gehört in die Laufdatei von „${String(target['id'])}“, hier zählt es nicht.`
    )
  if (!target['branch']) target['updated'] = now
  return []
}

/** Ob der Aufruf dem Feld einen Wert gibt, unter dem Namen seiner Option oder dem in der Datei. */
const isGiven = (item: Raw, option: 'antwort' | 'wortlaut'): boolean =>
  !empty(item[option] ?? item[QUESTION[option].key])

/** Ob die Frage jetzt anders lautet, ohne dass der Aufruf sie gleich beantwortet. */
const isReworded = (item: Raw, changed: readonly string[]): boolean =>
  changed.includes(QUESTION.text.label) && !isGiven(item, 'antwort')

/**
 * Eine Antwort gilt nur für den Wortlaut, zu dem sie gegeben wurde. Mit ihr geht der Wortlaut des Fachbereichs, auch wenn
 * der Aufruf sie selbst leert: Über ihn erbte die neue Frage sonst die alte Antwort aus dessen Datei. Eine Frage, die hier
 * nie eine Antwort hatte, behält ihn; hat nur der Fachbereich eine, meldet es `fragen.ts`.
 */
function dropOldAnswer(target: Raw, { item, changed }: { item: Raw; changed: readonly string[] }): string[] {
  const { antwort, wortlaut } = QUESTION
  const cleared = changed.includes(antwort.label)
  if (!isReworded(item, changed) || !(cleared || target[antwort.key])) return []
  const dropsWording = !!target[wortlaut.key] && !isGiven(item, 'wortlaut')
  const dropped = [...(cleared ? [] : ['alte Antwort']), ...(dropsWording ? ['Wortlaut des Fachbereichs'] : [])]
  delete target[antwort.key]
  if (dropsWording) delete target[wortlaut.key]
  return dropped.length ? [`${dropped.join(' und ')} entfernt`] : []
}

const QUESTION = {
  text: { key: 'text', label: 'Text' },
  kurz: { key: 'short', label: 'Kurzform' },
  empfehlung: { key: 'recommendation', label: 'Empfehlung' },
  warum: { key: 'why', label: 'Warum' },
  'haelt-auf': { key: 'blocks', label: 'Hält auf' },
  antwort: { key: 'answer', label: 'Antwort' },
  wortlaut: { key: 'asks', label: 'Wortlaut des Fachbereichs' }
} satisfies Fields

/** Jeder Befehl, der `lauf.json` ändert, in der Reihenfolge, in der `aendern` sie anwendet. */
export const CHANGES: Readonly<Record<string, Change>> = {
  vorhaben: partChange(
    'vorhaben',
    'vorhaben',
    'Titel, Ziel, Adresse der Seite, Branches, Tempo und Grenzen des Vorhabens',
    'Vorhaben',
    {
      titel: { key: 'title', label: 'Titel' },
      ziel: { key: 'goal', label: 'Ziel' },
      seite: { key: 'page', label: 'Adresse der Seite' },
      stand: { key: 'stand', label: 'Stand-Branch', type: 'branch' },
      haupt: { key: 'main', label: 'Haupt-Branch', type: 'branch' },
      tempo: { key: 'pace', label: 'Tempo', oneOf: PACES },
      'veraltet-nach': { key: 'staleHours', label: 'Stunden bis zur Warnung vor altem Stand', type: 'number' },
      ungeprueft: { key: 'maxUnreviewed', label: 'so viele Pakete dürfen auf Prüfung warten', type: 'number' }
    },
    (raw) => raw
  ),
  kurz: partChange(
    'kurz',
    'kurz',
    'Kurzfassung: Schlagzeile, wo wir stehen, wo es hakt; gilt ab jetzt als aktuell',
    'Kurzfassung',
    {
      schlagzeile: { key: 'headline', label: 'Schlagzeile' },
      wo: { key: 'where', label: 'wo wir stehen', type: 'list' },
      hakt: { key: 'stuck', label: 'wo es hakt', type: 'list' }
    },
    (raw, now, item) => Object.assign(part(raw, 'summary'), Object.keys(item).length ? { updated: now } : {})
  ),
  frage: listChange(
    'frage',
    'Frage',
    'questions',
    'Frage an den Nutzer anlegen, ändern, beantworten oder entfernen',
    QUESTION,
    dropOldAnswer
  ),
  strang: listChange('strang', 'Strang', 'strands', 'Strang des Vorhabens anlegen, umbenennen oder entfernen', {
    titel: { key: 'title', label: 'Titel' },
    nutzen: { key: 'benefit', label: 'Nutzen' },
    ...COUNTED,
    metriken: {
      key: 'metrics',
      label: 'Metriken',
      type: 'merge',
      example:
        '{"next":"…"}; ohne Tickets auch {"ready":3,"yours":1,"criteria":{"done":4,"total":90},"areas":[{"title":"…","total":5,"built":1}]}'
    }
  }),
  meilenstein: milestone,
  fachbereich: listChange(
    'fachbereich',
    'Fachbereich',
    'departments',
    'Fachbereich anlegen: mit Branch und Laufdatei oder mit eigenen Angaben',
    {
      titel: { key: 'title', label: 'Titel' },
      branch: { key: 'branch', label: 'Branch', type: 'branch' },
      datei: { key: 'file', label: 'Laufdatei', type: 'path' },
      ...OWN
    },
    stampOwn
  ),
  paket: listChange('paket', 'Paket', 'packages', 'Paket anlegen, ändern oder entfernen', {
    titel: { key: 'title', label: 'Titel' },
    nutzen: { key: 'benefit', label: 'Nutzen' },
    begonnen: { key: 'started', label: 'begonnen', type: 'flag' },
    commit: { key: 'commit', label: 'Commit' },
    tickets: { key: 'tickets', label: 'Tickets', type: 'list', example: 'kasse/04,kasse/05' },
    pruefung: { key: 'review', label: 'Prüfung', type: 'json', example: '{"verdict":"frei","commit":"…"}' },
    freigabe: {
      key: 'release',
      label: 'Freigabe',
      type: 'json',
      example: '{"commit":"…","product":"frei","ux":"frei","architecture":"frei"}'
    },
    uebertragen: { key: 'delivered', label: 'übertragener Commit' }
  }),
  befund: listChange('befund', 'Befund', 'findings', 'Befund, den kein Fachbereich führt, anlegen oder schließen', {
    titel: { key: 'title', label: 'Titel' },
    paket: { key: 'package', label: 'Paket' },
    schwere: { key: 'severity', label: 'Schwere', oneOf: SEVERITIES },
    wer: { key: 'owner', label: 'zuständiger Fachbereich' },
    zustand: { key: 'state', label: 'Zustand', oneOf: FINDING_STATES }
  }),
  geschafft: {
    usage: 'geschafft "<satz>" …',
    what: `Zuletzt geschafft: neue Sätze stehen vorn, die neuesten ${LAST_RECENT} bleiben`,
    fields: {},
    apply(raw, item) {
      const said = Array.isArray(item) ? item : [item]
      const added = said.filter((one) => typeof one === 'string' && one.trim())
      if (!added.length) throw new Refusal('geschafft: Es fehlt ein Satz.')
      if (added.length < said.length) throw new Refusal('geschafft: erwartet nur Sätze')
      const kept = listIn(raw, 'recent').filter((one) => !added.includes(one))
      raw['recent'] = [...added, ...kept].slice(0, LAST_RECENT)
      return `Zuletzt geschafft: ${added.length} vorn angefügt.`
    }
  },
  kosten: partChange(
    'kosten',
    'kosten <usd>',
    'Verbrauch bisher in US-Dollar',
    'Kosten',
    { usd: { key: 'usd', label: 'USD', type: 'number' }, hinweis: { key: 'note', label: 'Hinweis' } },
    (raw) => part(raw, 'cost')
  )
}

/** Mehrere Änderungen auf einmal: `{ "kurz": {…}, "frage": [{ "id": …, … }], "geschafft": ["…"] }`. */
export function applyAll(raw: Raw, changes: unknown, now: string): string[] {
  if (!isRecord(changes)) throw new Refusal('Erwartet ein JSON-Objekt mit Befehlen als Feldern, etwa {"kurz": {…}}.')
  const unknown = Object.keys(changes).find((name) => !Object.hasOwn(CHANGES, name))
  if (unknown) throw new Refusal(`„${unknown}“ gibt es hier nicht. Möglich: ${Object.keys(CHANGES).join(', ')}`)
  return Object.entries(CHANGES).flatMap(([name, { apply }]) => {
    if (!Object.hasOwn(changes, name)) return []
    const value = changes[name]
    const items = Array.isArray(value) && name !== 'geschafft' ? value : [value]
    const places: Places = new Map()
    // Wie in der Kommandozeile genügt für die Kosten die Zahl.
    return items.map((item) => apply(raw, name === 'kosten' && !isRecord(item) ? { usd: item } : item, now, places))
  })
}
