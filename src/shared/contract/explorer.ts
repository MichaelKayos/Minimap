/** Vertrag für den Bereich Explorer. */
import * as v from 'valibot'
import type { ExplorerListing } from '../explorer'
import { event, message, request, type } from './define'
import { MAX_SHOWN_FOLDERS, path } from './values'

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
   * Eintrag noch gibt. `canOpenBeside`: ebenso „Daneben öffnen“ über
   * `besideChosen`. `newSession`: „Neue Session mit Datei…“ steht im Menü
   * (nur Dateien im Explorer, session-templates/08); gewählt kommt der Pfad
   * über `newSessionChosen`.
   */
  showMenu: request('explorer.show-menu', {
    in: v.object({ path, canInsert: v.boolean(), canOpenBeside: v.boolean(), newSession: v.boolean() }),
    out: type<void>()
  }),
  insertChosen: event('explorer.insert-chosen', type<string>()),
  besideChosen: event('explorer.beside-chosen', type<string>()),
  newSessionChosen: event('explorer.new-session-chosen', type<string>())
}
