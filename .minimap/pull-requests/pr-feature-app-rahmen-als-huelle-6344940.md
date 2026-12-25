---
schema_version: 3
id: "pr-feature-app-rahmen-als-huelle-6344940"
title: "App-Rahmen als reine Hülle: Regionen, Ansichten und Beiträge über die Plugin-API"
stage: "refinement"
claim:
  status: "claimed"
  since: "2026-12-24T10:07:28.115Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/app-rahmen-als-huelle"
base: "main"
worktree: ".claude/worktrees/feature-app-rahmen-als-huelle"
created_at: "2026-12-24T10:07:28.115Z"
updated_at: "2026-12-25T09:54:05.967Z"
github:
  number: 357
  url: "https://github.com/MichaelKayos/Minimap/pull/357"
  node_id: "PR_kwDOWAAyNc8AAAABZxz1MA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "ready-for-dev"
    - "stage:refinement"
  milestone: null
  head_sha: "56602db7aff36e878e9425233f8cd2882e9f2f29"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "conflicting"
  merge_state: "dirty"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 0
    failing: 0
    pending: 0
    skipped: 0
    failing_names: []
  additions: 4506
  deletions: 13
  changed_files: 87
  commits: 38
  comments: 1
  closing_issues: []
  created_at: "2026-12-24T10:18:26Z"
  updated_at: "2026-12-25T09:54:04Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-25T09:54:05.967Z"
---

# App-Rahmen als reine Hülle: Regionen, Ansichten und Beiträge über die Plugin-API

