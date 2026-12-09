---
sessions: ["5716db53-222d-4856-9312-698c19f7a1a9"]
---

# 48: Features in Epics gruppieren

**What to build:** Grundlage für Epics: das Board liest `epic:` aus der `spec.md` eines Features und `epics` aus der Workflow-Konfiguration, schreibt die Konfiguration ohne Verlust unbekannter Schlüssel zurück, und Doku und Vorlagen kennen den Begriff.

**Type:** task

**Status:** ready-for-agent

## Hintergrund

Im Spiel-Repo (`yet-another-game`) lagen 43 Feature-Ordner unter `.scratch/`, viele davon klein oder nur Teil eines größeren Ganzen (Farm, Welt, Charaktere, Geschichte, Zuschauer und Steuerung, Darstellung, Plattform). Eine Gruppierung in sieben Gruppen machte die Feature-Landkarte sofort lesbar: Arbeitsstand, Warteschlange und Abhängigkeiten pro Gruppe statt pro Ordner.

Dort wurde die Gruppe zuerst als Zwischenordner (`.scratch/<gruppe>/<feature>/issues/`) gebaut. Das passt nicht zum Tracker-Format: Minimap und `docs/agents/issue-tracker.md` kennen nur Feature → Tickets. Am Ende wurden die Gruppen selbst zu Features, und die früheren Features wurden zu „Bereichen“ darin (`areas/`, `specs/`, ein gemeinsamer `issues/`-Ordner). Das kostet die feine Zuordnung: Aus dem Board lässt sich nicht mehr sehen, zu welchem Teil ein Ticket gehört, und Tickets mussten umnummeriert werden.

Gewünscht ist die Gruppierung als Ansicht, nicht als Ordnerebene: Features bleiben so, wie der Tracker sie kennt, und das Board fasst sie zu **Epics** zusammen, wo man das möchte. Epics sind Container für thematisch zusammengehörige Features; ein Feature muss in keinem Epic liegen.

## Entscheidungen

Das Grilling vom 9. Dezember 2026 hat alle offenen Fragen entschieden; die 19 Entscheidungen stehen in [`../spec.md`](../spec.md) unter „Epics (Ticket 48)“. Die Arbeit ist geteilt (Entscheidung 16):

- **48** (dieses Ticket): Daten und Doku, Entscheidungen 1–4 und 17.
- [49](49-epic-karten-in-der-feature-uebersicht.md): Epic-Karten in der Feature-Übersicht.
- [50](50-epics-anlegen-und-features-zuordnen.md): Epics anlegen, bearbeiten, löschen und Features zuordnen.
- [51](51-epics-oberflaeche-pruefen.md): Oberfläche auf macOS und Windows prüfen.
- [52](52-board-ueber-ein-epic.md): Board über alle Tickets eines Epics (später).

Nicht gewollt: ein Zwischenordner im Dateisystem, Tickets, die direkt an einem Epic hängen, verschachtelte Epics, ein eigenes Statuswort für Epics, eine Zuordnung in `workflow.json`. `**Blocked by:**` ändert sich nicht: Es nennt weiter Tickets, auch über Epic-Grenzen (`sessions/28`).

## Abnahmekriterien

- [x] Eine Entscheidung zu den offenen Fragen steht in diesem Ticket unter `## Comments` oder in einer Spezifikation unter `specs/`, bevor gebaut wird (Triage zu `ready-for-agent`). Sie steht in `spec.md` des Bereichs, „Epics (Ticket 48)“.
- [ ] Das Feature-Modell (`src/shared/workflow/`) trägt das Epic aus `epic: "<id>"` in der Frontmatter der `spec.md`. Ein Feature ohne die Zeile oder ohne `spec.md` hat kein Epic. Ein Test zeigt beides.
- [ ] Die Workflow-Konfiguration liest `epics` als Liste von `{ id, title, description }` in ihrer Reihenfolge, aus `.minimap/workflow.json` wie aus der lokalen Konfiguration. Ungültige Einträge (ID nicht nach Entscheidung 17, doppelte ID, Titel fehlt oder zu lang) fallen weg, die übrigen bleiben; ein Test zeigt das.
- [ ] Beim Schreiben der Konfiguration (Repo-Datei und lokal) bleiben `epics` und alle Schlüssel erhalten, die die App nicht kennt, auf oberster Ebene und in den Einträgen von `epics`, hinter den bekannten in ihrer bisherigen Reihenfolge. Ein Test schreibt eine Datei mit unbekannten Schlüsseln über „Workflow konfigurieren“ zurück und findet sie unverändert.
- [ ] Ein Feature, dessen `epic:` keinen Eintrag in `epics` hat, ist im Modell als unbekanntes Epic erkennbar (ID ohne Titel), nicht still ohne Epic.
- [ ] Die Zuordnung steht nur in der `spec.md` (Entscheidung 2); `docs/agents/issue-tracker.md` sagt das. Verschieben oder Umbenennen eines Feature-Ordners ändert seine Zuordnung nicht.
- [ ] `docs/agents/issue-tracker.md` beschreibt `epic:` in der `spec.md` und `epics` in `workflow.json` (Felder, Regeln, unbekannte Schlüssel bleiben). `GLOSSARY.md` hat einen Eintrag **Epic** und führt „Epic“ beim Eintrag *Feature* nicht mehr unter *Avoid*; in diesem Repo fasst ein Epic Bereiche zusammen.
- [ ] Die eingebauten Anleitungen unter `src/shared/setup/content/` (de, en) und die Startvorlagen in `src/shared/workflow/builtin-templates.ts`, die Features anlegen, nennen `epic:` als optionale Zeile.
- [ ] `npm run check` ist grün.

## Comments

### Grilling, 9. Dezember 2026

Entscheidungen stehen in `.scratch/workflow-board/spec.md` unter „Epics (Ticket 48)“. Keine offenen Fragen mehr. Befunde aus dem Code, die für die Umsetzung zählen:

- Features werden in `src/main/workflow/read.ts` (`readWorkflow`, `featureContents`) erkannt; Titel und Beschreibung kommen aus `featureInfo` (`src/shared/workflow/markdown.ts`), die Beschreibung nur aus der Frontmatter.
- Frontmatter wird feldweise geändert (`setField`, `removeField` in `markdown.ts`), der Rest der Datei bleibt.
- `repoConfigText` (`src/main/workflow/repo-config.ts`) baut ein festes Objekt und lässt unbekannte Schlüssel heute weg; `normalizeConfig` (`src/shared/workflow/config.ts`) und die lokale Konfiguration (`src/main/workflow/config-store.ts`) ebenso.

GLOSSARY.md hat seit dem 9. Dezember 2026 die Einträge **Epic** und **Feature Backlog**; „Epic“ steht beim Eintrag *Feature* nicht mehr unter *Avoid*. Der Glossar-Teil des Doku-Kriteriums ist damit erledigt, `docs/agents/issue-tracker.md`, die eingebauten Anleitungen und die Startvorlagen fehlen noch.
