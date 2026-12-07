---
description: "Die CRAP-Befunde mit echter Coverage nach fester Regel einordnen und in Tickets ab 18 aufteilen"
---

# 17: CRAP-Befunde mit echter Coverage sichten

**What to build:** Jeder CRAP-Befund aus dem Bericht von Ticket 13 ist nach der Regel unten eingeordnet und in Aufräum-Tickets ab 18 aufgeteilt; Ticket 06 wartet auf diese Tickets.

**Type:** task

**Blocked by:** 13, 14, 15, 16

**Status:** ready-for-agent

## Regel

Gezählt wird mit echter Coverage aus Vitest (Ticket 13) und der Schwelle **CRAP 30**, auf dem Stand nach 14–16 (Komplexität gesenkt). Für jede Funktion über 30:

1. **Code vereinfachen**, wenn sie zusätzlich über zyklomatisch 20 oder kognitiv 15 liegt.
2. **Test ergänzen** sonst: Unit-Tests mit Vitest, für Vue-Komponenten mit Vue Test Utils. Pfade, die bisher nur E2E prüft, bekommen ebenfalls Unit-Tests; E2E-Coverage wird nicht gemessen.
3. **Behalten** ist keine Option für den Agenten: keine Ausnahme in `.fallowrc.jsonc`, kein `fallow-ignore`. Lässt sich eine Funktion weder sinnvoll testen noch vereinfachen, steht sie mit Begründung unter `## Comments` dieses Tickets, und der Nutzer entscheidet.

## Abnahmekriterien

- [ ] Ein Bericht `../research/fallow/crap-sichtung-<datum>.md` listet jeden CRAP-Befund über 30 mit Datei, Funktion, CRAP-Wert, Coverage, Komplexität und Einordnung nach der Regel.
- [ ] Die Befunde sind in Tickets ab 18 aufgeteilt, nach Bereich wie 14–16 (Workflow-Board, Explorer und Canvas, übriger Code) und getrennt nach „Test ergänzen“ und „Code vereinfachen“; je Ticket höchstens etwa 15 Funktionen, jede als eigenes Kriterium mit Zielwert „CRAP ≤ 30“. Die Tickets stehen auf `ready-for-agent`.
- [ ] Ticket 06 listet die neuen Tickets unter `**Blocked by:**`.
- [ ] Die Schwelle 30 steht in `.fallowrc.jsonc` (falls fallow sie dort verlangt, sonst als Standard vermerkt) und in `../spec.md`.
- [ ] Funktionen, für die keine der beiden Einordnungen passt, stehen unter `## Comments` und sind dem Nutzer gemeldet.

## Comments

Triage am 2026-12-08 mit dem Nutzer: Statt einer Grilling-Session mit dem Nutzer ordnet ein Agent nach fester Regel ein, der Nutzer prüft die Liste. Schwelle 30 (fallow-Standard) bestätigt. Pfade, die nur E2E prüft, bekommen keine Sonderbehandlung (Unit-Test oder vereinfachen); E2E-Coverage wird nicht zusammengeführt. Blockiert auch von 14–16, damit nicht schon gelöste Komplexitätsbefunde doppelt eingeplant werden.
