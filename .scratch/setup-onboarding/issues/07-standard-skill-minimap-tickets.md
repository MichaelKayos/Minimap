---
stage: verify
---

# 07: Standard-Skill `minimap-tickets` in „Projekt einrichten …“

**What to build:** „Projekt einrichten …“ bietet mit einem nicht vorbelegten Haken den Skill `minimap-tickets` an, der Tickets unter `.scratch/`, Status, Prüfspalte und Abnahme für Agenten ohne Minimap erklärt.

**Type:** task

**Blocked by:** workflows/30, workflows/31

**Status:** ready-for-agent

Plan: [workflows-als-skills](../../workflows/specs/workflows-als-skills.md) · S14 (b) · ADR 0035 · Einstieg `src/main/setup/`, Inhalte in `src/shared/setup/content/de/` und `en/`

## Abnahmekriterien

- [x] Der Haken ist nicht vorbelegt; ohne ihn schreibt die Einrichtung nichts unter `.claude/` oder `.agents/`.
  - Prüfung: review · Einrichtung ohne Haken lässt beide Ordner unberührt · studio
- [x] Mit Haken zeigt der Dialog die neuen Ordner `.claude/skills/minimap-tickets/` und `.agents/skills/minimap-tickets/` und schreibt sie mit Marker, sodass Zustände und Entfernen wie in workflows/31 gelten.
  - Prüfung: review · Zustand nach dem Schreiben *aktuell*; ein vorhandener fremder Ordner gleichen Namens bleibt unberührt · manual
- [x] Der Inhalt entsteht aus den Anleitungen der Einrichtung in der gewählten Sprache, verlinkt `AGENTS.md` und `docs/agents/` statt sie zu kopieren und besteht die Prüfung aus workflows/30.
  - Prüfung: standard · Prüfung ohne Formfehler in beiden Sprachen · manual

## Comments

20.12.2026 · Manuelle Prüfung (Person, Prüftiefe critical): „Projekt einrichten …“ ohne Haken ausführen und sehen, dass `.claude/` und `.agents/` unberührt bleiben.

20.12.2026 · Übergabe an den Autopilot.

20.12.2026 · Gebaut in Welle 4 (`99776dd65` … `ad2028acf`), Prüfung am Ende. Die Einrichtung legt einen Ordner nur im Zustand `missing` an, jeder andere bleibt unberührt (`skip`). Nur mit `CLAUDE.md` verweist der Skill auf `CLAUDE.md`. Der Router reicht `standardSkillFolders` herein, weil `.fallowrc.main.jsonc` `setup → workflow` sonst nicht erlaubt. Offen: `ad2028acf` ohne Format, Tests und fallow (gemeinsames `node_modules` defekt), keine Oberfläche für Zustand oder Entfernen nach der Einrichtung.

20.12.2026 · Prüfung am Ende (Reviews, Live-Prüfung, Feinschliff). Nachgebessert: der Fehlergrund eines Skill-Ordners ist ein geschlossener Wert und wird übersetzt (`d3d3db312`); Ticket-Ordner oder Projektname mit `"`, `\` oder Zeilenumbruch bricht die Planung nicht mehr (`739eeba65`); Dialog läuft mit Haken nicht mehr über (`6536ec9fd`). Grenze (vom Nutzer so entschieden): keine Oberfläche zeigt den Zustand von `minimap-tickets` nach der Einrichtung oder entfernt ihn; Zustände und Entfernen gelten über den Marker wie in workflows/31, belegt in `tests/unit/main/setup/tickets-skill.test.ts`. Offen (P2): das Feld zeigt keine Anzahl und kein Zustandswort; Schreiben der Einrichtung läuft nicht in der Warteschlange der Bibliothek. CI: grün auf `44275edc5` ([Lauf 50672176149](https://github.com/MichaelKayos/Minimap/actions/runs/50672176149)).

21.12.2026 · Politur nach der Impeccable-Kritik (23/40, `.impeccable/critique/`, lokal) und den offenen P2: Skill-Block als vierte gerahmte Gruppe mit Zahl („N neu“/„schon da“) und Agenten an den Pfaden (F10), Schreiben über dieselbe Warteschlange wie die Bibliothek. Geprüft: Unit-Tests der Bereiche (823), Typprüfung, oxlint, oxfmt, E2E `jobs/14-ablaeufe-fuer-agenten-entwerfen` lokal 3/3. CI: grün auf `bfc50cdf7` ([Lauf 50776838875](https://github.com/MichaelKayos/Minimap/actions/runs/50776838875)). Von Hand: Skill-Dialog bei 1030 px mit beiden Zielen und Diff, Einrichtungsdialog mit Skill-Gruppe.
