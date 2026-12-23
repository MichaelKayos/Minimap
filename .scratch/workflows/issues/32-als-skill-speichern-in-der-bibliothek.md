---
stage: verify
---

# 32: „Als Skill speichern …“ in der Bibliothek

**What to build:** Das Menü einer Definition bietet „Als Skill speichern …“, „Skill aktualisieren …“ und „Skill entfernen …“ mit Dialog (Ziele, Sprache, Diff, Befunde), und die Zeile zeigt den Zustand als Wort.

**Type:** task

**Blocked by:** 31

**Status:** ready-for-agent

Plan: [workflows-als-skills](../specs/workflows-als-skills.md) · S10, S12, S15–S17 · Einstieg `src/renderer/src/components/workflows/` (Library), `src/renderer/src/workflows/library.ts`, Texte in `src/shared/i18n/de/` und `en/`

## Abnahmekriterien

- [x] Die Einträge stehen nur bei veröffentlichten Definitionen; „Skill aktualisieren …“ und „Skill entfernen …“ nur, wenn ein Ziel eingerichtet ist.
  - Prüfung: standard · Menü bei Entwurf, veröffentlicht ohne und mit Skill · studio
- [x] Der Dialog wählt die Ziele nach den verbundenen Anbietern vor (Claude: `.claude/skills/`; Codex, Gemini und andere: `.agents/skills/`), jedes abwählbar; die Sprache ist mit der der App vorbelegt.
  - Prüfung: standard · Vorwahl mit je einem verbundenen Anbieter · studio
- [x] Der Dialog zeigt den Diff je Ziel und die Befunde aus 30; Formfehler sperren „Speichern“, Hinweise nicht. Keine erklärenden Sätze, Status als Wort.
  - Prüfung: review · Fokus im ersten Feld, Fokus kehrt nach dem Schließen zurück, Diff sichtbar · studio
- [x] Die Zeile der Definition zeigt *aktuell*, *veraltet* oder *abweichend*; bei zwei Zielen mit verschiedenem Zustand den ungünstigeren.
  - Prüfung: standard · je Zustand ein Bildschirmfoto · studio
- [x] Eine E2E-Journey speichert einen veröffentlichten Workflow als Skill, veröffentlicht eine neue Fassung, sieht *veraltet* und aktualisiert nach Diff.
  - Prüfung: review · Journey nach `docs/howto/e2e-journey.md`, Fake-Anbieter · manual

## Comments

20.12.2026 · Übergabe an den Autopilot.

20.12.2026 · Gebaut in Welle 4 (`bc367d808` … `b11376b1b`), Prüfung am Ende. Neueste Fassung nach Versionsname (Zahlen numerisch); Wort und Menü nur an der neuesten veröffentlichten, nicht archivierten Fassung. „Verbunden“ heißt aktive Anbieterinstanz (`providers.targets`). Das Zeilenwort wird in der App-Sprache gelesen, ein Skill in der anderen Sprache gilt dort als veraltet. Offen: kein `check:fast` auf dem letzten Commit (gemeinsames `node_modules` defekt), Screenshots je Zustand bei 1280 und 1030 px.

20.12.2026 · Prüfung am Ende (Reviews, Live-Prüfung bei 1280 und 1030 px, Feinschliff). Nachgebessert: Zeilenwort und Dialogsprache folgen der Sprache des eingerichteten Skills (ein Skill in der anderen Sprache ist *aktuell*, nicht *veraltet*); ohne gelesene Zeile keine Skill-Einträge im Menü; Dialog scrollt nicht mehr ins Leere (`6536ec9fd`); Vorlagen unter der Komplexitätsgrenze, Abstände nach DESIGN.md. Archivieren betrifft nur den Entwurf, die veröffentlichte Fassung bleibt; ihr Skill bleibt verwaltbar (`skills-archiv.test.ts`). Bildschirmfotos: Live-Prüfung im Scratchpad der Sitzung. Offen (P2, Nutzerentscheidung): zweites Ziel erst nach dem Diff des ersten sichtbar; Diff mit leerer Zeilenspalte und ganzer Datei; *veraltet* sieht wie *aktuell* aus; Zeilen frischen nach Änderungen auf der Platte nicht auf; Ollama wählt `.agents/skills/` vor; Skills gelöschter Workflows ohne Weg zum Entfernen. CI: grün auf `44275edc5` ([Lauf 50672176149](https://github.com/MichaelKayos/Minimap/actions/runs/50672176149)).

21.12.2026 · Politur nach der Impeccable-Kritik (23/40, `.impeccable/critique/`, lokal) und den offenen P2: Zeile zählt fehlende Ziele („1 von 2“) und nennt die installierte Fassung („veraltet · v1“), liest beim Fokus und „Aktualisieren“ neu (F2, F3, F9), gleiche Kartenhöhe (F8), Untertitel mit Fassung im Menü (F17), Agenten an den Pfaden (F4), ungewählte Ziele eingeklappt (F11), Entfernen zeigt die Handarbeit, die wegfällt (F6), Tastenhinweise (F13, nicht im Namen der Knöpfe), englische Texte (F14), Ollama wählt kein Ziel vor. Geprüft: Unit-Tests der Bereiche (823), Typprüfung, oxlint, oxfmt, E2E `jobs/14-ablaeufe-fuer-agenten-entwerfen` lokal 3/3. CI: grün auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875)). Von Hand: Skill-Dialog bei 1030 px mit beiden Zielen und Diff, Einrichtungsdialog mit Skill-Gruppe.
