/**
 * Port „FileWatcher“: beobachtet einen Ordner (oder eine Datei) und meldet, wo
 * sich etwas getan hat. Der Vertrag nennt nur, was die Aufrufer brauchen; alle
 * lesen nach einer Meldung selbst neu. Darum darf ein Adapter mehr melden als
 * nötig (dieselbe Stelle zweimal, eine Stelle ohne Änderung), aber nichts
 * verschweigen. Er fasst nichts zeitlich zusammen: Das tun die Aufrufer, siehe
 * `collect` in `shared/collect.ts`.
 *
 * Heute erfüllt ihn `adapters/chokidar`; ein anderer Wächter (etwa `notify` in
 * Rust) kann es auch.
 */

export type WatchEvent =
  /** An diesem Pfad unter der Wurzel (oder an der Wurzel selbst) hat sich etwas getan. */
  | { kind: 'touched'; path: string }
  /** Einmal: Ab jetzt wird beobachtet. Was davor geschah, meldet kein `touched`. */
  | { kind: 'ready' }
  /**
   * Die Wurzel ist erschienen, verschwunden oder durch eine andere ersetzt. Es
   * wird wieder beobachtet; was sich dabei getan hat, meldet kein `touched`.
   */
  | { kind: 'rescan' }
  /** Ein Fehler beim Beobachten. Es wird weiter beobachtet, soweit es geht. */
  | { kind: 'error'; message: string }

/**
 * Was unter der Wurzel beobachtet wird, als Daten. Tiefe 0 sind die Einträge
 * direkt in der Wurzel.
 */
export interface WatchRule {
  /** Die tiefste beobachtete Tiefe. */
  depth: 0 | 1 | 2 | 3
  /**
   * Gibt es für eine Tiefe Einträge, bleibt dort nur, was einen davon erfüllt
   * (Name gleich `name`, endet auf `suffix`), samt allem darunter. Tiefen ohne
   * Eintrag behalten alles.
   */
  keep?: readonly { depth: number; name?: string; suffix?: string }[]
  /**
   * Ob Verweise unterhalb der Wurzel verfolgt werden: Ein Verweis auf einen
   * Ordner wird dann wie der Ordner beobachtet. Standard `false`. Die Wurzel
   * selbst darf immer ein Verweis sein.
   */
  followLinks?: boolean
}

export interface FileWatch {
  close(): void
}

export interface FileWatcher {
  /**
   * Beobachtet `root`, auch wenn es sie noch nicht gibt. `on` hört nach
   * `close()` nichts mehr.
   */
  watch(root: string, rule: WatchRule, on: (event: WatchEvent) => void): FileWatch
}

/**
 * Ob ein Pfad unter der Wurzel nach der Regel beobachtet wird. Für Adapter und
 * für Aufrufer, die selbst durch den Ordner gehen. `parts`: der Pfad
 * ab der Wurzel, in Teile zerlegt.
 */
export function ruleKeeps(rule: WatchRule, parts: readonly string[]): boolean {
  if (parts.length - 1 > rule.depth) return false
  return parts.every((name, depth) => {
    const rules = rule.keep?.filter((keep) => keep.depth === depth) ?? []
    return (
      rules.length === 0 ||
      rules.some(
        (keep) =>
          (keep.name === undefined || keep.name === name) &&
          (keep.suffix === undefined || name.endsWith(keep.suffix))
      )
    )
  })
}
