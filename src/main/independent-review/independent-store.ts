/**
 * Was die automatische unabhängige Review in `independent-reviews.json` hält: je Umgebung den
 * Schalter (`root → boolean`), je Ticket den letzten Lauf (`[root, path] → Eintrag`).
 * Ein Eintrag mit Bericht ist der endgültige Anspruch für seine Fassung; ohne Bericht sperrt er nichts.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { asObject } from '../../shared/util/as-object'
import { parsedJson } from '../../shared/workflow/repo-config'
import { independentReport, type IndependentSwitch } from '../../shared/workflow/independent-review'
import { APP_FILES, type AppData } from '../ports/app-data'

const file = APP_FILES.independentReviews
/** So lange bleibt ein Eintrag ohne neuen Lauf erhalten. */
export const KEEP_DAYS = 90
/** Ein Widerruf greift spätestens nach dieser Zeit, auch mitten im Strom der Ausgabe. */
const SWITCH_CACHE_MS = 500

const entry = v.object({
  head: v.string(),
  revision: v.string(),
  report: v.nullable(independentReport),
  reason: v.optional(v.picklist(['incompatible'])),
  cliVersion: v.optional(v.nullable(v.string())),
  /** Das Anbieterkonto beim Start der Review; ältere Einträge haben keins (77.3). */
  account: v.optional(v.string()),
  at: v.optional(v.number())
})
type ReviewEntry = v.InferOutput<typeof entry>

export const reviewKey = (root: string, path: string) => JSON.stringify([root, path])

/** Alte Ansprüche `[root, path, revision]` aus früheren Fassungen und Einträge, die lange keinen Lauf hatten. */
function stale(key: string, value: unknown, now: number) {
  const parsed = key.startsWith('[') ? parsedJson(key) : undefined
  if (!Array.isArray(parsed)) return false
  if (parsed.length === 3) return true
  const at = asObject(value)['at']
  return typeof at === 'number' && now - at > KEEP_DAYS * 24 * 60 * 60 * 1000
}

function pruned(current: unknown, key: string, value: ReviewEntry, now: number) {
  const kept = Object.entries(asObject(current)).filter(([name, item]) => name !== key && !stale(name, item, now))
  return { ...Object.fromEntries(kept), [key]: value }
}

export function createIndependentStore(appData: AppData, now = Date.now) {
  const switches = new Map<AbsolutePath, { on: boolean; at: number }>()

  function readSwitch(root: AbsolutePath) {
    const data = appData.readChecked(file)
    const on = data.ok && data.value?.[root] === true
    switches.set(root, { on, at: now() })
    return on
  }
  /** Gedrosselt: Der Strom der Ausgabe fragt bei jedem Teil, die Datei wird höchstens alle 500 ms gelesen. */
  function enabled(root: AbsolutePath) {
    const known = switches.get(root)
    return known && now() - known.at < SWITCH_CACHE_MS ? known.on : readSwitch(root)
  }
  function setEnabled(root: AbsolutePath, on: boolean): IndependentSwitch {
    switches.delete(root)
    try {
      if (!appData.readChecked(file).ok) return { reason: 'unreadable' }
      appData.setKey(file, root, on)
      return readSwitch(root) === on ? { enabled: on } : { reason: 'unsaved' }
    } catch {
      return { reason: 'unsaved' }
    }
  }
  function read(root: AbsolutePath, path: string): { ok: false } | { ok: true; value: ReviewEntry | undefined } {
    const data = appData.readChecked(file)
    if (!data.ok) return { ok: false }
    const found = v.safeParse(entry, data.value?.[reviewKey(root, path)])
    return { ok: true, value: found.success ? found.output : undefined }
  }
  function write(root: AbsolutePath, path: string, value: Omit<ReviewEntry, 'at'>) {
    if (!appData.readChecked(file).ok) return false
    const at = now()
    appData.update(file, (current) => pruned(current, reviewKey(root, path), { ...value, at }, at))
    return true
  }
  /** Gibt es für diese Fassung schon einen fertigen Bericht? Nur er sperrt einen weiteren Lauf. */
  function done(root: AbsolutePath, path: string, revision: string) {
    const saved = read(root, path)
    return !saved.ok || (saved.value?.revision === revision && saved.value.report?.revision === revision)
  }
  return { enabled, setEnabled, read, write, done, forget: () => switches.clear() }
}
