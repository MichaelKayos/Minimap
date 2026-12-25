/**
 * Die erfundenen Konten des Clickdummys mehrere-konten/05 und was man mit ihnen tut. Es gibt noch keinen Vertrag für
 * Konten (Ticket 02); darum hält dieses Modul den Stand selbst und trägt jede Änderung, die Minimap schreiben würde, mit
 * `record` ins Protokoll des Panels ein, unter dem Namen, den der Vertrag bekommen könnte (`accounts.*`). Namen, Ordner
 * und Zahlen sind erfunden; eine E-Mail-Adresse kommt nirgends vor (Q7).
 */
import { reactive } from 'vue'
import { useClickdummy } from '@clickdummy/kit'

export type AccountState = 'signed-in' | 'signed-out' | 'limited' | 'unreachable' | 'duplicate'
export type AccountProvider = 'claude' | 'codex' | 'ollama'

export interface QuotaShare {
  minutes: number
  used: number
}

export interface Account {
  id: string
  provider: AccountProvider
  name: string
  folder: string
  state: AccountState
  /** Bei `limited`: bis wann (Q4, Q14). */
  limitUntil?: number
  /** Bei `duplicate`: das Konto mit derselben Kontokennung (Q18). */
  sameAs?: string
  windows: QuotaShare[]
  /** Laufende Sessions; solange es welche gibt, lehnt Minimap das Entfernen ab (Q13). */
  running: number
  /** Das erste Konto (der Ordner von heute) lässt sich nur umbenennen (Q13). */
  first?: boolean
  /** Codex und Ollama: Zugänge der heutigen Instanzen, nicht umbenennbar und nicht entfernbar (Q10, Q12). */
  fixed?: 'codex-cli' | 'codex-chat' | 'ollama'
}

/** Heute um `hour`:`minute`. */
const today = (hour: number, minute = 0): number => new Date().setHours(hour, minute, 0, 0)
const window = (fiveHours: number, week: number): QuotaShare[] => [
  { minutes: 300, used: fiveHours },
  { minutes: 10080, used: week }
]

function claudeAccounts(long: boolean): Account[] {
  const name = (short: string) => (long ? `${short} – Abo für das Projekt mit dem sehr langen Namen` : short)
  return [
    {
      id: 'privat',
      provider: 'claude',
      name: name('Privat'),
      folder: '~/.claude',
      state: 'signed-in',
      windows: window(42, 18),
      running: 1,
      first: true
    },
    {
      id: 'arbeit',
      provider: 'claude',
      name: name('Arbeit'),
      folder: long ? '~/Library/Application Support/Kunden/Nordlicht GmbH/claude-konfiguration' : '~/.claude-arbeit',
      state: 'signed-in',
      windows: window(12, 61),
      running: 2
    },
    {
      id: 'kunde',
      provider: 'claude',
      name: name('Kunde'),
      folder: '~/.claude-kunde',
      state: 'limited',
      limitUntil: today(14),
      windows: window(100, 74),
      running: 0
    }
  ]
}

/** Die Konten, die nur die Szene „Alle Kontozustände“ zeigt. */
const moreStates: Account[] = [
  { id: 'alt', provider: 'claude', name: 'Alt', folder: '~/.claude-alt', state: 'signed-out', windows: [], running: 0 },
  {
    id: 'stick',
    provider: 'claude',
    name: 'USB-Stick',
    folder: '/Volumes/Stick/.claude',
    state: 'unreachable',
    windows: [],
    running: 0
  },
  {
    id: 'kopie',
    provider: 'claude',
    name: 'Kopie',
    folder: '~/.claude-kopie',
    state: 'duplicate',
    sameAs: 'arbeit',
    windows: [],
    running: 0
  },
  {
    id: 'console',
    provider: 'claude',
    name: 'Console',
    folder: '~/.claude-console',
    // API-Zugang: angemeldet wie jedes Konto, nur ohne Kontingentfenster (D14).
    state: 'signed-in',
    windows: [],
    running: 0
  }
]

const codexAndOllama = (quota: boolean): Account[] => [
  {
    id: 'codex-cli',
    provider: 'codex',
    name: 'CLI',
    folder: '~/.codex',
    state: 'signed-in',
    windows: quota ? window(8, 30) : [],
    running: 0,
    fixed: 'codex-cli'
  },
  {
    id: 'codex-chat',
    provider: 'codex',
    name: 'Chat',
    folder: '',
    state: 'signed-out',
    windows: [],
    running: 0,
    fixed: 'codex-chat'
  },
  {
    id: 'ollama',
    provider: 'ollama',
    name: 'Lokal',
    folder: 'localhost:11434',
    state: 'signed-in',
    windows: [],
    running: 0,
    fixed: 'ollama'
  }
]

/** Zwölf Claude-Konten für die Lastdaten (`#last`). */
function loadAccounts(): Account[] {
  const names = ['Team A', 'Team B', 'Team C', 'Kunde Nord', 'Kunde Süd', 'Kunde West', 'Labor', 'Schulung', 'Demo']
  return names.map((name, index) => ({
    id: `last-${index}`,
    provider: 'claude' as const,
    name,
    folder: `~/.claude-${name.toLowerCase().replaceAll(' ', '-').replaceAll('ü', 'ue')}`,
    state: index === 4 ? ('signed-out' as const) : ('signed-in' as const),
    windows: index === 4 ? [] : window((index * 17) % 90, (index * 23) % 95),
    running: index % 3 === 0 ? 1 : 0
  }))
}

export type Seed = 'base' | 'all-states'

