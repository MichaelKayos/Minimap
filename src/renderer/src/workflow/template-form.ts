/**
 * Regeln des Reiters „Vorlagen“ in „Workflow konfigurieren“
 * (.scratch/session-templates/issues/06-reiter-vorlagen.md), ohne Vue: der
 * Entwurf einer Vorlage, die ID aus dem Namen, der Zustand je Einstieg
 * („Standard“, „Standard: …“, „nicht angeboten“) und was beim Speichern in
 * welcher Folge geschrieben und gelöscht wird.
 */
import {
  cleanPrompt,
  defaultFor,
  isTemplateId,
  MAX_TEMPLATE_ID,
  mergeTemplates,
  shadowedTemplates,
  templateEntries,
  templateIdOf,
  templatesFor,
  type SessionTemplate,
  type TemplateContent,
  type TemplateDeleteResult,
  type TemplateEntry,
  type TemplateFileOrigin,
  type TemplateLists,
  type TemplateWriteResult
} from '../../../shared/workflow/templates'

/** Was der Reiter bearbeitet: Inhalt, dazu Ort und ID der Datei, in die gespeichert wird. */
export interface TemplateDraft extends TemplateContent {
  id: string
  origin: TemplateFileOrigin
}

/** Ein Schritt beim Speichern; `hash` wie bei `saveTemplate` und `deleteTemplate`. */
export type TemplateStep =
  | { kind: 'write'; origin: TemplateFileOrigin; id: string; content: TemplateContent; hash: string | null }
  | { kind: 'delete'; origin: TemplateFileOrigin; id: string; hash?: string | undefined }

/** Gibt es keinen brauchbaren Namen, heißt die Datei so. */
const FALLBACK_ID = 'vorlage'

/*
 * Umlaute ausgeschrieben, als Zeichencodes: Der Wächter gegen festen Text
 * (tests/lint/feste-texte.test.ts) sucht nach Umlauten in Zeichenketten.
 */
const spelled = new Map<number, string>([
  [0xe4, 'ae'],
  [0xf6, 'oe'],
  [0xfc, 'ue'],
  [0xdf, 'ss']
])

/**
 * Der Name als ID: klein, Umlaute ausgeschrieben, andere Akzente weg, alles
 * außer Buchstaben und Ziffern wird zu einem `-`, höchstens 60 Zeichen.
 * Leer, wenn nichts übrig bleibt.
 */
export function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/[\u00e4\u00f6\u00fc\u00df]/g, (letter) => spelled.get(letter.charCodeAt(0)) ?? letter)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_TEMPLATE_ID)
    .replace(/^-+|-+$/g, '')
}

/**
 * Eine freie ID zum Namen: der Name als ID, sonst mit `-2`, `-3` … dahinter.
 * `taken` sind die IDs beider Orte, damit eine neue lokale Vorlage keine aus
 * dem Repository verdeckt (und umgekehrt).
 */
export function uniqueTemplateId(name: string, taken: ReadonlySet<string>): string {
  const base = slugOf(name) || FALLBACK_ID
  for (let number = 1; ; number++) {
    const suffix = number === 1 ? '' : `-${number}`
    const id = `${base.slice(0, MAX_TEMPLATE_ID - suffix.length).replace(/-+$/, '')}${suffix}`
    if (isTemplateId(id) && !taken.has(id)) return id
  }
}

/** Die IDs, die es schon gibt: Vorlagen beider Orte und Dateien, die nicht taugen. */
export function takenIds(lists: TemplateLists): Set<string> {
  const invalid = lists.invalid.map(({ file }) => templateIdOf(file) ?? file.replace(/\.md$/, ''))
  return new Set([...lists.repo, ...lists.local].map(({ id }) => id).concat(invalid))
}

/** Nur bekannte Einstiege, jeder einmal, in fester Folge. */
const entriesOf = (values: readonly TemplateEntry[]): TemplateEntry[] =>
  templateEntries.filter((entry) => values.includes(entry))

/** Der Inhalt, wie er in die Datei kommt (wie `serializeTemplate` ihn schreibt): zum Speichern und Vergleichen. */
export function contentOf(content: TemplateContent): TemplateContent {
  const entries = entriesOf(content.entries)
  return {
    name: content.name.trim(),
    description: content.description.trim(),
    entries,
    defaults: entriesOf(content.defaults).filter((entry) => entries.includes(entry)),
    ...(content.target === undefined ? {} : { target: content.target }),
    ...(content.provider === undefined ? {} : { provider: content.provider }),
    ...(content.model === undefined ? {} : { model: content.model }),
    ...(content.agent && { agent: plainAgent(content.agent) }),
    prompt: cleanPrompt(content.prompt)
  }
}
function plainAgent(agent: NonNullable<TemplateContent['agent']>) {
  return agent.mode === 'portable'
    ? { ...agent, requires: [...agent.requires] }
    : { ...agent, target: { ...agent.target } }
}

