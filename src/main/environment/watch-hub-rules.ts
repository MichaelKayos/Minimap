/**
 * Die Regeln des Verteilers (architecture/137), rein: wo ein Verbraucher unter der Wurzel eines Wächters liegt, welche
 * Regel der eine Wächter beobachtet, damit jeder Verbraucher alles bekommt, was seine Regel behält, und welche
 * Meldungen ein Verbraucher aus einer Meldung des Wächters bekommt.
 */
import nodePath, { type PlatformPath } from 'node:path'
import { ruleKeeps, type WatchEvent, type WatchRule } from '../ports/file-watcher'

/** Tiefer beobachtet kein Wächter (erweiterungen/20). */
const HUB_DEPTH = 7

/** Ein Verbraucher unter der Wurzel des Wächters: der Weg dorthin in Teilen und seine eigene Regel. */
export interface Placed {
  readonly prefix: readonly string[]
  readonly rule: WatchRule
}

/** Unter Windows sind Namen ohne Groß- und Kleinschreibung derselbe Eintrag (`C:\Env` ist `c:\env`). */
const nameKey = (name: string, paths: PlatformPath): string => (paths.sep === '\\' ? name.toLowerCase() : name)

/** Der Schlüssel eines Pfads: aufgelöst und unter Windows ohne Groß- und Kleinschreibung; gleich heißt derselbe Ort. */
export const pathKey = (path: string, paths: PlatformPath = nodePath): string => nameKey(paths.resolve(path), paths)

/** Der Weg von `root` zu `path` in Teilen; `[]` ist die Wurzel selbst, `undefined` liegt außerhalb. */
export function partsUnder(root: string, path: string, paths: PlatformPath = nodePath): string[] | undefined {
  const rel = paths.relative(paths.resolve(root), paths.resolve(path))
  if (rel === '') return []
  if (rel === '..' || rel.startsWith(`..${paths.sep}`) || paths.isAbsolute(rel)) return undefined
  return rel.split(paths.sep)
}

/**
 * Ob der Verbraucher unter `hubRoot` am Wächter dieser Wurzel hängen kann: Er liegt darunter, nicht zu tief, sein Weg
 * dorthin führt durch keinen Namen, den seine Regel überspringt, und er folgt keinen Verweisen (die beobachtet ein
 * Wächter nur an seiner eigenen Wurzel).
 */
export function placeUnder(
  hubRoot: string,
  root: string,
  rule: WatchRule,
  paths: PlatformPath = nodePath
): Placed | undefined {
  const prefix = partsUnder(hubRoot, root, paths)
  if (prefix === undefined || rule.followLinks) return undefined
  if (prefix.length + rule.depth > HUB_DEPTH) return undefined
  const { skip } = rule
  if (skip && prefix.some((name) => skip.includes(name))) return undefined
  return { prefix, rule }
}

const depthOf = (depth: number): WatchRule['depth'] => Math.min(depth, HUB_DEPTH) as WatchRule['depth']

/**
 * Die Regel des Verbrauchers ab der Wurzel des Wächters, etwas weiter: Der Weg steht als `keep`, `skip` wird `prune`.
 * Ein übersprungener Eintrag selbst bleibt also, nur nichts darunter; so fällt ein Ordner, den ein anderer zeigt,
 * meist schon darunter, und der Wächter muss nicht neu anhängen.
 */
function widen({ prefix, rule }: Placed): WatchRule {
  const keep = [
    ...prefix.map((name, depth) => ({ depth, name })),
    ...(rule.keep ?? []).map((one) => ({ ...one, depth: one.depth + prefix.length }))
  ]
  return {
    depth: depthOf(prefix.length + rule.depth),
    ...(keep.length > 0 && { keep }),
    ...(rule.skip?.length && { prune: rule.skip })
  }
}

type KeepEntry = NonNullable<WatchRule['keep']>[number]

/** Ob jeder Name, den `inner` behält, auch `outer` erfüllt. */
function implies(inner: KeepEntry, outer: KeepEntry): boolean {
  if (outer.name !== undefined && inner.name !== outer.name) return false
  if (outer.suffix === undefined) return true
  if (inner.name !== undefined) return inner.name.endsWith(outer.suffix)
  return inner.suffix !== undefined && inner.suffix.endsWith(outer.suffix)
}

