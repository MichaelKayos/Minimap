/**
 * Abschnitte, Rechte und Freigaben eines Arbeitsstands in der Oberfläche (M15, Ticket 54). Reine
 * Logik ohne Vue: Der Editor ordnet die Abschnitte nach der Struktur, die Rechteansicht zeigt je
 * Abschnitt Zugriff, Bestätigung, Grundkontext und Export, die Freigaben je Konto.
 */
import type { Grant, SectionRight } from '../../../shared/work-contexts/access'
import type { SectionLayout } from '../../../shared/work-contexts/structure'
import type { EditorSection } from './editor'

/** Der angezeigte Name: der eigene, sonst der der Art, sonst der Schlüssel. */
export function sectionName(layout: Pick<SectionLayout, 'kind' | 'name' | 'section'>, kinds: Record<string, string>) {
  return layout.name ?? kinds[layout.kind] ?? kinds[layout.section] ?? layout.section
}

/**
 * Die sichtbaren Abschnitte in der Folge der Struktur, auch leere; dahinter Abschnitte mit Einträgen,
 * die keine Zeile in der Struktur haben (etwa aus der Zeit vor Ticket 54), damit kein Inhalt verschwindet.
 */
export function arrangeSections(
  sections: readonly EditorSection[],
  layout: readonly SectionLayout[],
  name: (layout: SectionLayout) => string
): EditorSection[] {
  const byKey = new Map(sections.map((section) => [section.key, section]))
  const known = new Set(layout.map((item) => item.section))
  const arranged = layout
    .filter((item) => !item.hidden)
    .map((item) => ({ key: item.section, entries: byKey.get(item.section)?.entries ?? [], name: name(item) }))
  return [...arranged, ...sections.filter((section) => !known.has(section.key))]
}

/** Alle Abschnitte für Struktur und Rechte: die der Struktur und dahinter solche nur mit Einträgen. */
export function allSections(layout: readonly SectionLayout[], keys: readonly string[]): SectionLayout[] {
  const known = new Set(layout.map((item) => item.section))
  const extra = [...new Set(keys)].filter((key) => !known.has(key))
  return [...layout, ...extra.map((section) => ({ section, kind: 'custom' as const, hidden: false, base: false }))]
}

interface Tick {
  checked: boolean
  disabled: boolean
}
interface RightControls {
  role: SectionRight['role']
  confirm: Tick
  base: Tick
  export: Tick
}

/** Ohne gespeicherte Zeile ist ein Abschnitt privat (D34). */
export const rightOf = (rights: readonly SectionRight[], section: string): SectionRight =>
  rights.find((item) => item.section === section) ?? { section, role: 'private', confirm: true, export: false }

/**
 * Die Häkchen eines Abschnitts, wie sie wirken. Gespeichert bleibt jedes Häkchen, wie der Nutzer es
 * setzte; „Privat“ sperrt Grundkontext und Export und zeigt sie leer, „Vorschlagen“ verlangt stets
 * eine Annahme. Nur bei „Bearbeiten“ lässt sich die Bestätigung abwählen (D21).
 */
export function rightControls(right: SectionRight, layout: Pick<SectionLayout, 'base'>): RightControls {
  const open = right.role !== 'private'
  return {
    role: right.role,
    confirm: {
      checked: right.role === 'suggest' || (right.role === 'edit' && right.confirm),
      disabled: right.role !== 'edit'
    },
    base: { checked: open && layout.base, disabled: !open },
    export: { checked: open && right.export, disabled: !open }
  }
}

/**
 * Eine neue Rolle nimmt kein Häkchen weg. „Vorschlagen“ verlangt stets eine Annahme und speichert die
 * Bestätigung deshalb mit: Wer danach „Bearbeiten“ wählt, behält sie (D21, Clickdummy Weg 05).
 */
export const withRole = (right: SectionRight, role: SectionRight['role']): SectionRight =>
  role === 'suggest' ? { ...right, role, confirm: true } : { ...right, role }

export interface GrantGroup {
  agent: string
  account: string
  grants: Grant[]
}

/**
 * Ob aus einer Sessionfreigabe ein Dauerrecht zum Lesen werden kann (D19, 51.2): nur aus einer aktiven
 * mit Session, und nur solange es für diesen Agenten und dieses Konto kein aktives gibt.
 */
export function canLast(grants: readonly Grant[], from: Grant): boolean {
  if (from.scope !== 'session' || from.revoked !== undefined || !from.session) return false
  return !grants.some(
    (grant) =>
      grant.scope === 'durable' &&
      grant.revoked === undefined &&
      grant.agent === from.agent &&
      grant.account === from.account
  )
}

/** Freigaben eines Umfangs je Agent und Konto, neueste zuerst. */
export function grantGroups(grants: readonly Grant[], scope: Grant['scope']): GrantGroup[] {
  const groups: GrantGroup[] = []
  for (const grant of grants.filter((item) => item.scope === scope).toSorted((a, b) => b.created - a.created)) {
    const group = groups.find((item) => item.agent === grant.agent && item.account === grant.account)
    if (group) group.grants.push(grant)
    else groups.push({ agent: grant.agent, account: grant.account, grants: [grant] })
  }
  return groups
}
