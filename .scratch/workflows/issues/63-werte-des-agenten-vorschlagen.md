---
stage: verify
---

# 63: Werte eines Prompts vom Agenten vorschlagen lassen

**What to build:** Ein Prompt-Schritt mit deklarierten Ausgaben übernimmt die Werte, die der Agent gemeldet hat, als Vorschlag in den Bestätigungsdialog. Der Mensch prüft und bestätigt, statt abzutippen.

**Type:** task

**Status:** ready-for-human

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 3 · Einstieg `src/main/workflows/interactive/index.ts`, `src/shared/workflows/decision.ts`

Als Entwickler, der einen Lauf begleitet, möchte ich Befunde, Commit und Ergebnis eines Agenten nur noch bestätigen, damit keine Angabe beim Abtippen verloren geht.

## Abnahmekriterien

- [x] Meldet der Agent Werte zu den deklarierten Ausgaben, stehen sie ausgefüllt im Dialog, als Vorschlag des Agenten gekennzeichnet.
  - Prüfung: standard · Komponententest mit Text, Wahrheitswert und Datei · manual
  - Beleg: test · tests/unit/renderer/src/components/workflows/WorkflowDecision.test.ts, tests/unit/shared/workflows/proposal.test.ts · 0091c39c2
- [x] Ohne Bestätigung eines Menschen gelangt kein Wert in den Lauf.
  - Prüfung: critical · Test der Laufsteuerung und Ansicht durch einen Menschen · manual
  - Beleg: test · tests/unit/renderer/src/components/workflows/WorkflowDecision.test.ts (gibt Werte erst nach der Bestätigung weiter) · 5a6771970
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: einen Vorschlag korrigiert, nur der bestätigte Wert kam in den Lauf
- [x] Fehlende, falsch typisierte oder nicht deklarierte Werte bleiben leer; der Dialog funktioniert wie heute.
  - Prüfung: standard · Unit-Test der Auswertung · manual
  - Beleg: test · tests/unit/shared/workflows/proposal.test.ts (fehlende, falsch typisierte, nicht erklärte Werte) · 0091c39c2
- [x] Der Weg funktioniert ohne Hooks und ohne Änderung an der Konfiguration des Agenten (ADR 0028) und für mehr als einen Anbieter.
  - Prüfung: review · Vergleich mit ADR 0028 · manual
  - Beleg: test · tests/unit/main/app/workflow-agents.test.ts (Vorschlagswerte aus dem Verlauf eines erfundenen Anbieters) · 5a6771970
  - Beleg: manuell · Abgleich mit ADR 0028: gelesen wird nur der Verlauf, keine Hooks und keine Änderung an der Konfiguration; Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: Vorschläge mit Ollama gezeigt

## Comments

- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 0091c39c2. Offen: Die Ansicht durch einen Menschen (Kriterium 2); der Test in `WorkflowDecision.test.ts` zeigt, dass ohne Bestätigung nichts weitergeht. Zu Kriterium 4: Der Weg liest nur den Verlauf der Session, ohne Hooks und ohne Änderung am Agenten. Auftragsschritte starten heute nur Claude, mit einem zweiten Anbieter ist er darum nicht gezeigt. Mit einer echten Session nicht angesehen.

- 2026-12-23: Offener Punkt nachgeholt, mit Ollama (gemma3) in der App, geprüft vom Agenten im Auftrag des Nutzers, nicht von einem Menschen. CI grün auf 5a6771970. Nicht gezeigt: Claude Code und der Chat von Codex.
