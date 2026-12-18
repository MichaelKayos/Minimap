---
stage: verify
---

# 03: Beleg je Abnahmekriterium im Ticket

**What to build:** Die umsetzende Session schreibt unter jedes abgehakte Kriterium einen Beleg (Art, Text, Commit); Minimap liest ihn mit dem Ticket, und die Vorlage „Umsetzen“ verlangt ihn.

Plan: [Prüfen und Abnehmen](../spec.md), Q3, Q9, Q13, Q35. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Das Format steht in `docs/agents/issue-tracker.md` unter „File formats“ und in der Vorlage der Einrichtung (`src/shared/setup/content/<sprache>/issue-tracker.md`): eingerückte Zeile `  - Beleg: <art> · <text> · <commit>` unter dem Kriterium; Arten `test`, `befehl`, `screenshot`, `commit`, `manuell`; der Commit ist Pflicht außer bei `manuell`; mehrere Belege je Kriterium, je eine Zeile (Q9). Lange Logs gehören nicht ins Ticket, der Beleg nennt Befehl und Ergebnis (Q3).
- [x] Der Leser in `src/shared/workflow/` liefert je Kriterium seine Belege (null bis mehrere); ungültige Zeilen gelten als „kein Beleg“, nie als Fehler. Abhaken, Hinzufügen und Entfernen eines Kriteriums im Board behalten seinen Beleg bzw. entfernen ihn mit.
- [x] Ein Screenshot-Beleg verweist auf `issues/assets/` nach den bestehenden Regeln für Bilder.
- [x] Die eingebaute Vorlage „Umsetzen“ (de und en) bittet die Session, je abgehaktem Kriterium einen Beleg mit dem Commit zu schreiben, auf dem er entstand.
- [x] Je Beleg bleibt die Herkunft nachvollziehbar. Ein vom umsetzenden Agenten gemeldeter Test bleibt als solcher erkennbar, auch wenn Minimap den Bericht einliest (Q13, Q35).
- [x] Unit-Tests für Leser und Schreiber mit Aufzeichnungen unter `fixtures/workflow/`; bestehende Tickets ohne Beleg lesen sich unverändert.
- [x] Einträge aus frei editierbarem Markdown können keine unabhängige Bestätigung vortäuschen. Tests für mehrere Belege, ungültige Zeilen, Legacy-Tickets und Änderungen der Reihenfolge.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 231e7cdae, 38c35acdb, 330bb0572 · gebaut in Welle 1, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Minimaps eigene Prüfartefakte (Ticket-Markdown, issues/assets/, issues/runbooks/) sperren Schnellabnahme, Wiederholung und Rückgabe-Snapshot nicht mehr (1aaea332d, 533f0af11)
