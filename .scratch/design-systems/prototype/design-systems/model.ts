// Fake-Daten und Aktionen des Clickdummys (D1–D26): Designsysteme, Prototypen, Sessions, nichts wird geschrieben.
// Was die App schreiben würde, geht ins Protokoll des Panels.
import { inject, reactive, type InjectionKey } from 'vue'
import type { SessionStatus } from '@src/shared/session'
import type { Texts } from './texte'

export interface FakeSession {
  title: string
  status: SessionStatus
}

export interface Tokens {
  colors: Record<string, string>
  font: string
  radius: string
  components: string[]
}

export interface DesignSystem {
  id: string
  name: string
  /** Ordner unter `.minimap/studio/design-systems/`. */
  folder: string
  /** Verknüpfte Datei an ihrem Ort (D13), sonst `DESIGN.md` im Ordner. */
  linkedFile?: string
  /** Grund für „Tokens ungültig“ (D20), fehlt bei gültigen Tokens. */
  invalid?: string
  /** Name des Worktrees, in dem die Session abweicht (D22). */
  worktree?: string
  session?: FakeSession
  tokens: Tokens
  hasPreview: boolean
  notes: string[]
  /** Größe der DESIGN.md in KB (D12). */
  sizeKb: number
}

/** Bezug zum Designsystem (D16, D17); `never` heißt verknüpft, Leitlinien nie übernommen. */
export type Relation = 'current' | 'changed' | 'tokens-waiting'
/** Zustellung eines „Übernehmen“-Auftrags (Q10, N5). */
export type Delivery = 'sent' | 'waiting' | 'held'
/** Was „Übernehmen“ für einen Prototyp täte, nach dem Status seiner Session. */
export type Plan = 'send' | 'enqueue' | 'resume' | 'skip'

export interface FakePrototype {
  id: string
  name: string
  source: string
  designSystem: string | null
  relation: Relation
  delivery?: Delivery
  session?: FakeSession
  openNotes: number
}

export type Dialog =
  | { kind: 'describe' | 'derive' }
  | { kind: 'import' }
  | { kind: 'duplicate'; from: string }
  | { kind: 'link'; file: string }
  | { kind: 'delete'; id: string }
  | { kind: 'choose'; prototype: string }

const portal: Tokens = {
  colors: { primary: '#1f5fd1', surface: '#ffffff', ground: '#f3f5f9', text: '#18202e', muted: '#5b6678', danger: '#c23934' },
  font: 'system-ui, sans-serif',
  radius: '8px',
  components: ['Button', 'Input', 'Badge', 'Card', 'Table']
}
const marketing: Tokens = {
  colors: { primary: '#d1491f', surface: '#fffaf5', ground: '#fbeee2', text: '#2a1a12', muted: '#7a5b4b', danger: '#b3261e' },
  font: 'Georgia, serif',
  radius: '2px',
  components: ['Button', 'Badge', 'Card']
}
const minimap: Tokens = {
  colors: { primary: '#b7ceff', surface: '#1a1f27', ground: '#111419', text: '#ebeff5', muted: '#a4afbf', danger: '#ff8a80' },
  font: 'system-ui, sans-serif',
  radius: '6px',
  components: ['Button', 'Input', 'Badge', 'Card']
}

const session = (title: string, status: SessionStatus): FakeSession => ({ title, status })

/** Vorhandene DESIGN.md im Projekt mit dem `name` aus ihrem Frontmatter (D13, F27). */
export const discovered: Record<string, string> = {
  'DESIGN.md': 'Minimap',
  'docs/brand/DESIGN.md': 'Marke',
  'packages/ui/DESIGN.md': 'UI-Bibliothek'
}

export interface Options {
  load: boolean
  invalid: boolean
  worktree: boolean
  long: boolean
  empty: boolean
  onlyPrototypes: boolean
  tooLarge: boolean
  linkedRoot: boolean
}