export interface Ui {
  adding: boolean
  /** Beim Hinzufügen: der Ordner fehlt, Minimap fragt, ob es ihn leer anlegt (Q2, Q9). */
  confirmFolder: boolean
  draftName: string
  draftFolder: string
  editing: string | null
  editName: string
  removing: string | null
  signingIn: string | null
}

const freshUi = (): Ui => ({
  adding: false,
  confirmFolder: false,
  draftName: '',
  draftFolder: '',
  editing: null,
  editName: '',
  removing: null,
  signingIn: null
})

export const accounts = reactive({
  list: [] as Account[],
  /** Das globale Standardkonto und das des geöffneten Ordners (Q3, Q15); `null` heißt: wie global. */
  defaults: { global: 'privat', folder: 'arbeit' as string | null },
  ui: freshUi()
})

/** Setzt den Stand einer Szene; die Randfälle des Panels gelten bis zum Neuladen. */
export function seed(kind: Seed): void {
  const { isOn, load } = useClickdummy()
  const claude = claudeAccounts(isOn('lange-namen'))
  const one = isOn('ein-konto')
  const list = one ? claude.slice(0, 1) : [...claude, ...(kind === 'all-states' ? moreStates : [])]
  if (load && !one) list.push(...loadAccounts())
  if (isOn('ohne-kontingent')) for (const account of list) account.windows = []
  accounts.list = [...list, ...codexAndOllama(!isOn('ohne-kontingent'))]
  accounts.defaults = { global: 'privat', folder: one ? null : 'arbeit' }
  accounts.ui = freshUi()
}

const write = (channel: string, payload: unknown): void => useClickdummy().record({ channel, payload })

export const byProvider = (provider: AccountProvider): Account[] =>
  accounts.list.filter((account) => account.provider === provider)
export const find = (id: string | null): Account | undefined => accounts.list.find((account) => account.id === id)

/** Namen sind je Anbieter eindeutig, Groß- und Kleinschreibung zählt nicht. */
export function nameTaken(name: string, except?: string): boolean {
  const wanted = name.trim().toLocaleLowerCase()
  return byProvider('claude').some((account) => account.id !== except && account.name.toLocaleLowerCase() === wanted)
}

/** Der vorgeschlagene Ordner eines neuen Kontos (Q2). */
export const suggestedFolder = (name: string): string =>
  `~/.claude-${
    name
      .trim()
      .toLocaleLowerCase()
      .replace(/[^a-z0-9äöüß]+/g, '-')
      .replace(/^-|-$/g, '') || 'neu'
  }`

/** Ordner, die es im Clickdummy schon gibt: Sie werden übernommen, wie sie sind; jeder andere fehlt. */
const existing = new Set(['~/.claude-alt', '~/.claude-test'])

export function startAdding(): void {
  accounts.ui = { ...freshUi(), adding: true }
}

export function submitAdd(): void {
  const { draftName, draftFolder } = accounts.ui
  if (!draftName.trim() || nameTaken(draftName)) return
  const folder = draftFolder.trim() || suggestedFolder(draftName)
  if (!existing.has(folder) && !accounts.ui.confirmFolder) {
    accounts.ui.confirmFolder = true
    return
  }
  if (!existing.has(folder)) write('accounts.create-folder', { folder })
  const account: Account = {
    id: `neu-${Date.now()}`,
    provider: 'claude',
    name: draftName.trim(),
    folder,
    state: 'signed-out',
    windows: [],
    running: 0
  }
  write('accounts.add', { provider: 'claude', name: account.name, folder })
  accounts.list.splice(byProvider('claude').length, 0, account)
  accounts.ui = freshUi()
}

export function startRename(id: string): void {
  accounts.ui = { ...freshUi(), editing: id, editName: find(id)?.name ?? '' }
}

export function submitRename(): void {
  const account = find(accounts.ui.editing)
  const name = accounts.ui.editName.trim()
  if (!account || !name || nameTaken(name, account.id)) return
  if (name !== account.name) write('accounts.rename', { id: account.id, name })
  account.name = name
  accounts.ui = freshUi()
}

export function startRemove(id: string): void {
  accounts.ui = { ...freshUi(), removing: id }
}

export function confirmRemove(): void {
  const account = find(accounts.ui.removing)
  if (!account || account.running || account.first) return
  write('accounts.remove', { id: account.id })
  accounts.list = accounts.list.filter((item) => item.id !== account.id)
  if (accounts.defaults.folder === account.id) accounts.defaults.folder = null
  accounts.ui = freshUi()
}

/** Steht für das Minimap-Terminal mit dem Anmeldebefehl der CLI (Q17); der Browser hat keines. */
export function signIn(id: string): void {
  const account = find(id)
  if (!account) return
  write('accounts.sign-in', { id, terminal: account.fixed === 'codex-chat' ? null : account.folder })
  accounts.ui = { ...freshUi(), signingIn: id }
  setTimeout(() => {
    if (accounts.ui.signingIn !== id) return
    account.state = 'signed-in'
    account.windows = account.provider === 'ollama' ? [] : window(0, 0)
    accounts.ui.signingIn = null
  }, 1800)
}

export function cancelSignIn(): void {
  accounts.ui.signingIn = null
}

export function signOut(id: string): void {
  const account = find(id)
  if (!account) return
  write('accounts.sign-out', { id })
  account.state = 'signed-out'
  account.windows = []
}

export function setDefault(scope: 'global' | 'folder', id: string | null): void {
  write('provider-settings.default-account', { scope, id })
  accounts.defaults[scope] = id as string
}

/** Im Startdialog wählbar: angemeldet (Spalte „Start möglich“ der Kontozustände). */
export const startable = (account: Account): boolean => account.state === 'signed-in'
