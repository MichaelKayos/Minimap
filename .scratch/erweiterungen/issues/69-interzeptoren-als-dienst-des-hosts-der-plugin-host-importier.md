# 69: Interzeptoren als Dienst des Hosts: Der Plugin-Host importiert `workflows` nicht mehr

**What to build:** Das Register der Interzeptoren wird ein Port, den der Plugin-Host hält und `workflows` liest. Die Abhängigkeit des Plugin-Hosts von `workflows` fällt.

**Type:** task

**Blocked by:** 56, workflow-board/68, 95

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 10 · Entscheidungen 86, 97

**Anforderungen:** A10

Kein Eintrag der Erlaubnisliste. Der Weg steht in Abschnitt 5 der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md). Unabhängig von den übrigen Diensten. agent-harness/17 baut die Eingriffspunkte des Harness als Interzeptoren auf demselben Register.

**Wartet auf die dritte Prüfung des Entwurfs:** zweiter [Bericht](../../architecture/research/einordnung/m-zweite-pruefung-host-dienste.md), Befunde N1 bis N21. Die dritte Fassung der [Einordnung](../../architecture/research/einordnung/e-host-dienste.md) arbeitet sie und die Entscheidungen E209 bis E218 ein; die Kriterien folgen ihr. Die dritte Prüfung vom 25. Dezember 2026 hat die dritte Fassung nicht bestanden: kein P0, drei P1 ([Bericht](../../architecture/research/einordnung/o-dritte-pruefung-host-dienste.md)). Die Antworten des Nutzers stehen in E225 bis E233 und sind in der vierten Fassung eingearbeitet. Die schmale Nachprüfung gegen die drei P1 ist bestanden; das Ticket ist freigegeben (E230).

## Abnahmekriterien

- [ ] `Interceptor`, `InterceptReply` und `Interceptors` stehen in `src/main/ports/interceptors.ts` und nennen nur Typen aus `src/shared`.
  - Prüfung: standard · Typecheck; Grenztest der Ports · manual
- [ ] `createInterceptors` und `localInterceptor` liegen im Plugin-Host; `workflows` bekommt das Register im Zusammenbau als Port.
  - Prüfung: standard · Bestehende Tests des Registers laufen am neuen Ort · manual
- [ ] `"workflows"` steht nicht mehr in der Zeile `{ "from": "plugin-host", … }` von `.fallowrc.main.jsonc`.
  - Prüfung: standard · Grenzprüfung der statischen Qualitätsprüfung ohne Befund an der Grenze · manual
- [ ] Für Erweiterungen ändert sich nichts: `workflows.intercept(level, handler)`, das Feld `intercepts` im Manifest und die Freigabe je Lauf (ADR `0040`) verhalten sich wie vorher.
  - Prüfung: critical · Bestehende Tests der Eingriffe laufen unverändert · manual

## Comments
