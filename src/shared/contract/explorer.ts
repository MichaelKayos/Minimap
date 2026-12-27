/** Vertrag für den Bereich Explorer. */
import * as v from 'valibot'
import type { ExplorerListing } from '../explorer'
import type { DeleteOutcome } from '../explorer-delete'
import { FILE_REASONS } from '../file-problem'
import { event, message, request, schemaOf } from './define'
import { MAX_SHOWN_FOLDERS, entry, filledEntry, revision } from './values'

/** So viele Einträge löscht ein Aufruf höchstens. */
const MAX_DELETED = 10_000
/** So viele Einträge prüft `existingFiles` höchstens, die Kandidaten einer Zeile im Terminal. */
export const MAX_CHECKED_FILES = 64
/** Der Name der Session in „In … einfügen“; die Oberfläche kürzt ihn vorher. */
const MAX_INSERT_TITLE = 200

const listing = schemaOf<ExplorerListing>()(
  v.object({
    folder: v.string(),
    revision,
    entries: v.exactOptional(
      v.array(
        v.object({
          name: v.string(),
          kind: v.picklist(['folder', 'file']),
          link: v.exactOptional(v.picklist(['inside', 'outside', 'broken']))
        })
      )
    )
  })
)

const deleteOutcomes = schemaOf<DeleteOutcome[]>()(
  v.array(
    v.variant('result', [
      v.object({ path: v.string(), result: v.literal('deleted') }),
      v.object({ path: v.string(), result: v.literal('gone') }),
      v.object({ path: v.string(), result: v.literal('refused') }),
      v.object({ path: v.string(), result: v.literal('no-trash') }),
      v.object({
        path: v.string(),
        result: v.literal('failed'),
        reason: v.picklist(FILE_REASONS),
        leftAs: v.optional(v.string())
      })
    ])
  )
)

export const explorer = {
  linkTarget: request('explorer.link-target', {
    in: entry,
    reads: true,
    out: v.nullable(v.object({ path: v.string(), kind: v.picklist(['folder', 'file']) }))
  }),
  /**
   * Die Ordner, die der Explorer gerade zeigt, relativ zur Umgebung. Für jeden
   * neuen kommt sein Inhalt über `listing`, danach bei jeder Änderung. Dort
   * vorher anmelden.
   */
  showFolders: message('explorer.show-folders', {
    in: v.pipe(v.array(entry), v.maxLength(MAX_SHOWN_FOLDERS)),
    reads: true
  }),
  listing: event('explorer.listing', listing, { role: 'state' }),
  /**
   * Zeigt das Rechtsklick-Menü einer Datei oder eines Ordners, auch für die
   * Kopfzeile der Vorschau. `canInsert`: „In Session einfügen“ ist wählbar.
   * Wählt man es, kommt der Pfad über `insertChosen` zurück, sofern es den
   * Eintrag noch gibt. `insertTitle`: der Name der Session, in die eingefügt
   * wird; der Eintrag nennt ihn. `canOpenBeside`: ebenso „Rechts daneben öffnen“ und
   * „Darunter öffnen“ über `besideChosen`, mit der Seite des neuen Feldes. `newSession`: „Neue Session mit Datei…“ steht im Menü
   * (nur Dateien im Explorer, session-templates/08); gewählt kommt der Pfad
   * über `newSessionChosen`. `newSessionFiles`: so viele markierte Dateien
   * nimmt er mit, ohne Angabe eine (session-templates/10); ab zwei nennt der
   * Eintrag ihre Zahl. `inPane`: Die Datei steht schon in einem Feld (app-rahmen/39): „Feld aktivieren“ erscheint
   * und kommt über `activateChosen` zurück, die beiden „daneben“-Einträge sind aus.
   */
  showMenu: message('explorer.show-menu', {
    in: v.object({
      path: entry,
      canInsert: v.boolean(),
      insertTitle: v.optional(v.pipe(v.string(), v.maxLength(MAX_INSERT_TITLE))),
      imported: v.optional(v.boolean()),
      canOpenBeside: v.boolean(),
      reload: v.optional(v.boolean()),
      paneLocked: v.optional(v.boolean()),
      paneLayout: v.optional(v.picklist(['free'])),
      paneTab: v.optional(v.boolean()),
      inPane: v.optional(v.boolean()),
      newSession: v.boolean(),
      newSessionFiles: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_DELETED)))
    }),
    reads: true
  }),
  insertChosen: event('explorer.insert-chosen', v.string(), { role: 'command' }),
  /** „Feld aktivieren“: Die Datei steht schon in einem Feld (`inPane`). */
  activateChosen: event('explorer.activate-chosen', v.string(), { role: 'command' }),
  /** „In neuem Tab öffnen“ an einer Datei (app-rahmen/92): ihr Pfad, wie bei `activateChosen`. */
  newTabChosen: event('explorer.new-tab-chosen', v.string(), { role: 'command' }),
  paneLockChosen: event('explorer.pane-lock-chosen', v.string(), { role: 'command' }),
  /** „Neu laden“ im Kopfmenü der Vorschau (`reload`). */
  reloadChosen: event('explorer.reload-chosen', v.string(), { role: 'command' }),
  paneLayoutChosen: event(
    'explorer.pane-layout-chosen',
    v.object({ path: v.string(), action: v.picklist(['move', 'balance', 'tab']) }),
    { role: 'command' }
  ),
  besideChosen: event('explorer.beside-chosen', v.object({ path: v.string(), edge: v.picklist(['right', 'bottom']) }), {
    role: 'command'
  }),
  newSessionChosen: event('explorer.new-session-chosen', v.string(), { role: 'command' }),
  /** „Terminal hier öffnen“ an einem Ordner (terminal/46): sein Pfad relativ zur Umgebung. */
  terminalChosen: event('explorer.terminal-chosen', v.string(), { role: 'command' }),
  /** „Im Studio öffnen“ an einer HTML-Datei (design-studio/08): ihr Pfad relativ zur Umgebung. */
  importChosen: event('explorer.import-chosen', v.string(), { role: 'command' }),
  originChosen: event('explorer.origin-chosen', v.string(), { role: 'command' }),
  studioChosen: event('explorer.studio-chosen', v.string(), { role: 'command' }),
  /** „Löschen …“ im Menü: Was gelöscht wird und die Rückfrage dazu bestimmt die Oberfläche. */
  deleteChosen: event('explorer.delete-chosen', v.string(), { role: 'command' }),
  /**
   * Welche Einträge Dateien der Umgebung sind (terminal/59: Dateipfade im
   * Terminal). Je Eintrag in derselben Reihenfolge der Eintrag der
   * vorhandenen Datei, so geschrieben wie auf der Platte (unter Windows etwa
   * `src/foo.ts` für `Src/Foo.ts`); ein Ordner, ein fehlender Eintrag und
   * einer außerhalb der Umgebung sind `null`.
   */
  existingFiles: request('explorer.existing-files', {
    in: v.pipe(v.array(filledEntry), v.maxLength(MAX_CHECKED_FILES)),
    out: v.array(v.nullable(filledEntry)),
    reads: true
  }),
  /**
   * Löscht die Einträge, ohne zu fragen: Gefragt hat die Oberfläche. Ohne
   * `permanent` in den Papierkorb. Das Ergebnis je Eintrag, in derselben Reihenfolge.
   */
  delete: request('explorer.delete', {
    in: v.object({ paths: v.pipe(v.array(filledEntry), v.maxLength(MAX_DELETED)), permanent: v.boolean() }),
    out: deleteOutcomes
  })
}
