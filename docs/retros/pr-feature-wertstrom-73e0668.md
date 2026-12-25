# Retro: Wertstrom: von der Idee bis zur bewerteten Wirkung

`pr-feature-wertstrom-73e0668` · [#330](https://github.com/MichaelKayos/Minimap/pull/330) · 23. Dezember 2026 · Sitzungen 1, Subagenten 3, aktiv 2,3 h

Die Sitzung lief nach dem Merge weiter und schloss die gefundenen Lücken auf `feature/wertstrom-luecken`. Die Zahlen gelten nur für PR 330. Befunde aus der Folgearbeit sind so gekennzeichnet.

## Signale

| Signal | Zahl |
| --- | --- |
| Nachrichten des Nutzers, davon Korrekturen | 2, keine |
| Werkzeugaufrufe, davon gescheitert | 225, 14 (4 am Werkzeug, 10 rote Tests oder Typen) |
| Abgelehnt | 2 |
| Unterbrechungen | keine |
| Kompaktierungen | 3 |
| Aufrufe über 150 s | 5, zusammen 19 min |
| Commits, davon Merges von `main` | 13, 2 |
| CI-Läufe | 8: 1 grün, 1 rot, 2 abgebrochen, 4 übersprungen |
| Reviews auf GitHub, Reverts | keine |

## Was gut lief

- Zwei Nachrichten des Nutzers reichten von der Aufgabe bis zum Merge.
- Fehlende Funktionen wurden als Grenzen und Tickets festgehalten, nicht erfunden oder umgangen. Die Folgearbeit konnte direkt daran ansetzen.

## Reibung

Die ersten drei Punkte kosteten den Nutzer am meisten.

**Lücken erst nach dem Merge** (Prozess). Acht Lücken wurden zu Tickets und brauchten einen zweiten PR, darunter zwei, die den Hauptablauf in der App blockierten: fehlende Freigaben für aufgerufene Workflows und Aufrufe, die einen Neustart nicht überstanden. Ursache: Die Workflows entstanden, bevor ein einfacher Lauf mit Aufruf, Freigabe und Neustart zeigte, dass die App sie trägt. Der eigene Test verdeckte ein Rechteproblem, weil sein Ersatz mehr erlaubte als die App.

**Rote CI nach 19 Minuten** (Werkzeug). Eine Komplexitätsregel schlug in einem Test an. Lokal war das nicht zu sehen, weil `quality:change` die Coverage schätzt und die CI sie misst. Der grüne Lauf brauchte noch einmal 17 Minuten. In der Folgearbeit zeigte sich die andere Richtung: Lokal erschienen sechs Befunde, die nur auf der Schätzung beruhen, neben einem echten. Die Ausgabe trennt beides nicht.

**Langsame lokale Prüfungen** (Werkzeug). Typecheck 4 bis 6 Minuten, `quality:change` 2 bis 5 Minuten. Nach dem Holen von `main` lief ein voller `npm run check` an und wurde abgebrochen. Ursache: Beide prüfen das ganze Repository, auch bei einer Änderung an Skills, Doku und Workflows.

**Workflows ohne Befehl prüfen und veröffentlichen** (Werkzeug). Veröffentlichte Fassungen sind unveränderlich, und nur die App schreibt sie. Außerhalb der App brauchte es einen Wegwerftest, nach jeder Änderung erneut.

**Rote Tests im Commit** (Prozess). Ein Commit ging mit einem gescheiterten Test hinaus und wurde im nächsten behoben. Ursache: Das Ergebnis war beim Commit noch nicht gelesen.

**Reste einer Umbenennung** (Werkzeug, Folgearbeit). `main` benannte eine Rechtestufe um. In der Oberfläche blieb der alte Wert stehen, und weder Typen noch Tests meldeten ihn. Ursache: Werte aus Workflowdateien sind dort freier Text.

**Nur ein Anbieter** (Prozess, Folgearbeit). Promptaufgaben starteten nur Claude Code, obwohl Minimap mehrere Anbieter trägt. Der Vorschlag der Werte war darum mit keinem zweiten Anbieter zu zeigen. Ursache: Die Workflows riefen den Hintergrundweg von Claude Code direkt auf, am Register der Anbieter vorbei, und kein Kriterium verlangte einen zweiten.

**Offene Handprüfungen** (Prozess, Folgearbeit). Fünf Tickets warteten auf eine Ansicht in der App: [63](../../.scratch/workflows/issues/63-werte-des-agenten-vorschlagen.md), [64](../../.scratch/workflows/issues/64-rechte-aufgerufener-workflows-freigeben.md), [66](../../.scratch/workflows/issues/66-aufruf-uebersteht-neustart.md), [67](../../.scratch/workflows/issues/67-modellpruefung-findet-blockaden.md) und [68](../../.scratch/workflows/issues/68-flusskennzahlen-aus-laeufen.md). Der Lauf in der App holte sie nach und fand drei Fehler, die kein Test zeigte (Ticket 82). Das stützt Verbesserung 1.

**Retro ohne Commits** (Werkzeug). `pr:sitzungen` zählte bei gemergten PRs keine Commits. Behoben auf `feature/wertstrom-luecken`.

## Verbesserungen

Alle acht sind in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335) umgesetzt; ihre Tickets stehen in der Prüfspalte.

