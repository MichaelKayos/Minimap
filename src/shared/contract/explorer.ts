/** Vertrag für den Bereich Explorer. */
import * as v from 'valibot'
import type { ExplorerListing } from '../explorer'
import { event, message, request, type } from './define'

export const explorer = {
  /**
   * Die Ordner, die der Explorer gerade zeigt, relativ zur Umgebung. Für jeden
   * neuen kommt sein Inhalt über `listing`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  showFolders: message('explorer.show-folders', { in: v.array(v.string()) }),
  listing: event('explorer.listing', type<ExplorerListing>()),
  /**
   * Zeigt das Rechtsklick-Menü einer Datei oder eines Ordners, auch für die
   * Kopfzeile der Vorschau. `canInsert`: „In Session einfügen“ ist wählbar.
   * Wählt man es, kommt der Pfad über `insertChosen` zurück, sofern es den
   * Eintrag noch gibt. `canOpenBeside`: ebenso „Daneben öffnen“ über
   * `besideChosen`.
   */
  showMenu: request('explorer.show-menu', {
    in: v.object({ path: v.string(), canInsert: v.boolean(), canOpenBeside: v.boolean() }),
    out: type<void>()
  }),
  insertChosen: event('explorer.insert-chosen', type<string>()),
  besideChosen: event('explorer.beside-chosen', type<string>())
}