`pr-feature-app-rahmen-als-huelle-6344940` · [#357](https://github.com/MichaelKayos/Minimap/pull/357) · Stufe: refinement

## Worum es geht

Der Rahmen der Oberfläche kennt heute seine Fachbereiche: `components/frame/` importiert 46 Komponenten anderer Bereiche, und Sessions, Board, Explorer, Einstellungen und Kosten umgehen die Plugin-API. Ziel ist ein Rahmen, der nur Regionen und Register kennt; die Kernbereiche melden sich als feste Kern-Erweiterungen an, und eine Erweiterung kann eine Ansicht je Typ ersetzen. Dieser PR hält in der Stufe `design` den Plan dazu; Code ändert er noch nicht.

## Tickets

**Gebaut wird zusammen mit #369** (Umbau der Zielarchitektur, Entscheidung 76): eine Sitzung, beide Branches bleiben, an jedem Meilenstein kommt der Stand von #369 hierher. #369 geht zuerst nach `main`, dieser PR danach.

Geschnitten am 24.12.2026 unter `.scratch/oberflaechen-architektur/issues/`, bei offenen Gates G2, G3 und G5 (Entscheidung 59). **Erster Schritt:** Lauf 1 einer Orchestrator-Sitzung mit `implement-feature` auf diesem PR (Entscheidung 75): die Tickets 03, 04, 07, 16 bis 20 und 73 bis 75. Ticket 76 entfällt, und Ticket 02 ist auf `main` schon gebaut (Entscheidung 77). Daneben Ticket 12 (Terminal-Versuch) in einer Sitzung mit Luis.

Status: 50 `ready-for-agent`, 10 `ready-for-human` (12, 13, 14, 15, 39, 44, 67, 69, 70, 71; Gates und Sitzungen mit dem Nutzer), 4 `needs-info` (62, 64, 65, 66; sie warten auf den Entwurf aus Ticket 13); 68 entfällt. Die Blocker aus früheren Plänen im selben Bereich (02, 03, 04, 07) sind nachgeprüft und `ready-for-agent`.

Vorarbeit 12 bis 15 und 76 · Stufe 0: 16 bis 20 · Stufe 1: 21 bis 27 · Stufe 2: 28 bis 33 · Stufe 3: 34 bis 39 · Stufe 4: 40 bis 43 und 72 · Stufe 5: 44 bis 61 · Stufen 6 und 7: 62, 63 · Importe ohne Stufe: 64 bis 66 · Bibliothek: 67 bis 71 (Wegfindung) und 73 bis 75 (sofort). Ticket 15 blockiert alles ab Stufe 1, Ticket 39 („weiter oder parken“) die Stufen 4 bis 7. Gebaut wird direkt auf diesem PR; er bleibt Draft (Entscheidung 74).

- `.scratch/oberflaechen-architektur/issues/12-terminal-versuch-ueber-den-ansichts-vertrag.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/13-entwurf-ziel-je-art-von-beitrag.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/14-adr-rahmen-als-huelle.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/15-pruefungen-und-gate-urteil.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/16-liste-rahmen-und-gemeinsam.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/17-zone-des-rahmens-mit-erlaubnisliste.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/18-importeure-der-rahmen-stores.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/19-module-des-rahmens-aus-fachordnern.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/20-fachdateien-ohne-region-aus-dem-rahmen.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/21-ansichtsregister-und-views.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/22-viewhost-und-ansichts-vertrag.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/23-lebensdauer-und-rueckfrage.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/24-ausfall-einer-ansicht.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/25-schmale-api-des-rahmens.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/26-feste-kern-erweiterungen-anlegen.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/27-main-pages-aus-dem-register.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/28-linke-leiste-und-ribbon-aus-dem-register.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/29-gemerkte-bereiche-offen.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/30-ersetzen-je-ansichtstyp.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/31-explorer-zieht-vollstaendig-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/32-kosten-vollstaendig-und-ersetzbar.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/33-probe-erweiterung-ribbon-und-ersetzung.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/34-gespeicherte-felder-offen.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/35-inhalte-der-felder-aus-dem-register.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/36-rechte-leiste-aus-dem-register.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/37-titel-und-statuswort-eines-inhalts.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/38-probe-erweiterung-feld-und-rechte-leiste.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/39-weiter-oder-parken.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/40-statusleiste-aus-beitraegen.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/41-titelzeile-behaelter-fuer-kern-erweiterungen.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/42-quellen-der-suche-als-beitrag.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/43-ein-wirt-fuer-dialoge-hinweise-fehler.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/44-invarianten-der-sessions.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/45-sessions-raster-und-uebersicht-als-ansichten.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/46-sessions-stores-und-composables.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/47-sessions-dialoge.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/48-terminal-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/49-board-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/50-workflows-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/51-vorschau-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/52-arbeitsstaende-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/53-einstellungen-ziehen-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/54-autopilot-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/55-agentenzugriff-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/56-projektkarte-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/57-import-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/58-whiteboard-zieht-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/59-konten-ziehen-um.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/60-worktrees-und-git-dialoge.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/61-folger-der-umgebung-als-beitraege.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/62-behaelter-nach-mass-in-faehigkeiten.md` · offen · `needs-info`
- `.scratch/oberflaechen-architektur/issues/63-rezepte-und-leere-erlaubnisliste.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/64-einrichtung-und-start-ohne-importe.md` · offen · `needs-info`
- `.scratch/oberflaechen-architektur/issues/65-suche-und-ui-ohne-importe.md` · offen · `needs-info`
- `.scratch/oberflaechen-architektur/issues/66-importe-ohne-art-von-beitrag.md` · offen · `needs-info`
- `.scratch/oberflaechen-architektur/issues/67-bibliothek-befund-statt-annahme.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/68-bibliothek-versuch-nuxt-ui.md` · entfällt · `wontfix`
- `.scratch/oberflaechen-architektur/issues/69-bibliothek-problem-und-ziel-nachschaerfen.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/70-bibliothek-gate-urteil.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/71-bibliothek-anforderungen.md` · offen · `ready-for-human`
- `.scratch/oberflaechen-architektur/issues/72-stapel-des-fensters-aus-beitraegen.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/73-regel-fuer-die-ansage-von-fehlern.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/74-return-focus-als-vorgabe.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/75-loadingnotice-ins-rezept.md` · offen · `ready-for-agent`
- `.scratch/oberflaechen-architektur/issues/76-schnitt-des-stores-view-als-entwurf.md` · offen · `ready-for-agent`

## Änderungen

- Plan `.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md`: Befund mit Zahlen, Anforderungen A1 bis A21, Entwurf mit Einteilung je Ordner, Entscheidungen 1 bis 57, Anforderung A22, Stufen, Gates
- `.scratch/oberflaechen-architektur/spec.md`: beide Pläne gelistet
- Plan `.scratch/oberflaechen-architektur/specs/komponenten-bibliothek.md`: Anliegen, gezählter Stand, Fakten zu Nuxt UI, vier Entscheidungen
- `.scratch/erweiterungen/spec.md`: Querverweis auf den Plan
- `docs/review/plan-app-rahmen-als-huelle-2026-12-24.md` und `…-2026-12-24-2.md`: zwei unabhängige Prüfungen des Plans für G1 bis G3, unverändert
- `.scratch/oberflaechen-architektur/prototype/feste-erweiterungen/`: Clickdummy für G4, Einstellungen › Erweiterungen mit den festen Zeilen in vier Fassungen
- `GLOSSARY.md`: „Ansicht (Oberfläche)“ und „Region“
- `.scratch/oberflaechen-architektur/research/zuordnung-stores-composables.md`: Entwurf der Zuordnung für A13
- `.scratch/oberflaechen-architektur/issues/12` bis `76`: 65 Tickets, 57 zum Rahmen und 8 zur Bibliothek (68 entfällt); die Tickets 02, 03, 04 und 07 nachgeprüft
- `docs/review/plan-komponenten-bibliothek-2026-12-24.md`: unabhängige Prüfung des Plans der Bibliothek für G1 und G2, unverändert
- Beide Pläne: Entscheidungen 58 bis 75 (Rahmen) und 5 bis 12 (Bibliothek) zum Schnitt

## Prüfung

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- nichts

## Offen

- Profil `komplex` und Einstieg `loesung` bestätigt (24.12.2026)
- Prüfung des Plans (24.12.2026): G1 erfüllt; G2 und G3 nicht erfüllt, 4 P0 und 10 P1. Alle im Grilling am selben Tag beantwortet (Entscheidungen 8 bis 31, Anforderungen A15 bis A21)
- Zweite Prüfung (24.12.2026, auf `7616f25fd`): G1 trägt, G2 und G3 weiter nicht erfüllt, 5 P0, 15 P1, 2 P2; alle 14 Befunde der ersten Prüfung gelten als teilweise beantwortet. Noch nicht eingearbeitet
- G4 erfüllt (Luis, 24.12.2026): eingeklappte Gruppe „Immer an“ mit 16 Zeilen (Konten kam mit Entscheidung 56 dazu); „Fenster“ und „Einrichtung“ entfallen, eine fehlgeschlagene feste Erweiterung öffnet die Gruppe (Entscheidungen 32, 34, 35, 46, 47)
- Umfang gekürzt (Entscheidung 33): Wahl und Tausch beim Ersetzen gehören in den Plan der Nutzer-Erweiterungen, A19 entfällt hier
- Die fünf P0 der zweiten Prüfung sind entschieden (Entscheidungen 34 bis 39): 14 neue feste Kern-Erweiterungen, Beiträge für Titelzeile und Statusleiste, Terminal-Probe als Versuch in Stufe 1, Messung über den Diff der Probe, Kriterium für Stores und Composables
- Drei neue Anliegen (24.12.2026): der Rahmen als Komponenten-Bibliothek für Dialoge, Hinweise und Fehler, Orientierung an Nuxt UI, Konsolidierung der Basis-Komponenten. Im Plan unter „Offene Fragen“ mit dem gezählten Stand, noch keine Anforderungen
- Nachgezählt: Die Probe aus A14 ändert heute 9 Dateien des Rahmens und 2 der Host-API; die Zuordnung der 41 Stores und 43 Composables des Rahmens liegt als Entwurf unter `research/`
- Entscheidungen 40 bis 45 (24.12.2026): Behälter der Titelzeile nur für Kern-Erweiterungen und Bestehendes; kleinstes Inkrement sind die Stufen 0 bis 3; die Komponenten-Bibliothek bekommt einen eigenen Plan (Nuxt UI zuerst als Vorbild, Umstellung je Bereich in Stufe 5, Herausgabe über `@minimap/extension-api`); hier bleibt die Naht als A22
- Plan `specs/komponenten-bibliothek.md` über `intake-work` angelegt: Profil `komplex`, Einstieg `discovery`, bestätigt am 24.12.2026; er läuft auf diesem Pull Request weiter
- Bestandsaufnahme der UI-Muster liegt unter `research/` und steht als Tabelle im Plan der Bibliothek (Knopf, Dialog und Feld haben ein genutztes Vokabular; für Hinweis, Fehler mit Ausweg und Leer gibt es keinen Baustein: 702 Ansagen direkt in der Ansicht). Die erste Fassung nannte „584 Klassensätze“ an Knöpfen; das zählte Zeichenketten, gemeinsam sind es 19 Kombinationen
- Entscheidungen 48 bis 57 (24.12.2026) zu den P1 der zweiten Prüfung: Geltung der Hypothese je Art von Beitrag, A15, `settings.ts` im Umfang, alte Namen, Ausfall der Einstellungen, Sperre ab Stufe 1, Prüfung für A20, Testregel, Konten als Erweiterung, Zuordnung der zwölf unklaren Stores und Composables
- Nachzählung liegt unter `research/`: 205 Importe der Rahmenseite in Bereiche; für 25 von 89 Importen von Komponenten und Modulen ist keine Stufe zuständig, und 34 der 36 Importe der Stufen 1 bis 4 zeigen in Bereiche, die erst in Stufe 5 Erweiterung werden
- Auftrag vom 24.12.2026: den ganzen Umbau als Tickets schneiden und den Pull Request `ready-for-dev` setzen. Geschnitten in die Tickets 12 bis 71 (Entscheidungen 58 bis 61, Bibliothek 5); `npm run wertstrom:spur`: 21 von 21 Anforderungen des Rahmens mit Ticket
- Prüfung des Plans der Bibliothek (24.12.2026, auf `c263e0234`): G1 und G2 nicht erfüllt, 3 P0, 8 P1, 3 P2. Nicht eingearbeitet; die Tickets 67, 69 und 70 antworten darauf. Der Umbau des Rahmens wartet nicht mehr auf die Bibliothek (Entscheidungen 62 und 63)
- Definition of Ready: 4 Tickets tragen `needs-info` (62, 64, 65, 66) und warten auf den Entwurf aus Ticket 13; alle anderen Regeln sind erfüllt. `ready-for-dev` ist gesetzt (Luis, 24.12.2026)
- Entscheidungen 62 bis 68 (24.12.2026): Umzug und Umstellung getrennt, A22 geteilt, Bau in eigenen Pull Requests je Stufe, Titel und Statuswort im Vertrag, Behälter für den Stapel des Fensters, Probe „Entfernen“ auch für feste Erweiterungen, Nuxt UI wird keine Abhängigkeit. Bibliothek 6 bis 10: Maß für „Enterprise“, keine Toasts, erst der Befund aus Ticket 67
- Entscheidungen 69 bis 71 (24.12.2026): #357 wird als Plan gemergt, der Umbau geht an den Autopilot, „gleich geladen“ erklärt die Ansicht. Bibliothek 11 und 12: Regel für die Ansage von Fehlern, zwei kleine Tickets sofort (73 bis 75)
- Entscheidungen 74 und 75 (24.12.2026): Dieser PR bleibt Draft, und eine Orchestrator-Sitzung baut mit `implement-feature` direkt auf ihm, in Läufen; 69, 72 und 73 sind zurückgenommen. Der Autopilot bekommt nichts. Die alten Tickets 09 und 11 stehen auf `ready-for-human`
- Läufe: Lauf 1: 03, 04, 07, 16 bis 20 und 73 bis 76 (Wellen: erst 03, 04, 07, 16, 73 bis 76, dann 17 und 18, dann 19 und 20). Danach in Sitzungen mit Luis: 12, 13, 14 und das Urteil in 15. Lauf 2: Stufe 1 mit Ticket 02. Lauf 3: Stufe 2. Lauf 4: Stufe 3, danach das Urteil in 39. Lauf 5: Stufe 4. Stufe 5 nach Ticket 44 in mehreren Läufen, einer je Gruppe von Bereichen. Zuletzt die Stufen 6 und 7 mit 62 bis 66, sobald der Entwurf aus Ticket 13 sie freigibt.
- Nächster Schritt: Lauf 1 mit `implement-feature` auf diesem PR (03, 04, 07, 16 bis 20, 73 bis 75; Entscheidung 77); daneben Ticket 12 in einer Sitzung mit Luis
- Bibliothek: Problem, Hypothese, Ziel und Umfang als Entwurf nach `frame-problem`; kleinstes Inkrement sind die Meldungen einer Ansicht (Fehler, Leer, Laden, Hinweis) in einem Bereich mit einer Prüfung und dem Versuch mit Nuxt UI; G1 und G2 offen
- G1 und G4 erfüllt, G2, G3 und G5 offen; Entwurf, ADR und Urteil sind die Tickets 13 bis 15
- #277, #305 und #289 sind gemergt; kein Schritt wartet auf sie

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-app-rahmen-als-huelle-6344940 -->

## Kommentare

## Kommentare auf GitHub

- 2026-12-24 · Luis85 · Der Umbau ist in die Tickets 12 bis 71 unter `.scratch/oberflaechen-architektur/issues/` geschnitten. Erster Schritt: Ti ([Link](https://github.com/MichaelKayos/Minimap/pull/357#issuecomment-8038996182))
