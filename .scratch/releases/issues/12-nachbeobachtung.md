---
stage: verify
---

# 12: Nachbeobachtung

**What to build:** Die Seite eines veröffentlichten Releases zeigt unter „Meldungen“, was danach zu ihm gemeldet wurde: die Tickets aus `follow_ups`; „Meldung zuordnen …“ fügt ein Ticket hinzu, nach dem Diff.

Plan: [Releases](../spec.md) · Entscheidungen D8, D21, D27; Festlegung 12. Clickdummy: Zustand `#veroeffentlicht` in `ReleaseSeite.vue`.

**Anforderungen:** A10

**Type:** task

**Blocked by:** 11

**Status:** ready-for-agent

Wartet auf 11 nur wegen der gemeinsamen Seite eines Releases.

## Abnahmekriterien

- [x] Die Seite eines veröffentlichten Releases listet je Meldung Titel, Typ und Stand als Wort und nennt die Zahl der offenen; ein Ticket, das es nicht gibt, heißt „nicht gefunden“.
  - Prüfung: standard · Komponententest mit offenem, erledigtem und fehlendem Ticket · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseFollowUps.test.ts › Liste › nennt je Meldung Titel, Typ und Stand als Wort und die Zahl der offenen, auch am Reiter · 64486a380
- [x] „Meldung zuordnen …“ sucht über die Tickets des Ordners und schreibt die Kennung nach dem Diff in `follow_ups`; ein schon zugeordnetes Ticket erscheint nicht doppelt (D27).
  - Prüfung: standard · Komponententest ordnet zu, sieht den Diff und einen Aufruf nur mit `follow_ups` · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseFollowUps.test.ts › Zuordnen › sucht das Ticket, zeigt den Diff und schreibt dann mit einem Aufruf nur `followUps` · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseFollowUps.test.ts › Zuordnen › bietet ein schon zugeordnetes Ticket nicht noch einmal an; der Stand der übrigen bleibt richtig · 64486a380
- [x] Eine Meldung lässt sich wieder entfernen, nach dem Diff. Von selbst kommt keine dazu.
  - Prüfung: standard · Komponententest entfernt eine Meldung · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseFollowUps.test.ts › Entfernen › schreibt nach dem Diff die Liste ohne die Meldung; der Fokus geht auf die nächste, zuletzt auf „Meldung zuordnen …“ · 64486a380
  - Beleg: befehl · `grep -rn followUpChange src`: Aufrufer sind nur `AssignFollowUpDialog.vue` und `FollowUpDiffDialog.vue` · 64486a380
- [x] Ein offenes Release hat den Reiter „Meldungen“ nicht (D32); sonst bleibt ein veröffentlichtes Release fest (D9).
  - Prüfung: standard · Komponententests für offenes und veröffentlichtes Release · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseFollowUps.test.ts › Stand des Releases (D9) › %s: kein Reiter „Meldungen“ · f8a61044f
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseFollowUps.test.ts › Stand des Releases (D9) › veröffentlicht: nur die Meldungen lassen sich ändern, nicht Kopf, Umfang und Freigabe · f8a61044f
- [x] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
  - Beleg: test · tests/unit/shared/i18n/i18n.test.ts › Katalog › Englisch hat dieselben Einträge wie Deutsch · 64486a380
  - Beleg: test · tests/lint/feste-texte.test.ts › Fester Text an der Oberfläche › kommt nur aus dem Katalog · 64486a380
  - Beleg: manuell · Katalogdateien `releases.ts` (de, en) gelesen: keine Erklärtexte · 64486a380
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-24 · Geschnitten nach Runde 1 des Clickdummys (D14 bis D28); vom Nutzer zum Bau freigegeben („Alles Baubare“).
- 2026-12-25 · gebaut in Welle 10 (Commits 7b2f17307, 62dfa1f55, e34da9563, 371218f8c), Prüfung am Ende. Auf 371218f8c grün: `quality:change`, `check:push -- --voll` (Einstieg unverändert 362.246 Bytes); `check:fast -- 991f67be9` mit Exit 1: 23.011 bestanden, zwei fremde Zeitüberschreitungen (`ProjectMapPage.test.ts`, `ProductStudio.test.ts`), allein wiederholt 14 von 14 grün. Live geprüft bei 1280 und 1030 px (suchen, Diff, „Zurück“, speichern, entfernen), Bilder vor den letzten beiden Commits, noch nicht im Ticket. „Meldungen“ ist ein Reiter, nur am veröffentlichten Release; Dialogarten `assign-follow-up`, `remove-follow-up`; die Ticketsuche heißt jetzt `ReleaseTicketSearch.vue` und dient Kriterien und Meldungen. Der Hauptprozess ließ an einem veröffentlichten Release schon nur `followUps` und die Release Notes zu. Abweichungen vom Clickdummy: Reiter heißt „Meldungen“ statt „Nachbeobachtung“; nicht am abgesagten Release; „1 von 3 offen“ statt „3 Meldungen“; Typ und Stand mit den Wörtern des Boards. Entscheidungen: offen heißt nicht erledigt und nicht verworfen, „nicht gefunden“ zählt nicht als offen; jede Änderung einzeln nach ihrem Diff; Entfernen nimmt jede Nennung. Katalog: `problems.fields.follow_ups` heißt jetzt „Meldungen“. Offen: derselbe danebengehende Klick bei offener Trefferliste vermutlich auch in „Kriterium hinzufügen …“ (10), Bilder ins Ticket, CI.
- 2026-12-25 · Übrige Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“). Offen, wartet auf die Entscheidung des Nutzers: Kriterium 4 („Meldungen“ ist ein Reiter statt eines Abschnitts „Nachbeobachtung“). „Von selbst kommt keine dazu“ ist nur am Code gelesen, ohne eigenen Test.
- 2026-12-25 · Der Nutzer hat entschieden (D32): „Meldungen“ bleibt ein Reiter des veröffentlichten Releases, kein Abschnitt „Nachbeobachtung“ wie im Clickdummy. Das vierte Kriterium nennt jetzt den Reiter.
- 2026-12-25 · Letztes Kriterium nach D32 belegt (CI-Lauf des Entwurfs „Entwurf grün“ auf 77966729a). Bilder des Reiters: `assets/12-nachbeobachtung-1.png` bis `-3.png`, die ersten beiden nach D30 auf f8a61044f neu aufgenommen.
