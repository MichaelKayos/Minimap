---
stage: verify
---

# 57: Umgebung und Dateien in der Begleitfläche

**What to build:** Ein Reiter **Umgebung** in der Begleitfläche einer Agenten-Session (`NativeWorkspace.vue`, `NativeCompanions.vue`): wo die Session arbeitet und welche Dateien sie erzeugt hat, wie die Seitenleiste der Claude-Desktop-App. Die Hintergrundaufgaben folgen in 58.

**Plan:** Entscheidungen 6 und 7 der [Spec](../spec.md); Entwurf `NativeEnvironment.vue` im [Clickdummy](../prototype/umgebung/README.md), ohne den Abschnitt Hintergrundaufgaben.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Reiter **Umgebung** steht in der Begleitfläche neben Vorschau, Änderungen und Team (`Companion` in `use-native-desk.ts`); die Wahl bleibt je Session gespeichert wie bei den anderen Reitern (`nativeCompanions`).
  - Prüfung: standard · Komponententest: Reiter wählen, Fläche neu einhängen, Reiter bleibt gewählt · studio
- [x] Abschnitt **Umgebung**: „Lokal“, Ordner mit übergeordnetem Pfad, Branch, Repository, die übrigen Worktrees je eine Zeile mit Branch, **Anweisungen**, **Gedächtnis**. Daten aus Environment-, Git-Branch- und Worktree-Store; ohne Git entfallen Branch, Repository und Worktrees.
  - Prüfung: standard · Komponententests mit Fakes: mit Git, ohne Git, Session im Worktree · studio
- [x] **Anweisungen** zeigt die Datei `AGENTS.md` oder `CLAUDE.md` im Ordner der Session und öffnet sie; fehlt beides, öffnet **Hinzufügen** eine neue `AGENTS.md` im Editor, geschrieben erst beim Speichern. **Gedächtnis** steht nur, wenn der Anbieter einen Gedächtnisordner des Projekts hat (Claude Code), und öffnet dessen `MEMORY.md`; Minimap schreibt dort nichts.
  - Prüfung: standard · Tests: Datei vorhanden, fehlend, Codex ohne Gedächtnis; kein Schreibzugriff ohne Speichern · studio
- [x] Zeilen öffnen ihr Ziel: Ordner im Explorer, Branch in der Git-Leiste, Repository im Browser.
  - Prüfung: standard · Komponententest: Klick ruft die jeweilige Aktion · studio
- [x] Abschnitt **Dateien**: was die Session angelegt, geändert oder gelöscht hat, aus derselben Abfrage wie der Umfang „Session“ der Änderungsprüfung (`use-native-changes.ts`), mit Name, Ordner, Statuswort (`nativeChanges.state`) und +/−-Zeilen, unter 420 px Breite ohne Zeilenzahlen. Ein Klick öffnet die Datei (gelöschte nicht), **Änderungen prüfen** wechselt zum Reiter Änderungen. Ohne Dateien kein Abschnitt.
  - Prüfung: standard · Komponententests: Liste, gelöschte Datei, leer, Wechsel zu Änderungen · studio
- [x] Beide Listen zeigen höchstens vier Einträge, den Rest hinter „n weitere anzeigen“. Lange Namen kürzen mit Auslassung; unter 820 px liegt die Begleitfläche über dem Chat.
  - Prüfung: standard · Reine Logik als `*.node.test.ts` (Kürzung, Sortierung), Breiten mit `npm run live` · studio
- [x] Texte im Katalog (de, en) unter `nativeEnvironment`; keine erklärenden Sätze.
  - Prüfung: standard · Lint-Test „feste Texte“ grün · studio

## Comments

Clickdummy: [prototype/umgebung](../prototype/umgebung/README.md) (`npm run clickdummy -- native-agent-sessions/umgebung`), vom Nutzer am 2026-12-19 angenommen.

2026-12-19: Übergabe an den Autopilot.

Entscheidung im Lauf, 2026-12-22: Die Zeile Ordner (und die Worktree-Zeilen) zeigt den Ordner im eigenen Dateibaum von Minimap (`useExplorerStore().showEntry`), nicht im Dateimanager des Systems. Ordner außerhalb der Umgebung sind nicht wählbar.

