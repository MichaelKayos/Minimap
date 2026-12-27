# 08: Texte mit nur einem Leser aus dem gemeinsamen Katalog nehmen

**What to build:** Die Texte des Workflow-Skills und der Kommandozeile `minimap` liegen in eigenen Modulen, die nur ihr Leser lädt, und nicht mehr im Einstieg der Oberfläche.

**Type:** task

**Status:** needs-triage

Plan: [Einstieg der Oberfläche verkleinern](../specs/einstieg-verkleinern.md) · Entscheidungen 1

**Anforderungen:** A1, A10

Wartet auf [PR 333](https://github.com/MichaelKayos/Minimap/pull/333), der dieselben Textdateien ändert. Erledigt PR 333 den Teil selbst, entfällt er hier.

## Entwurf

- `workflows.skill` liest nur `src/shared/workflows/skill/index.ts`; der Typ steht in `skill/types.ts`. Gemessen auf `main`: 11.600 Bytes weniger.
- `agentCli` lesen nur `src/main/app/minimap-cli.ts` und `tests/unit/shared/agent-api/cli-face.test.ts`. Das sind 1.834 Bytes.
- Muster: `src/shared/i18n/pull-requests.ts`.

## Abnahmekriterien

- [ ] Der gebaute Einstieg enthält weder `workflow-skill.ts` noch `agent-cli.ts` in einer der beiden Sprachen
  - Prüfung: standard · Bericht nach `npm run build` · manual
- [ ] Ein erzeugter Workflow-Skill und die Hilfe der Kommandozeile sind in beiden Sprachen wörtlich unverändert
  - Prüfung: standard · bestehende Tests ohne geänderte Erwartungen · `tests/unit/shared/workflows/skill/`, `tests/unit/shared/agent-api/cli-face.test.ts`
- [ ] Fehlt ein englischer Text, scheitert weiter die Typprüfung
  - Prüfung: standard · Eintrag probeweise entfernt · manual

## Comments

- 2026-12-25, aus PR 373 herausgenommen und zurückgestellt. Seit 11 liegen diese Texte ohnehin nicht mehr im Einstieg, das erste Kriterium ist damit nebenbei erfüllt. PR 333 ändert dieselben Dateien und ist noch offen.
