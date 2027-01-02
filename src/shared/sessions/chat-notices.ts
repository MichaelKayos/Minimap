/** Was der Nutzer über seine gespeicherten Chats wissen muss (remote-control/375). */
import * as v from 'valibot'

/**
 * Die Datei eines Chats ist nicht zu lesen (`corrupt`), eine neuere Fassung schrieb sie (`unsupported-version`), am Ende
 * fehlt etwas (`incomplete`), oder eine ältere App und diese haben beide an ihm weitergearbeitet (`two-versions`). `older-state`:
 * Aus dem alten Bestand gilt ein Stand, der nichts Neues sagt, aber andere Angaben hat, etwa eine zurückgelegte Kopie. Für
 * `draft-versions` gibt es getrennte Entwürfe der beiden Versionen. Für alle gilt `unsure`: Ob im alten Bestand noch Chats fehlen, weiß Minimap nicht mehr. Will der Nutzer sie haben,
 * übernimmt es sie beim nächsten Start (`next-start`). `copy-left`: Ein gelöschter Chat steht noch im alten Bestand, weil
 * der sich nicht ändern ließ; hier kommt er nicht zurück. `not-imported`: Der Abgleich mit einer
 * älteren App gelang nicht ganz und folgt beim nächsten Start. `not-moved`: Der Umzug in eigene Dateien scheitert, darum
 * lassen sich alle Chats lesen, aber nicht sichern. `list-broken`: Favoriten, Gelesen, Gruppen und Reihenfolge waren nicht
 * zu lesen, darum gilt ihr älterer Stand.
 */
export const chatNoticeReasons = [
  'corrupt',
  'unsupported-version',
  'incomplete',
  'two-versions',
  'draft-versions',
  'older-state',
  'unsure',
  'next-start',
  'copy-left',
  'not-imported',
  'not-moved',
  'list-broken'
] as const
const reason = v.picklist(chatNoticeReasons)

/** `name`: soweit bekannt; eine beschädigte Datei nennt nicht immer alles. */
export const chatNotice = v.object({ name: v.optional(v.string()), reason })
export type ChatNotice = v.InferOutput<typeof chatNotice>