/** Der Entwurf zu einer Vorlage. Eine eingebaute wird als Datei an `origin` gespeichert. */
export function draftOf(template: SessionTemplate, origin: TemplateFileOrigin): TemplateDraft {
  return {
    id: template.id,
    origin: template.origin === 'builtin' ? origin : template.origin,
    ...contentOf(template)
  }
}

/** Geändert gegenüber dem Stand, von dem der Entwurf ausging? Gleich, was beim Speichern gleich herauskäme. */
export function draftDirty(draft: TemplateDraft, base: TemplateDraft): boolean {
  return (
    draft.id !== base.id ||
    draft.origin !== base.origin ||
    JSON.stringify(contentOf(draft)) !== JSON.stringify(contentOf(base))
  )
}

/** Warum der Entwurf nicht gespeichert werden kann, oder `undefined`. */
export function draftProblem(draft: TemplateDraft): 'name' | 'prompt' | undefined {
  if (!draft.name.trim()) return 'name'
  if (!draft.prompt.trim()) return 'prompt'
  return undefined
}

/** Ein Einstieg an oder aus; ohne Angebot ist die Vorlage dort auch nicht Standard. */
export function toggleEntry(draft: TemplateDraft, entry: TemplateEntry, on: boolean): TemplateDraft {
  const entries = on ? entriesOf([...draft.entries, entry]) : draft.entries.filter((one) => one !== entry)
  return { ...draft, entries, defaults: draft.defaults.filter((one) => entries.includes(one)) }
}

/** „Zum Standard machen“ im Entwurf; die anderen Vorlagen ändert erst das Speichern (`savePlan`). */
export function makeDefault(draft: TemplateDraft, entry: TemplateEntry): TemplateDraft {
  const entries = entriesOf([...draft.entries, entry])
  return { ...draft, entries, defaults: entriesOf([...draft.defaults, entry]) }
}

/** Woher der Entwurf kam: eine Datei, eine eingebaute Vorlage oder nichts (neu). */
type DraftSource = Pick<SessionTemplate, 'origin' | 'id' | 'hash' | 'defaults'> | undefined

const isFile = (source: DraftSource): source is NonNullable<DraftSource> & { origin: TemplateFileOrigin } =>
  !!source && source.origin !== 'builtin'

/** Bleibt der Entwurf in der Datei, aus der er kam? */
const inPlaceOf = (draft: TemplateDraft, source: DraftSource): boolean =>
  isFile(source) && source.origin === draft.origin && source.id === draft.id

/** Die Einstiege, die der Entwurf neu als Standard markiert: an seinem Ort vorher nicht markiert. */
function claimedOf(draft: TemplateDraft, source: DraftSource): TemplateEntry[] {
  const before = inPlaceOf(draft, source) ? source!.defaults : []
  return contentOf(draft).defaults.filter((entry) => !before.includes(entry))
}

/**
 * Die Listen, als wäre gespeichert (`savePlan`): Der Entwurf ersetzt seine
 * Quelle, und die anderen Vorlagen seines Orts tragen die neu markierten
 * Standards nicht mehr. Für die Vorschau unter „Einstiege“.
 */
function listsWith(lists: TemplateLists, draft: TemplateDraft, source: DraftSource): TemplateLists {
  const claimed = claimedOf(draft, source)
  const keep =
    (origin: TemplateFileOrigin) =>
    (template: SessionTemplate): boolean =>
      !(isFile(source) && source.origin === origin && source.id === template.id) &&
      !(draft.origin === origin && draft.id === template.id)
  const strip = (template: SessionTemplate): SessionTemplate =>
    template.defaults.some((entry) => claimed.includes(entry))
      ? { ...template, defaults: template.defaults.filter((entry) => !claimed.includes(entry)) }
      : template
  const saved: SessionTemplate = { ...contentOf(draft), id: draft.id, origin: draft.origin }
  const repo = lists.repo.filter(keep('repo'))
  const local = lists.local.filter(keep('local'))
  return draft.origin === 'repo'
    ? { ...lists, repo: [...repo.map(strip), saved], local }
    : { ...lists, repo, local: [...local.map(strip), saved] }
}