function systems(options: Options): DesignSystem[] {
  const long = options.long ? ' für das Kundenportal mit sehr langem Namen und Untertitel' : ''
  const list: DesignSystem[] = [
    {
      id: 'ds-portal',
      name: 'Kundenportal' + long,
      folder: '.minimap/studio/design-systems/ds-01jfx2k9a7-portal',
      ...(options.worktree ? { worktree: 'kundenportal-dunkel' } : {}),
      session: session('Designsystem Kundenportal', 'free'),
      tokens: portal,
      hasPreview: true,
      notes: ['Badge „Überfällig“ hat zu wenig Kontrast', 'Tabellenzeilen enger setzen'],
      sizeKb: options.tooLarge ? 31 : 9
    },
    {
      id: 'ds-marketing',
      name: 'Marketing',
      folder: '.minimap/studio/design-systems/ds-01jfx3m2qd-marketing',
      ...(options.invalid ? { invalid: 'colors fehlt' } : {}),
      session: session('Marketing-Seiten', 'running'),
      tokens: marketing,
      hasPreview: true,
      notes: [],
      sizeKb: 6
    }
  ]
  if (options.linkedRoot)
    list.push({
      id: 'ds-minimap',
      name: 'Minimap',
      folder: '.minimap/studio/design-systems/ds-01jfx4c0vw-minimap',
      linkedFile: 'DESIGN.md',
      tokens: minimap,
      hasPreview: false,
      notes: [],
      sizeKb: 18
    })
  for (let i = 1; options.load && i <= 12; i++)
    list.push({
      id: `ds-load-${i}`,
      name: `Produktlinie ${i}`,
      folder: `.minimap/studio/design-systems/ds-01jfx5load${i}`,
      ...(i === 7 ? { invalid: 'typography.body ist kein Objekt' } : {}),
      ...(i === 3 ? { worktree: `produktlinie-${i}` } : {}),
      ...(i % 2 ? { session: session(`Produktlinie ${i}`, i === 5 ? 'needs-you' : 'free') } : {}),
      tokens: i % 2 ? portal : marketing,
      hasPreview: i !== 4,
      notes: [],
      sizeKb: 5
    })
  return list
}

function prototypes(options: Options): FakePrototype[] {
  const linked = (id: string | null) => (options.onlyPrototypes ? null : id)
  const list: FakePrototype[] = [
    { id: 'pr-rechnungen', name: 'Rechnungen', source: '.scratch/kundenportal/prototype/rechnungen/clickdummy.html', designSystem: linked('ds-portal'), relation: 'changed', session: session('Rechnungen überarbeiten', 'free'), openNotes: 2 },
    { id: 'pr-profil', name: 'Profil', source: '.scratch/kundenportal/prototype/profil/clickdummy.html', designSystem: linked('ds-portal'), relation: 'changed', session: session('Profil und Adressen', 'running'), openNotes: 0 },
    { id: 'pr-login', name: 'Anmeldung', source: '.scratch/kundenportal/prototype/login/clickdummy.html', designSystem: linked('ds-portal'), relation: 'changed', openNotes: 1 },
    { id: 'pr-suche', name: 'Suche', source: '.scratch/kundenportal/prototype/suche/clickdummy.html', designSystem: linked('ds-portal'), relation: 'changed', session: session('Suche', 'ended'), openNotes: 0 },
    { id: 'pr-dashboard', name: 'Übersicht', source: 'http://localhost:5173/', designSystem: linked('ds-portal'), relation: 'tokens-waiting', session: session('Dashboard', 'needs-you'), openNotes: 0 },
    { id: 'pr-landing', name: 'Landingpage', source: '.scratch/marketing/prototype/landing/clickdummy.html', designSystem: linked('ds-marketing'), relation: 'current', session: session('Landingpage', 'free'), openNotes: 0 },
    { id: 'pr-alt', name: 'Alter Checkout', source: '.scratch/kundenportal/prototype/checkout/clickdummy.html', designSystem: null, relation: 'current', session: session('Checkout', 'free'), openNotes: 3 }
  ]
  for (let i = 1; options.load && i <= 33; i++)
    list.push({
      id: `pr-load-${i}`,
      name: `Ansicht ${i}`,
      source: `.scratch/kundenportal/prototype/ansicht-${i}/clickdummy.html`,
      designSystem: i <= 12 ? 'ds-portal' : `ds-load-${(i % 12) + 1}`,
      relation: i % 3 ? 'current' : 'changed',
      ...(i % 4 ? { session: session(`Ansicht ${i}`, i % 5 ? 'free' : 'running') } : {}),
      openNotes: i % 6
    })
  return list
}