Entscheidung im Lauf, 2026-12-22: **Hinzufügen** öffnet eine neue `AGENTS.md` im Ordner der Session im normalen Editor, als leere Datei, die es noch nicht gibt (`useEditingStore().startNewFile`, `createEditModel().startNew`). Geschrieben wird erst beim Speichern, mit `expectedHash: null`: Entsteht die Datei inzwischen, überschreibt das Speichern sie nicht still, sondern meldet die Änderung von außen wie jeder Editor.

2026-12-22: Gebaut in Welle 1 (implement-feature auf PR #165), Commits 4fe44a13b..1ed718516, zusammengeführt in c67e53514. Prüfung am Ende.

Entscheidung im Lauf, 2026-12-22: Der Reiter heißt in der Oberfläche **Umgebung** (en Environment), als einzige Ausnahme zur Glossarregel „Ordner“; GLOSSARY.md nennt die Ausnahme und den Begriff **Begleitfläche**.

2026-12-22: Spec-, Integrations- und Standardprüfung (je ein unabhängiger Prüfer) ohne P0; alle P1 und die P2 bis auf das Zählen mehrerer Felder mit derselben neuen Datei behoben (64972ddbb..8eb4b02fa, zusammengeführt in 3aeb7a206).

2026-12-22: Zur Prüfung (Spalte `verify`). Abgehakt nach dem grünen CI-Lauf 51170585233 des Commits b9a47bbfd (`CI grün`; Typprüfung, Unit-Tests mit Abdeckung, fallow, ESLint, Linux-E2E der betroffenen Specs, Probe Entfernen). Lokal auf knappem Speicher nur die schmale Schleife: berührte Unit-Tests, schmale Typprüfung, oxlint, eslint, Lint-Tests `feste-texte` und `reichweite-der-shells`, `npm run quality:change` ohne neuen Befund; `check:fast` und E2E lokal nicht (Speicher). Danach Aufräumrunde (Wiederverwendung, Vereinfachung, Effizienz, Tiefe; 74866ada6..3c187c4d4, zusammengeführt in b9a47bbfd).

Offen: Kriterium 6 nicht abgehakt, die Breiten (420 px ohne Zeilenzahlen, Kürzung langer Namen, unter 820 px über dem Chat) sind nicht mit `npm run live` geprüft; dazu braucht es eine laufende Agenten-Session. Von Hand prüfen: Reiter Umgebung gegen den Clickdummy bei 1280 und 1030 px; Hinzufügen → AGENTS.md tippen und speichern, die Zeile zeigt danach die Datei; Gedächtnis bei Claude Code öffnet `MEMORY.md` im Standardprogramm, bei Codex fehlt die Zeile; Repository öffnet die https-Adresse.

Bekannte Restpunkte (P2, offen): Zwei Felder mit derselben neuen Datei, schließt eines, endet der Neu-Modus auch im anderen. Die Zeile Branch öffnet nur die Git-Leiste, ohne den Branch hervorzuheben. Das Gedächtnis kennt Claude Codes Kürzung sehr langer Projektpfade nicht.

2026-12-23: Main zusammengeführt (bb7d9a707; Konflikte in `host-parts.ts`, `GLOSSARY.md`, Test-Harness). Versuch, Kriterium 6 mit `npm run live` zu prüfen: Eine im Terminal gestartete, beendete Session öffnet nur die Leseansicht ohne Begleitfläche; der Reiter erscheint erst in einer in Minimap gestarteten Session. Kriterium 6 bleibt offen. Restpunkte als Tickets 94, 95 und 96.

2026-12-23: Kriterium 6 mit `npm run live` geprüft, in einer in Minimap gestarteten Claude-Code-Session (haiku) in einem Probeordner mit Git, einem Worktree und einer Datei mit langem Namen. Begleitfläche 520 px: Statuswort und +/−; 419 und 320 px: ohne Zeilenzahlen; lange Datei- und Ordnernamen mit Auslassung. Arbeitsbereich 1100 px: Begleitfläche neben dem Chat; 819 und 700 px: über dem Chat. Höchstens vier Einträge belegen die Unit-Tests von `limited`. Alle Kriterien abgehakt.
