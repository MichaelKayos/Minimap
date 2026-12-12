---
resolved_from: ready-for-agent
stage: verify
---

# 05: Seite „Inbox“ zum Lesen

**What to build:** Zeile „Inbox“ in der Seitenleiste und eine Seite mit Liste, Filtern, Suche, Verlauf und Details, wie im Clickdummy; zunächst nur lesend.

**Type:** task

**Blocked by:** 04

**Status:** resolved

Plan: [spec.md](../spec.md), §7, Q27, Q29, Q31. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [x] Zeile „Inbox“ unter „Alle Sessions“ und „Features“; zeigt die Zahl offener Chats (Q29).
- [x] Liste mit Filtern „Braucht dich“, „Ungelesen“, „Alle“, „Archiv“ und Suche nach Titel, Teilnehmer und Referenz; je Zeile Titel, Zeit, letzter Absender mit Ausschnitt, ein Zustandswort, „n neu“ und erste Referenz.
- [x] Verlauf als Zeilen ohne Blasen und Avatare, in einer linksbündigen Lesespalte; Markdown sicher gerendert, ohne rohes HTML und ohne Anfragen nach außen (§9.1).
- [x] Details als Leiste: über dem Verlauf, daneben erst bei genug Breite; Öffnen verschiebt den Verlauf nicht; × schließt.
- [x] Leerer Zustand nur mit „Neuer Chat“ und „Agent anlegen“ (Q27); schmale Breite zeigt Liste oder Verlauf mit Zurück.
- [x] Texte nur aus dem Katalog, DE und EN; Statuswörter immer als Wort.
- [x] Komponententests; e2e mit Fixture-Chats unter `fixtures/agent-inbox/`.

## Comments

- Gelesene Seite, Navigation, Suchfilter, Verlauf und Detailleiste gebaut. Die Lesezeichen gelten in diesem Stand bis zum nächsten Öffnen des Fensters. Dialoge, Schreibaktionen, Zustellwörter und die gemeinsame Aufmerksamkeitszählung folgen in 06, 07, 10 und 11.
- Der gezielte Komponententest bestand mit vier Fällen. Die erste Runde meldete drei Slot-Zugriffe ohne Klammernotation und eine falsche Leerzeichenerwartung im Test. Beides korrigiert.
- Fake-E2E mit Dateivorlage aufgenommen. E2E und visueller Abgleich der laufenden App stehen für die gemeinsame Abnahme aus.

- Typprüfung, oxlint und ESLint bestanden. Die vier Komponententests bestanden. Die Schnellprüfung meldete drei bekannte `FontFace`-Fehler und einmal `expected length 3, got 2` in `explorer/watch.test.ts:180`. Die Explorer-Suite bestand danach im Ticket- und im Ausgangsstand jeweils 10/10.

- Der integrierte Lint-Lauf meldete den Artefaktfall außerhalb des Switches. Pfadreferenzen verwenden jetzt eine vollständige Zuordnung ihrer Aktionen.

- Fake-E2E mit externen Fixture-Chats und Sichtvergleich bei 1280 und 1030 px bestanden. Lesezustand bleibt bislang fensterlokal; Auswahl eines gemeinsamen Inbox-Roots für verknüpfte Worktrees ist offen.

- Nachprüfung auf `cd76dd7d`: Vier Komponententests und Fake-E2E 40 mit externer Chat-Fixture, Verlauf und ein- und ausblendbarer Detailleiste (`run-EYlr9E`) bestanden. Der vorherige Sichtvergleich bei 1280 und 1030 px ist vermerkt. 04 ist geschlossen. Abnahme bestanden.

- Gesamtprüfung: `EnvironmentView.drawer.test.ts:276` scheitert unter Windows beim Öffnen des Workspace-Umschalters aus einem Feld mit `expected null not to be null`. Dieselbe Prüfung scheitert im unveränderten Checkout von `cd76dd7d` (12 bestanden, 1 fehlgeschlagen). Die Inbox-Prüfungen waren grün.
