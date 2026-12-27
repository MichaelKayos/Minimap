---
stage: verify
---

# 09: „Neues Ticket …“ im Release

**What to build:** „Neues Ticket …“ auf einer Bahn legt ein Ticket an und nimmt es in den Umfang des Releases; ein Feature ist möglich, aber nicht nötig: Ohne Feature liegt das Ticket im Sammel-Feature „Ohne Feature“.

Plan: [Releases](../spec.md) · Entscheidungen D3, D17, D22, D26; Festlegung 13. Clickdummy: „Neues Ticket …“ in `Dialoge.vue` (Zustand `#neues-ticket`); der Pfad `releases/tickets/` dort ist durch D26 ersetzt.

**Anforderungen:** A11

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

Nutzt das Anlegen von Tickets des Boards und den Eimer des Imports (`imported_bucket: "without-feature"`); teilt `PlanungsFlaeche` und die gesammelten Änderungen mit 07.

Einstieg: `components/workflow/NewTicketDialog.vue` mit `use-ticket-create`, Op `workflow.create-ticket` in `src/shared/contract/workflow.ts` (`feature` ist dort Pflicht), `createTicket` in `src/main/workflow/write-ticket.ts`. Den Eimer findet heute nur der Import (`IMPORTED_BUCKET` in `src/shared/workflow/import/existing.ts`, Ordnername in `import/plan.ts`, `spec.md` in `import/render.ts`); ein Finden-oder-Anlegen außerhalb des Imports gibt es noch nicht und entsteht hier, vom Import mitbenutzt.

## Abnahmekriterien

- [x] Der Dialog fragt Titel, Typ und ein Feature (frei wählbar, auch „ohne Feature“) und zeigt den Pfad der Datei, die entsteht.
  - Prüfung: standard · Komponententest mit und ohne Feature sieht den jeweiligen Pfad · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseTicketDialog.test.ts › Dialog › fragt Titel, Typ und Feature und zeigt ohne Feature den Pfad im neuen Ordner · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseTicketDialog.test.ts › Dialog › zeigt mit Feature den Pfad mit dessen nächster Nummer · 64486a380
- [x] Mit Feature entsteht das Ticket wie auf dem Board (`needs-triage`, nächste freie Nummer, Format aus `docs/agents/issue-tracker.md`).
  - Prüfung: standard · Test mit Fake der Ports vergleicht die geschriebene Datei · manual
  - Beleg: test · tests/unit/main/workflow/without-feature.test.ts › Ticket mit Feature › schreibt die nächste freie Nummer mit needs-triage im Format des Trackers · 64486a380
- [x] Ohne Feature entsteht es im Ordner mit `imported_bucket: "without-feature"`; fehlt der Ordner, legt Minimap ihn mit Namen und `spec.md` des Imports an, und ein späterer Import findet ihn (D26, Festlegung 13).
  - Prüfung: review · Tests: Ordner fehlt, Ordner vorhanden (auch mit englischem Namen), anschließender Import legt keinen zweiten an · manual
  - Beleg: test · tests/unit/main/workflow/without-feature.test.ts › Ticket ohne Feature › legt den fehlenden Ordner mit Namen und spec.md des Imports an (%s) · 64486a380
  - Beleg: test · tests/unit/main/workflow/without-feature.test.ts › Ticket ohne Feature › findet den vorhandenen Ordner %s am Marker · 64486a380
  - Beleg: test · tests/unit/main/workflow/without-feature.test.ts › Import danach › nimmt denselben Ordner und legt keinen zweiten an (App danach: %s) · 64486a380
- [x] Das neue Ticket steht danach als `ticket`-Eintrag in den gesammelten Änderungen des Releases (D16); steht sein Feature oder dessen Epic schon im Umfang, kommt kein Eintrag dazu (D5).
  - Prüfung: standard · Komponententests für beide Fälle · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseTicketDialog.test.ts › Umfang › nimmt das Ticket als ungespeicherte Änderung auf, sobald das Board es gelesen hat · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseTicketDialog.test.ts › Umfang › bekommt keinen Eintrag, wenn das %s schon im Umfang steht · 64486a380
- [x] Die Karte eines Tickets aus dem Sammel-Feature nennt „ohne Feature“ statt des Ordnernamens; das Board zeigt es wie jedes Ticket.
  - Prüfung: standard · Komponententest der Karte; Board-Test mit dem Sammel-Feature · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseTicketDialog.test.ts › Umfang › nimmt ein Ticket ohne Feature auf; die Karte nennt „ohne Feature“ statt des Ordners · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/WorkflowBoard.test.ts › zeigt ein Ticket aus „Ohne Feature“ wie jedes andere (releases/09) · 64486a380
- [x] Schlägt das Anlegen fehl, bleibt der Dialog mit dem Grund offen und der Umfang unverändert.
  - Prüfung: standard · Komponententest mit Fake, der einen Grund liefert · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/NewReleaseTicketDialog.test.ts › Fehler › lässt bei %j den Dialog mit dem Grund offen, der Umfang bleibt · 64486a380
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
- 2026-12-25 · gebaut in Welle 7 (Commits 541314faf, 587077da2), Prüfung am Ende. Auf 587077da2 grün: `check:fast -- b6e6cbf48` (25298 bestanden), `quality:change`, `check:push -- --voll`, Journey `release-anlegen` 1 von 1 mit dem Schritt „Neues Ticket …“ ohne Feature (nicht rot gezeigt). Vertrag `workflow.create-ticket`: `feature` ist `string | null`. Abweichungen vom Clickdummy: „ohne Feature #01“ ersetzt den Ordnernamen im Verweis (auch auf der Seite, bei den Risiken und bei „Veröffentlichen …“) statt einer Plakette; keine Typ- und Spaltenhinweise (Erklärtexte); kein „Session starten“ im Dialog. Zu wissen: der Eintrag im Umfang entsteht erst, wenn das Board die neue Datei gelesen hat; die Pfadvorschau kennt nur Feature-Ordner; lässt sich die `spec.md` von „Ohne Feature“ beim Import nicht schreiben, scheitern dessen Tickets mit dem Grund; englisch „no feature“ auf der Karte, „Without feature“ in der Auswahl. Offen: Live-Prüfung mit Bildern, CI.
- 2026-12-25 · Alle Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“); in die Prüfspalte. Den Typ `bug` bietet der Dialog nicht an.
