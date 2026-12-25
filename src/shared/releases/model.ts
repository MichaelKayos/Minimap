/**
 * Ein Release als Markdown-Datei im Backlog (ADR 0042, `.scratch/releases/spec.md`): die gelesenen Felder, der Stand
 * der Datei und die geschlossenen Mengen dazu. Ohne Dateizugriff, Node und Vue.
 */

/** Die Fassung der Frontmatter, die Minimap liest und schreibt. */
export const RELEASE_SCHEMA = 1

/** Die Felder der Frontmatter, wie sie in der Datei heißen. */
export const RELEASE_FIELDS = [
  'schema_version',
  'version',
  'name',
  'planned_release_date',
  'release_date',
  'status',
  'scope',
  'shipped',
  'criteria',
  'follow_ups'
] as const
export type ReleaseField = (typeof RELEASE_FIELDS)[number]

export const RELEASE_STATUSES = ['planned', 'in-progress', 'released', 'cancelled'] as const
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number]

/** Ein Eintrag im Umfang: ein Epic, ein Feature oder ein Ticket (`<bereich>/NN`). In der Datei `- <kind>: <id>`. */
export interface ScopeEntry {
  readonly kind: 'epic' | 'feature' | 'ticket'
  readonly id: string
}

/** Ein Freigabekriterium: Sein Stand kommt vom Ticket oder, ohne Ticket, von Hand aus `done` (D23). */
export type ReleaseCriterion =
  | { readonly title: string; readonly ticket: string }
  | { readonly title: string; readonly done: boolean }

/** Die Felder einer lesbaren Datei. Was fehlt oder ungültig ist, gilt als nicht gesetzt. */
export interface Release {
  /** SemVer, gleich dem Dateinamen ohne `.md`. */
  readonly version: string
  readonly name: string | undefined
  /** `JJJJ-MM-TT`. */
  readonly plannedReleaseDate: string | undefined
  /** `JJJJ-MM-TT`. */
  readonly releaseDate: string | undefined
  /** Ohne gültige Angabe `planned`. */
  readonly status: ReleaseStatus
  readonly scope: readonly ScopeEntry[]
  /** Die ausgelieferten Tickets als `<bereich>/NN`; sie gelten erst ab `released`. */
  readonly shipped: readonly string[]
  readonly criteria: readonly ReleaseCriterion[]
  /** Die Tickets, die nach dem Veröffentlichen gemeldet wurden, als `<bereich>/NN`. */
  readonly followUps: readonly string[]
  /** Der Markdown-Text unter der Frontmatter, unverändert, auch mit CRLF. */
  readonly body: string
}

/** Was an einer lesbaren Datei nicht taugt. `entry` ist die Stelle in der Liste der Datei, ab 0. */
export type ReleaseProblem =
  | { readonly field: ReleaseField; readonly problem: 'invalid' }
  | { readonly field: ReleaseField; readonly problem: 'invalid-entry'; readonly entry: number }
  /** „Veröffentlicht“ ohne Datum (D4). */
  | { readonly field: 'release_date'; readonly problem: 'missing' }

/** Warum eine Datei als Ganzes nicht taugt. `unreadable`: nicht lesbar oder zu groß. */
export const RELEASE_INVALID_REASONS = [
  'unreadable',
  'no-frontmatter',
  'invalid-yaml',
  'newer-schema',
  'invalid-version',
  'version-mismatch'
] as const
export type ReleaseInvalidReason = (typeof RELEASE_INVALID_REASONS)[number]

/** Der Stand einer Release-Datei. */
export type ReadRelease =
  | { readonly state: 'valid'; readonly release: Release }
  | { readonly state: 'partly-invalid'; readonly release: Release; readonly problems: readonly ReleaseProblem[] }
  | { readonly state: 'invalid'; readonly reason: ReleaseInvalidReason }

/** Nur ein offenes Release nimmt Tickets auf und zählt für „in 2 Releases“ (Festlegung 2). */
export const isOpenRelease = ({ status }: Pick<Release, 'status'>): boolean =>
  status === 'planned' || status === 'in-progress'
