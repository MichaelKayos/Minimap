# 48: Zustand des Checkouts in der Statusleiste

**What to build:** Neben dem Branch zeigt die Statusleiste, wie es um den Checkout steht: „sauber“ in Grün oder „n Änderungen“, dazu Konflikte, voraus und zurück zum Upstream und eine laufende Operation (Rebase, Merge …). Nur, wenn Git verfügbar ist.

**Type:** task

**Status:** claimed

Entscheidung: [ADR 0017](../../../docs/adr/0017-git-status-in-der-statusleiste.md). Baut den Anfang des Git-Ports aus [worktree-management/03](../../worktree-management/issues/03-git-zugang.md).

## Entwurf

Ein Aufruf `git --no-optional-locks status --porcelain=v2 --branch -z` je Fenster, zwei Sekunden nach dem Ende des vorigen. Die laufende Operation aus Dateien im Git-Ordner. Anzeige in dieser Reihenfolge, jeweils nur, wenn sie zutrifft:

- `Rebase läuft` (auch Merge, Cherry-pick, Revert, Bisect), gelb
- `n Konflikte`, rot
- `n Änderungen` (vorgemerkt, geändert und neu zusammen), violett; ohne Änderungen und Konflikte `sauber`, grün
- `↑n` türkis und `↓m` orchidee zum Upstream; ohne Upstream nichts

## Abnahmekriterien

- [x] Sauberer Checkout: „sauber“ („clean“) in Grün neben dem Branch.
- [x] Mit Änderungen: „1 Änderung“ / „n Änderungen“ („1 change“ / „n changes“).
- [x] Konflikte, voraus und zurück und eine laufende Operation erscheinen nur, wenn sie zutreffen; voraus und zurück haben ihre Bedeutung als Wort im Tooltip. Änderungen, ↑ und ↓ je in eigener Farbe (Stufen-Töne Violett, Türkis, Orchidee).
- [x] Ohne Git, mit zu altem Git, außerhalb eines Repos oder bei einem Fehler des Aufrufs zeigt die Statusleiste nur den Branch wie bisher; nie „sauber“.
- [x] Die Abfrage sperrt den Index nicht (`--no-optional-locks`) und holt nichts aus dem Netz.
- [x] Das Lesen der Ausgabe ist eine reine Funktion in `src/shared/git/` mit Fällen unter `fixtures/git/`.
- [x] Port `GitCli` mit Adapter auf der Plattform und Ersatzteil für Unit-Tests und E2E.
- [ ] macOS: Ohne Command Line Tools öffnet sich kein Dialog zur Installation (offen für einen Mac).

## Comments

**2026-12-10:** Umgesetzt. `npm run check` grün (5630 Tests), `npm run quality:change -- --base HEAD`: keine neuen Befunde. Für einen grünen Lauf auf Wunsch des Nutzers zwei fremde unbenutzte Exporte entfernt (`OptionSummaryItem` aus 947331f9, `GroupTitles` aus bb0799d7). Änderungen, ↑ und ↓ haben auf Wunsch des Nutzers je eine Farbe, in Stufen-Tönen, weil Gelb, Blau, Grün und Grau nach DESIGN.md Status meinen; „sauber“ in Grün war ausdrücklich gewünscht.

Offen: das Kriterium macOS (braucht einen Mac), darum bleibt das Ticket in „Bauen“. Nicht in der laufenden App geprüft; die Anzeige ist mit Komponententests geprüft. Unter Windows läuft ein echter Test durch Suche, Worker, `git.exe` und Auswertung (`win32.test.ts`, „git unter Windows, echt“). macOS und Linux nur mit Ersatz; `check:full` (E2E) nicht gelaufen.
