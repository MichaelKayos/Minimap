---
stage: build
---

# 75: M15 · Arbeitsstände und Worktrees in beide Richtungen verknüpfen

**What to build:** Vorhaben und konkrete Arbeitskopien unabhängig auswählen und zuordnen. Bisherige Worktree-Aktionen und Schutzregeln bleiben innerhalb der gemeinsamen Ansicht erhalten.

**Type:** task

**Blocked by:** 57, 74

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Arbeitsstand ohne Worktree, unzugeordneter Worktree, mehrere Vorhaben je Arbeitskopie und mehrere Arbeitskopien je Vorhaben sind in beiden Richtungen auffindbar. Die Verknüpfung ändert weder Besitzer noch Ticketstatus oder Rechte.
- [x] Vorschau, aktuelle Arbeitskopie und Schreibziel der Session bleiben getrennt. Nur eine bewusste Auswahl wechselt das Ziel. Weder Navigation noch Verknüpfen senden Kontext, verschieben laufende Prozesse oder ändern Git-Dateien.
- [ ] Im Hauptbereich bleiben Basis, Pfad, Branch, Sessions, Commits, Dateien und Diff erreichbar. Neue Session im Hauptordner, in bestehendem oder neuem Worktree mit und ohne Arbeitsstand prüfen. Bei mehreren Treffern ist die Auswahl explizit.
- [ ] Öffnen, Pfad kopieren, Terminal, Vorbereiten, Zusammenführen, Aufräumen, Worktree entfernen und fehlenden Eintrag entfernen behalten die bisherigen Dialoge, Verfügbarkeits- und Sperrregeln. Den Hauptordner niemals wie einen entfernbaren Worktree behandeln.
- [ ] Beim Entfernen, Archivieren oder Löschen einer Seite bleibt die andere erhalten. Nach Ersetzen eines Pfads dürfen weder Zuordnung noch Datei- oder Exportziel auf die neue Kopie übergehen. Nach Neustart veraltete Verweise anzeigen.
- [ ] Projektwechsel, Rücknavigation und neue Sessions erhalten den jeweils richtigen Arbeitsordner. Verspätete Tests bleiben der ursprünglichen Ausführung zugeordnet. Suchtreffer und Rückkehr aus dem Chat öffnen die erwartete Ansicht.

- [ ] D51 · Bei aktuell gewähltem feature/git-panel einen Chat aus der Vorschau von main starten. „Session in main“ und die abweichende aktuelle Arbeitskopie bleiben am Eingabefeld sichtbar. Weder Start noch Versand ändern den aktuellen Branch.

## Comments

Welle 2 · [D46 und Ausgestaltung](../specs/m15-entscheidungen.md) · [Projektidentität](../research/m15/48-projekt.md) · [Weg 02](../prototype/m15/clickdummy.html#2). Der Prototyp zeigt die Zuordnung mit Beispieldaten. Die reale Verhaltensgleichheit ist im Produkt separat zu belegen. [Gemeinsame Prüfschritte](../specs/m15-plan.md).

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

18.12.2026 · Gebaut in Welle 7 (e51bc692c bis 6a84ab5ba), Prüfung am Ende. Neue Session mit und ohne Arbeitsstand sowie die ausdrückliche Wahl bei mehreren Treffern baut 58 auf dem Modell aus `checkout-selection.ts`. Die aktuelle Arbeitskopie gilt je Umgebung und überdauert keinen Neustart. Den echten D51-Weg belegt nur E2E oder eine Live-Prüfung.

18.12.2026 · Gesamtprüfung: Nacharbeit: 1266df31d (Zuordnungen mit Prüfungen statt Casts), 9b19bf99f (gelöschter Stand verschwindet aus der Worktree-Ansicht), 3f24f64d6 („Neuer Arbeitsstand“ legt an und ordnet zu; Rückweg). Offen: 75.3, kein Test für eine neue Session in neuem Worktree mit Arbeitsstand. 75.4, keine M15-Prüfung der Worktree-Aktionen über die neue Gruppe. 75.5, kein Test, dass Export- und Importziel einen ersetzten Pfad ablehnen (`exchange-target.ts`, S-08). 75.6, aktuelle Arbeitskopie überdauert keinen Neustart, Rückkehr aus dem Chat ohne Test, rechte Ansicht je Projekt (S-28). 75.7, D51-Weg nur E2E oder live. Grenze: S-07, Besitzer und Ticketstatus ohne eigene Assertion. Von Hand: D51 mit feature/git-panel, Worktree-Aktionen aus der Gruppe. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · S-28 und S-75 zu 75.6, bleibt offen: Die rechte Ansicht je Projekt wird nicht gemerkt. Ein Fenster zeigt ein Projekt, der Ordnerwechsel öffnet ein zweites Fenster; die Ansicht über das Schließen und Öffnen zu halten, braucht gespeicherten Zustand und ist eine Produktentscheidung. Nicht gebaut. Die übrigen offenen Kriterien (75.3 bis 75.5, 75.7) sind unverändert. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.

19.12.2026 · S-28/S-75 gebaut (Nutzerentscheid „je Projekt merken“; fdaed2c93, b42f34282, f1a7ccb09, f598a971e, Merge 043d0710b): Die Wahl der rechten Seitenleiste (Session oder Shell) steht je Projekt in `right-sidebar.json`, Schlüssel ist der Pfad der Umgebung des Fensters aus dem Hauptprozess; beim Öffnen des Fensters kommt sie zurück, wenn die Session noch öffnbar und nicht schon in einem Feld ist bzw. die Shell noch läuft, sonst bleibt die Leiste leer. Studio-Folgen hat Vorrang. Tests: `right-sidebar-store.test.ts`, `app.test.ts`, `sidebar-memory.node.test.ts`, `right-sidebar-memory.test.ts`. Ungeprüft: echtes Schließen und Öffnen, Neustart (Shells kommen dann nicht zurück), E2E. Kriterien bleiben bis zum E2E- oder Live-Nachweis offen.