const order: Record<Relation, number> = { changed: 0, 'tokens-waiting': 1, current: 2 }

export function createModel(options: Options, record: (entry: { channel: string; payload: unknown; path?: string }) => void) {
  const state = reactive({
    systems: options.empty ? [] : systems(options),
    prototypes: options.empty && !options.onlyPrototypes ? [] : prototypes(options),
    defaultId: options.empty ? null : ('ds-portal' as string | null),
    /** Vorhandene `DESIGN.md` ohne Designsystem (D13). */
    unset: Object.keys(discovered).filter((file) => !(options.linkedRoot && file === 'DESIGN.md')),
    tabs: [] as string[],
    active: null as string | null,
    column: 'prototypes' as 'notes' | 'prototypes',
    dialog: null as Dialog | null,
    ideaOpen: false,
    sectionOpen: true,
    showAll: false,
    /** Vorschau vor „Übernehmen“ (F4): die Prototypen, an die ein Auftrag ginge. */
    preview: null as { ids: string[] } | null,
    /** Ergebnis nach „Auf alle übernehmen“ (F16), je Designsystem. */
    result: null as { system: string; sent: number; waiting: number; skipped: number } | null,
    /** „Ignoriert · Rückgängig“ (F25). */
    ignored: null as string | null
  })

  const system = (id: string | null | undefined) => state.systems.find((s) => s.id === id)
  const prototype = (id: string | null | undefined) => state.prototypes.find((p) => p.id === id)
  const linked = (id: string) =>
    state.prototypes.filter((p) => p.designSystem === id).sort((a, b) => order[a.relation] - order[b.relation] || a.name.localeCompare(b.name))
  /** Geändert und noch nicht unterwegs: was „Übernehmen“ anbietet. */
  const pending = (p: FakePrototype) => p.relation === 'changed' && p.delivery !== 'sent' && p.delivery !== 'waiting'
  const outdated = (id: string) => linked(id).filter(pending)
  /** Default zuerst, dann nach Namen (F37). */
  const sortedSystems = () =>
    [...state.systems].sort((a, b) => Number(b.id === state.defaultId) - Number(a.id === state.defaultId) || a.name.localeCompare(b.name))
  const write = (path: string, what: string) => record({ channel: 'studio.designSystems (Entwurf)', payload: what, path })

  function plan(p: FakePrototype): Plan {
    if (!p.session) return 'skip'
    if (p.session.status === 'free') return 'send'
    if (p.session.status === 'ended') return 'resume'
    return 'enqueue'
  }
  function open(id: string) {
    if (!state.tabs.includes(id)) state.tabs.push(id)
    state.active = id
    state.ideaOpen = false
    state.preview = null
    state.ignored = null
  }
  function closeTab(id: string) {
    state.tabs = state.tabs.filter((t) => t !== id)
    if (state.active === id) state.active = state.tabs.at(-1) ?? null
  }
  function makeDefault(id: string) {
    state.defaultId = id
    write('.minimap/studio/design-systems.json', `default = ${id}`)
  }
  function finish(p: FakePrototype) {
    setTimeout(() => {
      if (p.delivery !== 'sent' || !p.session) return
      p.relation = 'current'
      delete p.delivery
      p.session.status = 'free'
      write(`.minimap/studio/prototypes/${p.id}.json`, 'design_system.guidance_hash aktualisiert (Ergebnis)')
    }, 2500)
  }
  function deliver(p: FakePrototype): Plan {
    const step = plan(p)
    if (step === 'skip') return step
    write(`.minimap/studio/handoffs/ho-${p.id}.md`, `Übernehmen: ${system(p.designSystem)?.name ?? ''}`)
    if (step === 'enqueue') p.delivery = 'waiting'
    else if (p.session) {
      p.delivery = 'sent'
      p.session.status = 'running'
      finish(p)
    }
    return step
  }
  /** Bestätigt die Vorschau: sendet, reiht ein oder überspringt je Prototyp. */
  function confirm() {
    const ids = state.preview?.ids ?? []
    state.preview = null
    const steps = ids.flatMap((id) => {
      const p = prototype(id)
      return p ? [deliver(p)] : []
    })
    const first = prototype(ids[0])
    if (ids.length > 1 && first?.designSystem)
      state.result = {
        system: first.designSystem,
        sent: steps.filter((s) => s === 'send' || s === 'resume').length,
        waiting: steps.filter((s) => s === 'enqueue').length,
        skipped: steps.filter((s) => s === 'skip').length
      }
  }
  function hold(id: string) {
    const p = prototype(id)
    if (p?.delivery === 'waiting') p.delivery = 'held'
  }
  function ignore(id: string) {
    const p = prototype(id)
    if (!p) return
    p.relation = 'current'
    delete p.delivery
    state.ignored = id
    write(`.minimap/studio/prototypes/${p.id}.json`, 'design_system.guidance_hash gesetzt (ignoriert)')
  }
  function undoIgnore() {
    const p = prototype(state.ignored)
    state.ignored = null
    if (!p) return
    p.relation = 'changed'
    write(`.minimap/studio/prototypes/${p.id}.json`, 'design_system.guidance_hash zurückgesetzt')
  }
  /** D11/D17 mit F7: eine neue Verknüpfung gilt als „geändert“, bis die Leitlinien übernommen sind. */
  function choose(prototypeId: string, systemId: string | null) {
    const p = prototype(prototypeId)
    if (!p || p.designSystem === systemId) return
    p.designSystem = systemId
    p.relation = systemId ? 'changed' : 'current'
    delete p.delivery
    write(`.minimap/studio/prototypes/${p.id}.json`, `design_system = ${systemId ?? 'null'}, Token-Block ersetzt`)
  }
  function startSession(target: { session?: FakeSession; name: string; hasPreview?: boolean }) {
    target.session = session(target.name, 'running')
    write('Neue Session', `Startauftrag für ${target.name}`)
  }
  function add(name: string, how: { session?: boolean; linkedFile?: string; copyOf?: string }) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'neu'
    const base = system(how.copyOf)
    const entry: DesignSystem = {
      id: `ds-${slug}-${state.systems.length}`,
      name,
      folder: `.minimap/studio/design-systems/ds-01jfx9${slug}`,
      ...(how.linkedFile ? { linkedFile: how.linkedFile } : {}),
      ...(how.session ? { session: session(`Designsystem ${name}`, 'running') } : {}),
      tokens: base?.tokens ?? portal,
      hasPreview: !!base,
      notes: [],
      sizeKb: base?.sizeKb ?? 4
    }
    state.systems.push(entry)
    if (!state.defaultId) state.defaultId = entry.id
    write(`${entry.folder}/`, how.linkedFile ? `verknüpft mit ${how.linkedFile}` : how.copyOf ? 'Kopie' : 'angelegt')
    open(entry.id)
    return entry
  }
  function remove(id: string, moveTo: string) {
    for (const p of linked(id)) choose(p.id, moveTo)
    const gone = system(id)
    state.systems = state.systems.filter((s) => s.id !== id)
    closeTab(id)
    write(`${gone?.folder ?? id}/`, 'gelöscht')
  }
  function addIdea(name: string, systemId: string | null) {
    const id = `pr-idee-${state.prototypes.length}`
    state.prototypes.unshift({ id, name, source: `.minimap/studio/ideas/${id}/v1.html`, designSystem: systemId, relation: 'current', openNotes: 0 })
    write(`.minimap/studio/prototypes/${id}.json`, `design_system = ${systemId ?? 'null'}, Fassung 1 mit Token-Block`)
    open(id)
  }

  return {
    options,
    state,
    system,
    prototype,
    linked,
    pending,
    outdated,
    sortedSystems,
    plan,
    open,
    closeTab,
    makeDefault,
    confirm,
    hold,
    ignore,
    undoIgnore,
    choose,
    startSession,
    add,
    remove,
    addIdea,
    write
  }
}

export type Model = ReturnType<typeof createModel>

export const modelKey: InjectionKey<{ model: Model; t: Texts }> = Symbol('design-systems')

/** Modell und Texte für die Teile des Entwurfs, bereitgestellt von `Studio.vue`. */
export function useModel(): { model: Model; t: Texts } {
  const found = inject(modelKey)
  if (!found) throw new Error('useModel() nur unter Studio.vue')
  return found
}
