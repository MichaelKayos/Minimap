# 33: Was dich braucht, im ganzen Workflow

**Früher:** `ai-workflow/33`

**What to build:** Von Raster über Features bis zur Karte ist zuerst zu sehen, wo eine Session dich braucht.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Feature-Zeilen zeigen „N braucht dich“ (Gelb) und „N läuft“ und stehen damit oben; der Knopf „Features“ im Raster zeigt die Zahl, die dich braucht.
- [x] Das Board zählt „braucht dich“ und „läuft“ getrennt; eine Karte mit wartender Session hat den gelben Rahmen der Kachel und das Wort.
- [x] In einer Spalte stehen Karten, die dich brauchen, zuerst.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Grundlage (7. Dezember 2026): Der Store leitet aus den verknüpften Sessions je Ticket den Zustand ab (`sessionState`: needs-you, free, running, ended, none), zählt „braucht dich“ und „läuft“ getrennt je Board (`boardAttention`), je Feature (`attentionOf`) und für den Knopf „Features“ (`needsYouTotal`) und sortiert wartende Karten zuerst (`sortForColumn`). Die Anzeige in Raster, Feature-Liste, Board und Karte fehlt noch.
- Übersicht (erstes Kriterium, 7. Dezember 2026): Feature-Zeilen zeigen „N braucht dich“ (Gelb, mit Punkt und gelbem Rahmen der Zeile) und „N läuft“ (Blau) aus `attentionOf`; Features, die dich brauchen, stehen oben, danach die mit laufender Session. Der Knopf „Features“ im Raster steht abgesetzt vor „Beendet“ und „Archiv“ und zeigt „N braucht dich“ aus `needsYouTotal`. Nicht im Fenster geprüft; Board und Karte macht ein anderer Teil.
- Board (UI/UX-Runde): Zähler „N braucht dich“ (gelb) und „N läuft“ (blau) mit Wort, als Filter wie im Raster; Karten und Listenzeilen mit wartender Session haben gelben Rahmen und warmen Grund wie die Kachel, dazu das Wort; in jeder Spalte stehen sie zuerst (`sortForColumn`).
- Board-Teil geprüft (Screenshot mit wartender Session, E2E). Offen: Die Hinweise „N braucht dich“ an den Feature-Zeilen und die Zahl am Knopf „Features“ sind gebaut, aber noch nicht im Fenster mit einer wartenden Session am Ticket gesehen; darum Status unverändert.
