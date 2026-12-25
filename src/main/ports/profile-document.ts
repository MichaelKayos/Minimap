import type { StoredRead, StoredWrite } from './stored-content'

/**
 * Eine Datei im Profil, ungelesen: Das Fachmodul prüft, was es liest (Valibot); scheitert Lesen oder Schreiben,
 * bekommt es den Grund. `update` ändert die ganze Datei in einem Schritt.
 */
export interface ProfileDocument {
  read(): StoredRead
  update(change: (current: unknown) => unknown): StoredWrite
}