| # | Verbesserung | Datei | Art | Wirkung | Aufwand | Ticket |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Vor dem Bau einen kleinen Lauf in der echten App zeigen, der jede neu genutzte Fähigkeit einmal braucht | `.claude/skills/technical-discovery/SKILL.md`, `.claude/skills/implement-feature/SKILL.md` | Prozess | hoch | S | [infrastructure/36](../../.scratch/infrastructure/issues/36-probelauf-vor-dem-bau.md) |
| 2 | `quality:change` trennt echte Befunde von solchen aus geschätzter Coverage und nennt neue zuerst | `scripts/quality/quality.mjs` | Werkzeug | hoch | S | [infrastructure/37](../../.scratch/infrastructure/issues/37-echte-befunde-trennen.md) |
| 3 | Lokale Prüfungen überspringen Typecheck und fallow, wenn kein Code geändert ist | `scripts/quality/check-fast.mjs`, `scripts/quality/quality.mjs` | Werkzeug | hoch | M | [infrastructure/38](../../.scratch/infrastructure/issues/38-pruefungen-nach-umfang.md) |
| 4 | Befehl, der Workflows prüft und veröffentlicht | `scripts/dev/`, `package.json` | Werkzeug | mittel | M | [workflows/79](../../.scratch/workflows/issues/79-workflows-per-befehl-veroeffentlichen.md) |
| 5 | Rechtestufen der Workflows an einer Stelle lesen, unbekannte Werte meldet ein Test | `src/shared/workflows/`, `tests/unit/shared/workflows/` | Werkzeug | mittel | S | [workflows/80](../../.scratch/workflows/issues/80-rechtestufen-absichern.md) |
| 6 | Startdialog des Wertstroms: alle Rechte mit einem Haken freigeben, heute sind es 36 Haken (Folgearbeit) | `src/renderer/src/components/workflows/monitor/` | App | mittel | S | [workflows/81](../../.scratch/workflows/issues/81-rechte-mit-einem-haken.md) |
| 7 | `pr:sitzungen` zählt Commits gemergter PRs | `scripts/lib/pr-sessions.mjs` | Werkzeug | niedrig | S | erledigt |
| 8 | Aufträge starten mit jedem angemeldeten Anbieter, ein Test mit einem erfundenen Anbieter hält es fest | `src/main/app/workflow-agents.ts`, `tests/unit/main/app/workflow-agents.test.ts` | App | hoch | M | [workflows/82](../../.scratch/workflows/issues/82-auftraege-mit-jedem-anbieter.md) |

Nicht erneut aufgenommen: Prüfung vor dem Push und `main` je Welle holen. Beide stehen in der [Retro zu PR 278](https://github.com/MichaelKayos/Minimap/pull/332).
