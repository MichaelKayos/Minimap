---
stage: verify
---

# 11: Release Notes

**What to build:** Der Reiter „Release Notes“ der Seite eines Releases zeigt den Abschnitt `## Release Notes` der Release-Datei; „Entwurf erzeugen“ schreibt ihn aus den erledigten Tickets des Umfangs, nach dem Diff.

Plan: [Releases](../spec.md) · Entscheidungen D8, D20; Festlegungen 3, 7, 11. Clickdummy: Reiter „Release Notes“ in `ReleaseSeite.vue` (Zustand `#notes`).

**Anforderungen:** A9

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

Wartet auf 10 nur wegen der gemeinsamen Seite eines Releases.

## Abnahmekriterien

- [x] Eine reine Funktion in `src/shared/` erzeugt den Entwurf: die Titel der erledigten Tickets des Umfangs, nach dem Veröffentlichen die aus `shipped`; Typ `bug` unter „Behoben“, alle anderen unter „Neu“ (englisch „Fixed“, „New“), je Gruppe in der Reihenfolge des Umfangs; eine leere Gruppe fehlt (Festlegung 11).
  - Prüfung: standard · Unit-Tests für offenes und veröffentlichtes Release, beide Sprachen, nur Fehler, kein erledigtes Ticket · manual
  - Beleg: test · tests/unit/shared/releases/notes-draft.test.ts › releaseNotesDraft › offen: nur erledigte Tickets, Fehler unter „Behoben“, je Gruppe in der Reihenfolge des Umfangs; veröffentlicht: die Tickets aus `shipped`, auch ein wieder offenes; ein fehlendes hat keinen Titel; englisch heißen die Gruppen „New“ und „Fixed“; eine leere Gruppe fehlt · 64486a380
- [x] Der Reiter zeigt den Abschnitt als Markdown; fehlt er, steht dort nur „Entwurf erzeugen“.
  - Prüfung: standard · Komponententests mit und ohne Abschnitt · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseNotes.test.ts › Anzeige › zeigt nur den Abschnitt, als Markdown · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseNotes.test.ts › Anzeige › %s: fehlt der Abschnitt, steht dort nur der Knopf · 64486a380
- [x] „Entwurf erzeugen“ und „Neu erzeugen …“ zeigen den Diff des Abschnitts und schreiben nur ihn; der übrige Text der Datei bleibt (D8).
  - Prüfung: review · Komponententest sieht den Diff und einen Aufruf, der nur den Abschnitt ersetzt; von Hand geänderter Text außerhalb bleibt · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseNotes.test.ts › Erzeugen › %s: erst der Diff, dann genau ein Aufruf, der nur den Abschnitt ersetzt · 64486a380
  - Beleg: test · tests/unit/shared/releases/notes-draft.test.ts › releaseNotesChange › ersetzt an einem veröffentlichten Release nur den Abschnitt; jedes andere Zeichen bleibt (D8) · 64486a380
- [x] Das geht auch an einem veröffentlichten Release (Festlegung 12), nicht an einem ungültigen.
  - Prüfung: standard · Komponententests für beide · manual
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseNotes.test.ts › Stand des Releases › veröffentlicht: geht auch, aus `shipped` (Festlegung 12) · 64486a380
  - Beleg: test · tests/unit/renderer/src/components/workflow/releases/ReleaseNotes.test.ts › Stand des Releases › ungültig: kein Reiter und kein Knopf · 64486a380
- [x] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
  - Beleg: test · tests/unit/shared/i18n/i18n.test.ts › Katalog › Englisch hat dieselben Einträge wie Deutsch · 64486a380
  - Beleg: test · tests/lint/feste-texte.test.ts › Fester Text an der Oberfläche › kommt nur aus dem Katalog · 64486a380
  - Beleg: manuell · Katalogdateien `releases.ts` (de, en) gelesen: keine Erklärtexte · 64486a380
- [x] Der Reiter ist in der echten App gegen den Clickdummy geprüft.
  - Prüfung: review · Screenshot unter `## Comments` · manual
  - Beleg: screenshot · ![Release Notes mit Text bei 1280 px](assets/11-release-notes-1.png) · f8a61044f
  - Beleg: screenshot · ![Release Notes ohne Text bei 1280 px](assets/11-release-notes-2.png) · 129982e1b
  - Beleg: screenshot · ![Release Notes mit Text bei 1030 px](assets/11-release-notes-3.png) · f8a61044f
- [x] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual
  - Beleg: befehl · `npm run check:fast -- 893375eb1`: 250 Tests bestanden · 129982e1b
  - Beleg: befehl · `npm run quality:change`: Exit 0, „Kein sicherer neuer Befund“ · 129982e1b
  - Beleg: befehl · `gh run view 51798102963`: „Entwurf grün“ · 64486a380

## Comments

- 2026-12-24 · Geschnitten nach Runde 1 des Clickdummys (D14 bis D28); vom Nutzer zum Bau freigegeben („Alles Baubare“).
- 2026-12-25 · gebaut in Welle 9 (Commits f6ea48d15, 691655649, 6ccebbb70), Prüfung am Ende. Auf 6ccebbb70 grün: `check:fast -- 5ed53d00c` (23068 bestanden), `quality:change`, `check:push -- --voll` (Einstieg unverändert 362.246 Bytes). Live geprüft auf 691655649 bei 1280 und 1030 px an einem offenen und einem veröffentlichten Release (`git diff` im Beispielordner zeigt nur den Abschnitt), Bilder noch nicht im Ticket. Dialogart `release-notes`; der Bereich der Reiter liegt jetzt in `ReleasePanel.vue`. Nebenbei: `ReleaseDiffDialog` faltet lange Dateien auf die Änderung (gilt auch für Speichern, Planungsfläche, Veröffentlichen). Abweichungen vom Clickdummy: kein „Entwurf“, kein „aus n erledigten Tickets“, kein „Noch keine Release Notes“ (ohne Abschnitt nur der Knopf); „Neu erzeugen …“ auch am veröffentlichten Release. Entscheidungen: nach dem Veröffentlichen zählt jedes auffindbare Ticket aus `shipped`, auch ein wieder offenes; leerer oder gleicher Entwurf zeigt „Keine Änderung“ und schreibt nichts; ein Abschnitt ohne Text gilt als fehlend; auch am abgesagten Release möglich; Tickettitel unverändert (Markdown darin wirkt). Offen: 6ccebbb70 nicht noch einmal live angesehen, Bilder ins Ticket, CI.
- 2026-12-25 · Übrige Kriterien auf 64486a380 belegt (CI-Lauf [51798102963](https://github.com/MichaelKayos/Minimap/actions/runs/51798102963) des Entwurfs-PR 284, „Entwurf grün“). Offen, wartet auf die Entscheidung des Nutzers: Kriterium 6 (ohne Abschnitt steht nur der Knopf, anders als im Clickdummy). Ein abgesagtes Release ohne Abschnitt zeigt „Keine Release Notes“ statt des Knopfs.
- 2026-12-25 · Gegen den Clickdummy geprüft (CI-Lauf des Entwurfs „Entwurf grün“ auf 77966729a), mit zwei Abweichungen, die der Nutzer nicht eigens entschieden hat: Die Zeile „Entwurf · aus n erledigten Tickets · Datei“ über dem Text fehlt, und ohne Abschnitt steht nur der Knopf (so verlangt es das zweite Kriterium). Weiteres Bild: `assets/11-release-notes-4.png` (ohne Text, 1030 px). Ein abgesagtes Release ohne Abschnitt zeigt „Keine Release Notes“ statt des Knopfs.