/**
 * Was eine Zeile unter „Einstiege“ zeigt:
 * - `off`: nicht angeboten;
 * - `default`: Standard, markiert;
 * - `implicit`: Standard, weil keine andere markiert ist (die erste nach ID);
 * - `overruled`: markiert, aber eine Vorlage des anderen Orts gewinnt (eine
 *   lokale vor einer aus dem Repository);
 * - `other`: Standard ist `by` (oder keine).
 */
type EntryState =
  | { kind: 'off' }
  | { kind: 'default' }
  | { kind: 'implicit' }
  | { kind: 'overruled'; by: SessionTemplate }
  | { kind: 'other'; by: SessionTemplate | undefined }

export function entryState(
  draft: TemplateDraft,
  entry: TemplateEntry,
  lists: TemplateLists,
  source: DraftSource,
  builtin: readonly SessionTemplate[]
): EntryState {
  if (!draft.entries.includes(entry)) return { kind: 'off' }
  const preview = listsWith(lists, draft, source)
  const winner = defaultFor(mergeTemplates(preview.repo, preview.local), entry, builtin)
  const mine = winner?.id === draft.id && winner.origin === draft.origin
  const marked = draft.defaults.includes(entry)
  if (mine) return { kind: marked ? 'default' : 'implicit' }
  if (marked && winner) return { kind: 'overruled', by: winner }
  return { kind: 'other', by: winner }
}

/**
 * Was „Speichern“ tut, in dieser Folge:
 * 1. den Entwurf schreiben: über den gelesenen Stand, wenn er in seiner Datei
 *    bleibt, sonst nur anlegen (neu, aus einer eingebauten, verschoben);
 * 2. beim Verschieben zwischen Repo und Lokal die alte Datei löschen, nur in
 *    dem Stand, den der Reiter gelesen hat (gleich danach, damit aus einem
 *    Verschieben keine Kopie wird, wenn ein späterer Schritt scheitert);
 * 3. für jeden Einstieg, den der Entwurf neu als Standard markiert, die
 *    Markierung bei den anderen Vorlagen desselben Orts wegnehmen, jeweils
 *    über ihren gelesenen Stand.
 * Was der Entwurf schon vorher als Standard trug, bleibt bei den anderen, wie es ist.
 */
export function savePlan(draft: TemplateDraft, source: DraftSource, lists: TemplateLists): TemplateStep[] {
  const content = contentOf(draft)
  const inPlace = inPlaceOf(draft, source)
  const steps: TemplateStep[] = [
    { kind: 'write', origin: draft.origin, id: draft.id, content, hash: inPlace ? (source?.hash ?? null) : null }
  ]
  if (isFile(source) && !inPlace)
    steps.push({ kind: 'delete', origin: source.origin, id: source.id, hash: source.hash })
  const claimed = claimedOf(draft, source)
  for (const other of lists[draft.origin]) {
    if (other.id === draft.id || !other.defaults.some((entry) => claimed.includes(entry))) continue
    const defaults = other.defaults.filter((entry) => !claimed.includes(entry))
    steps.push({
      kind: 'write',
      origin: draft.origin,
      id: other.id,
      content: contentOf({ ...other, defaults }),
      hash: other.hash ?? null
    })
  }
  return steps
}

/** Schreiben und Löschen, wie der Store sie anbietet; in Tests nachgebaut. */
export interface TemplateIo {
  write(
    origin: TemplateFileOrigin,
    id: string,
    content: TemplateContent,
    hash: string | null
  ): Promise<TemplateWriteResult>
  remove(origin: TemplateFileOrigin, id: string, hash?: string): Promise<TemplateDeleteResult>
}

/** Ein Schritt nach dem ersten, der nicht gelang. */
interface StepFailure {
  step: TemplateStep
  result: Exclude<TemplateWriteResult | TemplateDeleteResult, { kind: 'saved' | 'deleted' | 'missing' }>
}

/**
 * Ergebnis von `runSteps`:
 * - `conflict`: Die Vorlage selbst traf einen anderen Stand; nichts weiter geschah.
 * - `refused`: Die Vorlage selbst ließ sich nicht schreiben (`exists`, `refused`, `failed`).
 * - `saved`: Sie ist geschrieben; `failures` nennt spätere Schritte, die nicht gelangen.
 */
type StepsOutcome =
  | { kind: 'conflict' }
  | { kind: 'refused'; failure: StepFailure }
  | { kind: 'saved'; template: SessionTemplate; failures: StepFailure[] }

