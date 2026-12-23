/**
 * Port „FileWatcher“: beobachtet einen Ordner (oder eine Datei) und meldet, wo
 * sich etwas getan hat. Der Vertrag nennt nur, was die Aufrufer brauchen; alle
 * lesen nach einer Meldung selbst neu. Darum darf ein Adapter mehr melden als
 * nötig (dieselbe Stelle zweimal, eine Stelle ohne Änderung), aber nichts
 * verschweigen. Er fasst nichts zeitlich zusammen: Das tun die Aufrufer, siehe
 * `follow` in `shared/util/follow.ts`.
 *
 * Heute erfüllt ihn `adapters/chokidar`; ein anderer Wächter (etwa `notify` in
 * Rust) kann es auch. Den Adapter wählt nur der Zusammenbau (`AppParts.watcher`,
 * architecture/91). `watch` des Adapters ruft nur der Verteiler
 * (`createWatchHubs` in `environment/watch-hub.ts`, architecture/137): Er hält je
 * Wurzel einen Wächter des Adapters und hat selbst die Form dieses Ports; alle
 * anderen bekommen den Verteiler gereicht. Das prüft `tests/lint/ein-dateiwaechter.test.ts`.
 */

import type { AbsolutePath } from '../../shared/brands'

/** Der Aufrufer kennt seine Umgebung. Niemals aus einem Pfad eine Berechtigung ableiten. */
export interface WatchSource {
  environment: AbsolutePath
  /** Bei bekannter Umgebung bleibt eine fehlende Zuordnung sichtbar. */
  owner: string | undefined
}

export interface WatchRegistration {
  id: number
  owner: string
  root?: string
  rule?: WatchRule
  hub?: number
  started: number
  last?: { at: number; kind: WatchEvent['kind'] }
  ended?: number
}

export type WatchInventory = (environment?: AbsolutePath) => WatchRegistration[]

export type WatchEvent =
  /** An diesem Pfad unter der Wurzel (oder an der Wurzel selbst) hat sich etwas getan. */
  | { kind: 'touched'; path: string }
  /** Einmal: Ab jetzt wird beobachtet. Was davor geschah, meldet kein `touched`. */
  | { kind: 'ready' }
  /**
   * Ereignisse können verloren sein: Die Wurzel ist erschienen, verschwunden
   * oder durch eine andere ersetzt, der Wächter hing nach einem Fehler neu an,
   * oder ein Ereignis kam ohne Namen. Es wird wieder beobachtet; was sich
   * getan hat, meldet kein `touched`. Die Aufrufer lesen alles neu. Entspricht
   * der Rescan-Kennung von `notify`.
   */
  | { kind: 'rescan' }
  /**
   * Ein Fehler beim Beobachten. Der Adapter hängt danach neu an und meldet
   * dann `rescan`.
   */
  | { kind: 'error'; message: string }

/**
 * Was unter der Wurzel beobachtet wird, als Daten. Tiefe 0 sind die Einträge
 * direkt in der Wurzel.
 */
export interface WatchRule {
  /** Die tiefste beobachtete Tiefe; tiefer als 3 nur der Wächter je Umgebung (erweiterungen/20). */
  depth: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
  /**
   * Gibt es für eine Tiefe Einträge, bleibt dort nur, was einen davon erfüllt
   * (Name gleich `name`, endet auf `suffix`), samt allem darunter. Tiefen ohne
   * Eintrag behalten alles.
   */
  keep?: readonly { depth: number; name?: string; suffix?: string }[]
  /**
   * Einträge mit einem dieser Namen fallen in jeder Tiefe weg, samt allem darunter (`.git`, `node_modules`); vor
   * `keep` geprüft. Die Wurzel selbst zählt nicht.
   */
  skip?: readonly string[]
  /**
   * Ob Verweise unterhalb der Wurzel verfolgt werden: Ein Verweis auf einen
   * Ordner wird dann wie der Ordner beobachtet. Standard `false`. Die Wurzel
   * selbst darf immer ein Verweis sein.
   */
  followLinks?: boolean
  /**
   * Einträge mit einem dieser Namen bleiben, aber nichts darunter; in jeder Tiefe. Nur der Verteiler setzt das:
   * eine erweiterte `skip`-Regel, damit ein Ordner, den ein anderer Verbraucher zeigt, darunter fällt.
   */
  prune?: readonly string[]
  /**
   * Gibt es sie, behält die Regel, was eine von ihnen behält, bis `depth`; `keep`, `skip` und `prune` daneben
   * gelten dann nicht. Nur der Verteiler setzt das: die Vereinigung der Regeln seiner Verbraucher.
   */
  anyOf?: readonly WatchRule[]
}

export interface FileWatch {
  close(): void
}

export interface FileWatcher {
  /**
   * Beobachtet `root`, auch wenn es sie noch nicht gibt, und folgt ihr, wenn
   * sie ersetzt wird. Ein Adapter fragt dafür im Leerlauf nicht ständig das
   * Dateisystem; nur solange die Wurzel fehlt oder ein Fehler anlag, darf er
   * nachsehen. Zeigt ein Verweis auf dem Weg zur Wurzel woanders hin, ohne dass
   * sich an ihr etwas tut, merkt er das nicht: Wer das braucht, beobachtet neu.
   * `on` hört nach `close()` nichts mehr.
   */
  watch(root: string, rule: WatchRule, on: (event: WatchEvent) => void, source?: WatchSource): FileWatch
  /**
   * Nur der Verteiler: `root` ist die Wurzel einer Umgebung (oder eines Worktrees). Wer darunter beobachtet, hängt
   * am einen Wächter dieser Wurzel, bis das Ergebnis endet.
   */
  anchor?(root: string): { dispose(): void }
}

/**
 * Ob ein Pfad unter der Wurzel nach der Regel beobachtet wird. Für Adapter und
 * für Aufrufer, die selbst durch den Ordner gehen. `parts`: der Pfad
 * ab der Wurzel, in Teile zerlegt.
 */
export function ruleKeeps(rule: WatchRule, parts: readonly string[]): boolean {
  if (parts.length - 1 > rule.depth) return false
  if (rule.anyOf) return rule.anyOf.some((one) => ruleKeeps(one, parts))
  const { skip, prune } = rule
  if (skip && parts.some((name) => skip.includes(name))) return false
  if (prune && parts.slice(0, -1).some((name) => prune.includes(name))) return false
  return parts.every((name, depth) => {
    const rules = rule.keep?.filter((keep) => keep.depth === depth) ?? []
    return (
      rules.length === 0 ||
      rules.some(
        (keep) =>
          (keep.name === undefined || keep.name === name) && (keep.suffix === undefined || name.endsWith(keep.suffix))
      )
    )
  })
}
