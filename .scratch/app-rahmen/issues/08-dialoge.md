# 08: Dialoge im Hauptprozess

**Früher:** `i18n/03`

**What to build:** Alle `dialog.showMessageBox` und ihre Knöpfe über den Katalog. Bezug: [Plan](../specs/i18n.md), Abschnitt 3.

Dateien: `menu.ts`, `quit.ts`, `stop-from-window.ts`, `stop-question.ts`, `open-environment.ts`, `message-box.ts`. Texte mit Namen (`„${title}“ beenden?`) werden Funktionen im Katalog; die Anführungszeichen stehen dort, nicht am Aufruf. Die Reihenfolge der Knöpfe und `cancelId`/`defaultId` ändern sich nicht.

**Blocked by:** 06

**Status:** resolved

- [x] Kein deutscher Text der Art A mehr in diesen Dateien
- [x] `stop-question.test.ts` und weitere vorhandene Tests prüfen beide Sprachen
- [x] Englische Fragen nutzen gerade Anführungszeichen, deutsche „…“

## Comments

- Umgesetzt 4. Dezember 2026: Abschnitt `dialogs` im Katalog für `menu.ts`, `quit.ts`, `stop-from-window.ts`, `open-environment.ts` und die Meldungen in `explorer/context-menu.ts`. `stop-question.ts` und `message-box.ts` haben selbst keinen Text. Knöpfe, `defaultId` und `cancelId` sind unverändert.
- Offen: `stop-question.test.ts` prüft keinen Text (die Frage kommt fertig herein), darum gibt es dort nichts in zwei Sprachen zu prüfen. Die Texte beider Sprachen prüft `src/shared/i18n/i18n.test.ts` (gleiche Einträge, Anführungszeichen). Die Dialoge selbst nicht in der laufenden App auf Englisch angesehen.
- Nachtrag: `stop.test.ts` prüft jetzt Frage und Text von „Beenden“ aus dem Fenster in beiden Sprachen („fragt in der Sprache der App“, läuft nur unter Windows wie der ganze Block). `stop-question.test.ts` bekommt die Frage fertig und prüft keinen Text; dort ist nichts zu ändern.