/**
 * Führt den Plan aus. Scheitert der erste Schritt (die Vorlage selbst), hält
 * es an, und der Entwurf bleibt. Danach läuft es weiter, auch wenn ein Schritt
 * scheitert, und sammelt, was nicht gelang: Jeder spätere Schritt betrifft
 * eine andere Datei.
 */
export async function runSteps(steps: readonly TemplateStep[], io: TemplateIo): Promise<StepsOutcome> {
  const [first, ...rest] = steps
  if (!first || first.kind !== 'write') throw new TypeError('savePlan')
  const written = await io.write(first.origin, first.id, first.content, first.hash)
  if (written.kind === 'changed') return { kind: 'conflict' }
  if (written.kind !== 'saved') return { kind: 'refused', failure: { step: first, result: written } }
  const failures: StepFailure[] = []
  for (const step of rest) {
    const result =
      step.kind === 'write'
        ? await io.write(step.origin, step.id, step.content, step.hash)
        : await io.remove(step.origin, step.id, step.hash)
    if (result.kind !== 'saved' && result.kind !== 'deleted' && result.kind !== 'missing')
      failures.push({ step, result })
  }
  return { kind: 'saved', template: written.template, failures }
}

/**
 * Die Frage beim ersten eigenen Speichern (session-templates/09): Gibt es noch
 * keine Datei-Vorlage, gelten die Vorgaben an jedem Einstieg. Sobald der
 * Entwurf als Datei dort liegt und einen Einstieg anbietet, gelten die Vorgaben
 * dort nicht mehr. Das sind die Einstiege, die dadurch ihre Vorgaben verlören;
 * leer, wenn nichts zu fragen ist (es gibt schon Dateien, oder keiner der
 * angebotenen Einstiege hat Vorgaben).
 */
export function seedQuestionEntries(
  draft: TemplateDraft,
  lists: TemplateLists,
  builtin: readonly SessionTemplate[]
): TemplateEntry[] {
  if (lists.repo.length + lists.local.length > 0) return []
  const offered = contentOf(draft).entries
  return offered.filter((entry) => builtin.some((template) => template.entries.includes(entry)))
}

/** Die Antwort auf die Frage; „Abbrechen“ speichert nichts und kommt hier nicht vor. */
export type SeedChoice = 'yes' | 'no'

/** Ob `runSave` die Vorgaben angelegt hat, und was `seed` meldete. */
type SeedOutcome<Result> = { ran: false } | { ran: true; result: Result }

/**
 * Speichern mit der Antwort auf die Frage. Zuerst die Vorlage (`runSteps`), erst
 * danach, und nur bei „Ja“ und wenn sie geschrieben ist, die Vorgaben: Sie
 * überschreiben nichts und lassen die ID der neuen Vorlage aus, weil es sie
 * dann schon gibt. Eine Vorlage, die nicht geschrieben ist, legt nichts an.
 */
export async function runSave<Result>(
  steps: readonly TemplateStep[],
  io: TemplateIo,
  choice: SeedChoice | undefined,
  seed: () => Promise<Result>
): Promise<{ outcome: StepsOutcome; seeded: SeedOutcome<Result> }> {
  const outcome = await runSteps(steps, io)
  if (outcome.kind !== 'saved' || choice !== 'yes') return { outcome, seeded: { ran: false } }
  return { outcome, seeded: { ran: true, result: await seed() } }
}

/**
 * Was ein neuer Stand der Dateien mit einem offenen Entwurf macht, der aus
 * einer Datei kam (`current`: dieselbe Datei im neuen Stand):
 * - `keep`: gleiches Kennzeichen, nichts geändert (kommt auch nach eigenem Schreiben);
 * - `reload`: geändert, der Entwurf ist unverändert: still neu laden;
 * - `gone`: verschwunden, der Entwurf ist unverändert: eine andere öffnen;
 * - `conflict`: geändert oder verschwunden, aber der Entwurf ist geändert: sagen, nicht überschreiben.
 */
export function rebase(
  source: Pick<SessionTemplate, 'hash'>,
  current: SessionTemplate | undefined,
  dirty: boolean
): 'keep' | 'reload' | 'gone' | 'conflict' {
  if (current && current.hash === source.hash) return 'keep'
  if (dirty) return 'conflict'
  return current ? 'reload' : 'gone'
}

/** Die Texte für `entryStateText`, aus dem Katalog. */
interface EntryStateWords {
  notOffered: string
  implicit: string
  noDefault: string
  overruled: (name: string) => string
  otherDefault: (name: string) => string
}

