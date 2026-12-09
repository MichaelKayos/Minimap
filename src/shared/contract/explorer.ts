/** Vertrag für den Bereich Explorer. */
import * as v from 'valibot'
import type { ExplorerListing } from '../explorer'
import type { DeleteOutcome } from '../explorer-delete'
import { event, message, request, type } from './define'
import { MAX_SHOWN_FOLDERS, filledPath, path } from './values'

/** So viele Einträge löscht ein Aufruf höchstens. */
const MAX_DELETED = 10_000

export const explorer = {
  /**
   * Die Ordner, die der Explorer gerade zeigt, relativ zur Umgebung. Für jeden
   * neuen kommt sein Inhalt über `listing`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  showFolders: message('explorer.show-folders', { in: v.pipe(v.array(path), v.maxLength(MAX_SHOWN_FOLDERS)) }),
  listing: event('explorer.listing', type<ExplorerListing>()),
  /**
   * Zeigt das Rechtsklick-Menü einer Datei oder eines Ordners, auch für die
   * Kopfzeile der Vorschau. `canInsert`: „In Session einfügen“ ist wählbar.
   * Wählt man es, kommt der Pfad über `insertChosen` zurück, sofern es den
   * Eintrag noch gibt. `canOpenBeside`: ebenso „Rechts daneben öffnen“ und
   * „Darunter öffnen“ über `besideChosen`, mit der Seite des neuen Feldes. `newSession`: „Neue Session mit Datei…“ steht im Menü
   * (nur Dateien im Explorer, session-templates/08); gewählt kommt der Pfad
   * über `newSessionChosen`. `newSessionFiles`: so viele markierte Dateien
   * nimmt er mit, ohne Angabe eine (session-templates/10); ab zwei nennt der
   * Eintrag ihre Zahl.
   */
  showMenu: request('explorer.show-menu', {
    in: v.object({
      path,
      canInsert: v.boolean(),
      canOpenBeside: v.boolean(),
      newSession: v.boolean(),
      newSessionFiles: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_DELETED)))
    }),
    out: type<void>()
  }),
  insertChosen: event('explorer.insert-chosen', type<string>()),
  besideChosen: event('explorer.beside-chosen', type<{ path: string; edge: 'right' | 'bottom' }>()),
  newSessionChosen: event('explorer.new-session-chosen', type<string>()),
  /** „Löschen …“ im Menü: Was gelöscht wird und die Rückfrage dazu bestimmt die Oberfläche. */
  deleteChosen: event('explorer.delete-chosen', type<string>()),
  /**
   * Löscht die Einträge, ohne zu fragen: Gefragt hat die Oberfläche. Ohne
   * `permanent` in den Papierkorb. Das Ergebnis je Eintrag, in derselben Reihenfolge.
   */
  delete: request('explorer.delete', {
    in: v.object({ paths: v.pipe(v.array(filledPath), v.maxLength(MAX_DELETED)), permanent: v.boolean() }),
    out: type<DeleteOutcome[]>()
  })
}
