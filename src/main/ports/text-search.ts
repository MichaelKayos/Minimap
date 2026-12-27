/**
 * Port „TextSearch“ (suche/06, ADR 0021): durchsucht die Dateien eines Ordners
 * nach einer festen Zeichenkette, Groß- und Kleinschreibung egal. Es zählt, was
 * `.gitignore` übrig lässt, dazu versteckte Dateien und Ordner; `.scratch/` immer
 * ganz, unabhängig von `.gitignore`. Nie `.git` und `node_modules`, außer `scope` nennt sie.
 *
 * Heute erfüllt ihn `adapters/ripgrep`; den Adapter wählt nur der Zusammenbau
 * (`AppParts.textSearch`).
 */
import type { Refused } from '../../shared/file-problem'
import type { TextLineMatch, TextSearchFailure } from '../../shared/text-search'

export interface TextSearchRun {
  /** Der Ordner, absolut. */
  root: string
  query: string
  /** Bricht die Suche ab: Danach kommt kein Treffer mehr. */
  signal: AbortSignal
  /** Höchstens so viele Zeilen je Datei. */
  perFile: number
  /** Längere Zeilen kommen als Stück um die erste Fundstelle. */
  lineLength: number
  /**
   * Nur unter diesem Eintrag (relativ zu `root`, mit `/`, ohne Verweis), Treffer weiter relativ zu `root`. Der
   * genannte Eintrag selbst zählt immer, auch wenn er `node_modules` heißt oder `.gitignore` ihn ausschließt; darunter
   * gelten die Regeln wie sonst (ollama-integration/05).
   */
  scope?: string | undefined
}

/** Wie eine Suche endete: `complete` ganz durchgelaufen, sonst abgebrochen; oder warum sie nicht lief. */
export type TextSearchEnd = { complete: boolean } | Refused<TextSearchFailure>

export interface TextSearch {
  /** Meldet die Treffer, sobald sie da sind, in der Folge der Dateien. */
  search(run: TextSearchRun, found: (matches: readonly TextLineMatch[]) => void): Promise<TextSearchEnd>
}
