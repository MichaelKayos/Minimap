---
title: "Harness-Prüfstand"
description: "Änderungen an Vorlagen, Skills, AGENTS.md und Verhaltensregeln an wiederholbaren Tickets messen, bevor sie gelten."
epic: "agentic-development"
---

# Harness-Prüfstand

Was ein Agent sieht, ändert sich bei uns ständig: Session-Vorlagen, Skills wie `implement-ticket`, `AGENTS.md`, Prompts der eigenen Modellaufrufe und bald Verhaltensbäume. Ob eine Änderung hilft, schätzen wir heute nach Gefühl. FreeHand verlangt für jede Änderung an dem, was das Modell sieht, einen Benchmark-Beleg (`CONTRIBUTING.md`). Die Ablationen des Papers zeigen, dass vorgegebene Abläufe starke Modelle Genauigkeit und Geld kosten können ([Recherche](../agent-harness/research/freehand/uebernahme.md)).

**Stand 23. Dezember 2026.** Idee und offene Fragen, noch nicht gegrillt; beide Tickets bleiben für später. Die Grundsätze stehen in [Agent Harness](../agent-harness/spec.md).

**Kennzahlen (abgeleitet am 23. Dezember 2026):** Der Prüfstand definiert keine eigenen. Tokens und Kosten kommen aus [kosten](../kosten/spec.md), Vergleiche zwischen Läufen aus [kosten/19](../kosten/issues/19-lauf-regressionen.md), Flusskennzahlen aus [workflows/68](../workflows/issues/68-flusskennzahlen-aus-laeufen.md), Zeiten und Verlauf je Session aus der Seite zu #324 ([Doku](../../docs/harness-details.md)).

**Bis dahin (H5):** Es gilt die Regel des Skills [improve-value-stream](../../.claude/skills/improve-value-stream/SKILL.md): Jede Änderung nennt die Zahl oder Beobachtung, an der man ihre Wirkung sieht, und das Datum dafür.

## Idee

- **Prüfstand aus eigener Arbeit.** Abgeschlossene Tickets mit bekanntem Ergebnis (Commit, `npm run check`, Abnahme) werden zu wiederholbaren Aufgaben. Sie starten von ihrem Ausgangscommit in einem Worktree.
- **Varianten vergleichen.** Dieselbe Aufgabe läuft mit Variante A und B einer Vorlage oder eines Skills und mit mehreren Modellstufen. Gemessen werden Ergebnis (Check grün, Kriterien erfüllt), Tokens, geschätzte Kosten, Zeit und Rückfragen.
- **Nichts Neues an Claude Code.** Ein Lauf ist eine normale Session, wie beim Autopilot. Die Messung liest Transkripte und Laufereignisse und schreibt nichts in die Konfiguration.
- **Für Dreaming.** Vorschläge aus [dreaming-and-agentic-improvement](../dreaming-and-agentic-improvement/spec.md) bekommen damit die Messung, die dort gefordert ist.

## Ergebnis der Recherche

Laut Recherche ITER-01 kommt der Prüfstand später. Ein Worktree aus einem früheren Commit sieht die spätere Historie und damit die fertige Lösung. Eine abgeschlossene Kopie wäre nötig. Wenige wiederholte Tickets messen dazu vor allem Rauschen: Einzelläufe schwanken um 2 bis 6 Prozentpunkte. Und ob viele Vergleichsläufe mit einem Abo noch als gewöhnliche Nutzung gelten, ist offen. FreeHands Ergebnis „weniger Vorgabe hilft“ ist für Claude gemischt, laut Paper (Selbstangabe): auf Opus 5.5 lag FreeHand vorn, auf Terminal-Bench 4 allein nicht signifikant, auf Sonnet 5.5 Claude Code. Die Experimente EXP-13 bis EXP-16 klären das zuerst.

## Offene Fragen

- Welche Tickets taugen als Aufgaben, und wie verhindern wir, dass die Lösung schon im Repo steht (Ausgangscommit, Entfernen des Tickets aus dem Kontext)?
- Wie teuer darf ein Vergleich sein, und wer gibt ihn frei?
- Reichen wenige eigene Aufgaben, oder braucht es öffentliche Sätze wie Terminal-Bench?
- 2026-12-19: Taugt Ollama als günstiges lokales Ziel ([ollama-integration](../ollama-integration/spec.md), ohne Abo-Frage, Prompt und Werkzeuge in Minimaps Hand), mit dem Ersatz `tests/fakes/ollama-server.ts` (spielt Aufzeichnungen aus `fixtures/ollama/` ab) nur für die Mechanik des Prüfstands, nicht zum Messen?

## Tickets

- [01 · Wiederholbare Tickets als Prüfstand](issues/01-wiederholbare-tickets-als-pruefstand.md)
- [02 · Knappe gegen ausführliche Vorlage je Modellstufe](issues/02-vorlage-je-modellstufe.md)

Verwandt: [session-templates/13 · Knappe Vorlage für eigene Setups](../session-templates/issues/13-knappe-vorlage-fuer-eigene-setups.md).