const matches = (entry: KeepEntry, name: string): boolean =>
  (entry.name === undefined || entry.name === name) && (entry.suffix === undefined || name.endsWith(entry.suffix))

/** Ob `keep` der Regel `sub` alles durchlässt, was der Verbraucher behält. */
function keepCovers(sub: WatchRule, { prefix, rule }: Placed): boolean {
  const depths = new Set((sub.keep ?? []).map((one) => one.depth))
  return [...depths].every((depth) => {
    const outer = (sub.keep ?? []).filter((one) => one.depth === depth)
    const name = prefix[depth]
    if (name !== undefined) return outer.some((one) => matches(one, name))
    const inner = (rule.keep ?? []).filter((one) => one.depth === depth - prefix.length)
    if (depth - prefix.length > rule.depth) return true
    return inner.length > 0 && inner.every((one) => outer.some((entry) => implies(one, entry)))
  })
}

/** Ob `skip` und `prune` der Regel `sub` nichts verdecken, was der Verbraucher braucht. */
function skipsCovered(sub: WatchRule, { prefix, rule }: Placed): boolean {
  const blocked = [...(sub.skip ?? []), ...(sub.prune ?? [])]
  if (prefix.some((name) => blocked.includes(name))) return false
  const own = rule.skip ?? []
  if ((sub.skip ?? []).some((name) => !own.includes(name))) return false
  // Unter einem gekappten Eintrag fehlt nur, was tiefer als die erste Ebene des Verbrauchers liegt.
  return rule.depth === 0 || (sub.prune ?? []).every((name) => own.includes(name))
}

/**
 * Ob die Regel `sub` des Wächters alles behält, was der Verbraucher braucht. Vorsichtig: Im Zweifel nein, dann hängt
 * der Wächter einmal mit einer weiteren Regel neu an.
 */
function covers(sub: WatchRule, placed: Placed): boolean {
  if (sub.anyOf || sub.followLinks) return false
  if (placed.prefix.length + placed.rule.depth > sub.depth) return false
  return skipsCovered(sub, placed) && keepCovers(sub, placed)
}

/** Die Regel des einen Wächters: je Verbraucher eine, außer eine andere deckt ihn schon. Die weitesten zuerst. */
export function unionRule(placed: readonly Placed[]): WatchRule {
  const ordered = [...placed].sort(
    (a, b) =>
      a.prefix.length - b.prefix.length || b.rule.depth - a.rule.depth || (a.rule.keep ? 1 : 0) - (b.rule.keep ? 1 : 0)
  )
  const subs: WatchRule[] = []
  for (const one of ordered) if (!subs.some((sub) => covers(sub, one))) subs.push(widen(one))
  return { depth: depthOf(Math.max(0, ...subs.map((sub) => sub.depth))), anyOf: subs }
}

/** Ob der Wächter mit dieser Regel den Verbraucher schon deckt. */
export const ruleCovers = (rule: WatchRule, placed: Placed): boolean =>
  (rule.anyOf ?? [rule]).some((sub) => covers(sub, placed))

/**
 * Was der Verbraucher an `root` aus `touched` am Pfad `path` (unter `hubRoot`) bekommt: Liegt der Pfad unter ihm und
 * behält ihn seine Regel, die Meldung mit seinem Pfad. Ist es seine Wurzel, dazu `rescan`; ist es ein Ordner auf dem
 * Weg dorthin, nur `rescan`: Die Wurzel kann erschienen, verschwunden oder ersetzt sein.
 */
export function routeTouched(
  { hubRoot, root, placed }: { hubRoot: string; root: string; placed: Placed },
  path: string,
  paths: PlatformPath = nodePath
): WatchEvent[] {
  const parts = partsUnder(hubRoot, path, paths)
  if (parts === undefined) return []
  const { prefix, rule } = placed
  const shared = Math.min(parts.length, prefix.length)
  const apart = parts.slice(0, shared).some((name, index) => nameKey(name, paths) !== nameKey(prefix[index]!, paths))
  if (apart) return []
  if (parts.length < prefix.length) return [{ kind: 'rescan' }]
  if (parts.length === prefix.length) return [{ kind: 'touched', path: root }, { kind: 'rescan' }]
  const inner = parts.slice(prefix.length)
  return ruleKeeps(rule, inner) ? [{ kind: 'touched', path: paths.join(root, ...inner) }] : []
}