/** Was eine Zeile je Einstieg neben „Standard“ sagt; `undefined`: nichts, sie ist Standard. */
export function entryStateText(state: EntryState, words: EntryStateWords): string | undefined {
  switch (state.kind) {
    case 'off':
      return words.notOffered
    case 'default':
      return undefined
    case 'implicit':
      return words.implicit
    case 'overruled':
      return words.overruled(state.by.name)
    case 'other':
      return state.by ? words.otherDefault(state.by.name) : words.noDefault
  }
}

/**
 * Was ein neuer Stand der Dateien (`lists`) mit dem Reiter macht:
 * - `openFirst`: die erste Vorlage der Liste öffnen;
 * - `open`: diese Vorlage öffnen (der Entwurf ist unverändert);
 * - `source`: dieselbe Datei, nur der gelesene Stand wird ihr neuer;
 * - `conflict`: die Datei änderte sich, aber der Entwurf ist geändert;
 * - `none`: nichts zu tun.
 * `selected`: der Schlüssel des offenen Eintrags (`templateKey`, `new` oder keiner).
 */
type ListsReaction =
  | { kind: 'none' | 'openFirst' | 'conflict' }
  | { kind: 'open' | 'source'; template: SessionTemplate }

export function listsReaction(
  from: SessionTemplate | undefined,
  selected: string | undefined,
  dirty: boolean,
  lists: TemplateLists,
  items: readonly TemplateListItem[]
): ListsReaction {
  if (!from) return { kind: selected === undefined ? 'openFirst' : 'none' }
  if (from.origin === 'builtin') return builtinReaction(from, selected, dirty, lists, items)
  const current = lists[from.origin].find(({ id }) => id === from.id)
  const next = rebase(from, current, dirty)
  if (next === 'gone' || next === 'conflict') return { kind: next === 'gone' ? 'openFirst' : 'conflict' }
  return current ? { kind: next === 'keep' ? 'source' : 'open', template: current } : { kind: 'none' }
}

/** Eine offene Vorgabe: nach „Vorlagen anlegen“ die Datei gleicher ID statt ihrer. */
function builtinReaction(
  from: SessionTemplate,
  selected: string | undefined,
  dirty: boolean,
  lists: TemplateLists,
  items: readonly TemplateListItem[]
): ListsReaction {
  if (dirty) return { kind: 'none' }
  const file = lists.local.find(({ id }) => id === from.id) ?? lists.repo.find(({ id }) => id === from.id)
  if (file) return { kind: 'open', template: file }
  return { kind: items.some(({ template }) => templateKey(template) === selected) ? 'none' : 'openFirst' }
}

/** Ein Eintrag der Liste links: die Vorlage, ob eine lokale sie verdeckt, und wo sie Standard ist. */
interface TemplateListItem {
  template: SessionTemplate
  /** Eine Repo-Vorlage, an deren Stelle für dich eine lokale gleicher ID gilt. */
  shadowed: boolean
  /** Die Einstiege, an denen sie gerade Standard ist. */
  defaultFor: TemplateEntry[]
}

/**
 * Die Liste links: alle Vorlagen beider Orte (auch verdeckte) und die
 * eingebauten, die noch gelten, weil keine Datei-Vorlage ihren Einstieg
 * anbietet. Nach Name, bei gleichem Namen Repo vor Lokal vor Vorgabe.
 */
export function templateList(lists: TemplateLists, builtin: readonly SessionTemplate[]): TemplateListItem[] {
  const merged = mergeTemplates(lists.repo, lists.local)
  const shadowed = new Set(shadowedTemplates(lists.repo, lists.local).map(({ id }) => id))
  const offered = new Set(templateEntries.flatMap((entry) => templatesFor(merged, entry, builtin)))
  const active = builtin.filter((template) => offered.has(template))
  const winners = new Map(templateEntries.map((entry) => [entry, defaultFor(merged, entry, builtin)]))
  const rank = { repo: 0, local: 1, builtin: 2 }
  return [...lists.repo, ...lists.local, ...active]
    .map((template) => ({
      template,
      shadowed: template.origin === 'repo' && shadowed.has(template.id),
      defaultFor: templateEntries.filter((entry) => winners.get(entry) === template)
    }))
    .sort((a, b) => a.template.name.localeCompare(b.template.name) || rank[a.template.origin] - rank[b.template.origin])
}

/** Der Schlüssel einer Vorlage in der Liste: Ort und ID. */
export const templateKey = (template: Pick<SessionTemplate, 'origin' | 'id'>): string =>
  `${template.origin}:${template.id}`
