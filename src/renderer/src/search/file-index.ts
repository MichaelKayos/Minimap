/**
 * Die Dateinamen der Umgebung und die laufende Suche darin. Die Liste darf
 * stückweise ankommen.
 */
import { BestHits, candidateOf, queryPieces, scoreOf, type Candidate } from '../explorer/fuzzy'

/** So viele Treffer zeigt die Suche höchstens. */
export const SHOWN_FILE_HITS = 100

export interface FileHit {
  /** Relativ zur Umgebung, so wie ihn die Festplatte kennt. */
  path: string
  name: string
  /**
   * Der Ordner, nur wenn eine weitere Datei der Umgebung so heißt. `''` ist die
   * Umgebung selbst.
   */
  folder?: string
}

export interface FileHitResult {
  hits: FileHit[]
  /** Es passen mehr Dateien, als zu sehen sind. */
  more: boolean
}

interface IndexedFile extends Candidate {
  path: string
  /** Liegt in `.git` oder `node_modules`: steht hinter allen anderen Treffern. */
  buried: boolean
}

/** Ordner, deren Dateien man selten sucht. */
const BURIED = /(^|[\\/])(\.git|node_modules)[\\/]/

/** Weit genug unten, dass kein anderer Treffer dahinter rutscht. */
const BURIED_PENALTY = 1e12

export class FileIndex {
  private readonly files: IndexedFile[] = []
  private readonly nameCounts = new Map<string, number>()
  private pieces: string[] = []
  private best = new BestHits<IndexedFile>(SHOWN_FILE_HITS)

  /** Prüft nur die neuen Dateien gegen die laufende Suche. */
  add(paths: readonly string[]): void {
    for (const path of paths) {
      const file = { path, ...candidateOf(path), buried: BURIED.test(path) }
      this.files.push(file)
      const name = file.text.slice(file.nameStart)
      this.nameCounts.set(name, (this.nameCounts.get(name) ?? 0) + 1)
      this.rank(file)
    }
  }

  setQuery(input: string): void {
    this.pieces = queryPieces(input)
    this.best = new BestHits(SHOWN_FILE_HITS)
    for (const file of this.files) this.rank(file)
  }

  /**
   * Ohne Eingabe passt jede Datei und steht in der Reihenfolge der Liste,
   * die aus `.git` und `node_modules` dahinter.
   */
  private rank(file: IndexedFile): void {
    const penalty = file.buried ? BURIED_PENALTY : 0
    if (!this.pieces.length) return this.best.add(file, -penalty, 0)
    const score = scoreOf(file, this.pieces)
    if (score !== undefined) this.best.add(file, score - penalty, file.text.length)
  }

  result(): FileHitResult {
    const hits = this.best.values().map(({ path, text, nameStart }): FileHit => {
      const name = path.slice(path.lastIndexOf('/') + 1)
      if (this.nameCounts.get(text.slice(nameStart))! < 2) return { path, name }
      return { path, name, folder: path.slice(0, Math.max(0, path.lastIndexOf('/'))) }
    })
    return { hits, more: this.best.total > hits.length }
  }
}
