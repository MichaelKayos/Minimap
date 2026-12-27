---
stage: verify
---

# 14: Änderungen ohne Zuordnung prüfen

**What to build:** Die Prüfseite hebt Änderungen hervor, die sich weder dem vereinbarten Auftrag noch einer Prüfnotiz zuordnen lassen (Q47).

Plan: [Prüfen und Abnehmen](../spec.md), Q33, Q47, Q49. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 15, 04, aenderungen-pruefen/07

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Bei erster Prüfung und Wiederprüfung sind Änderungen ohne Zuordnung erkennbar und im zugehörigen Diff erreichbar.
- [x] Für solche Änderungen wird eine Begründung des Agenten angefordert. Die Begründung steht bei der Änderung und gilt nicht als menschliche Zustimmung.
- [x] Der Nutzer entscheidet, ob die zusätzliche Änderung akzeptabel ist.
- [x] Tests berücksichtigen eine neue Abhängigkeit, eine durch eine Prüfnotiz veranlasste Änderung und eine fehlende Begründung.
- [x] Keine Zuordnung allein aus ähnlichen Dateinamen. Geänderte Fassung hebt die Zustimmung auf. Die Anforderung einer Begründung erfolgt über die Umsetzungsvorlage und löst beim Öffnen keinen Agenten aus.
- [x] Ein Komponententest prüft Sprung zum Diff, fehlende Antwort, sichtbare Begründung und die von der Dateiakzeptanz getrennte Zustimmung.
- [x] Zusätzliche Änderungen in Übersicht und Führung als offene Befunde liefern, inklusive Begründung und Rückweg zur Quelle. Vorschläge außerhalb des Auftrags bleiben eingeklappt.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · dbc759160, 3eca9ccac · gebaut in Welle 8, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Nicht lesbare Zusatzentscheidungen von keinen unterschieden (eedb1e748)
- 2026-12-17 Review-Befund behoben: Prüfnotiz ordnet nur über ihren Zeilenanker zu, nicht über einen Pfad im Text (36ea2b025)
