---
stage: verify
---

# 27: Belegstatus und Entscheidungsmodell

**What to build:** Die Zuordnung und Zählung für Prüfliste, Prüfseite und Dialog aus derselben reinen Funktion gewinnen.

Plan: [Prüfen und Abnehmen](../spec.md), Q11, Q12, Q13, Q35, Q36, Q38, Q49, Q53, Q77. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Je Beleg ein Stand als Wort, bei fehlendem Beleg ein entsprechender Hinweis: „aktuell“ (Beleg am Commit des Worktrees, keine offenen Änderungen), „veraltet“ (anderer Commit oder offene Änderungen ohne gesichert unveränderte Grundlagen, Q12 und Q46), „ohne Beleg“, „unbekannt“ (Ticket ohne Worktree, Q11, oder Commit nicht lesbar). Farbe nur zusätzlich zum Wort.
- [x] Veraltete, fehlende und unbekannte Belege sind in der Zusammenfassung getrennt gezählt. Tickets ohne Kriterien zeigen „Keine Abnahmekriterien“.
- [x] Die Prüfseite unterscheidet „Nachgewiesen“, „Gemeldet“ und „Klärungsbedarf“ (Q38). Ein aktueller Agentenbericht allein bleibt „Gemeldet“. Eine fehlgeschlagene oder widersprüchliche Prüfung bleibt sichtbar, auch wenn ein anderer Beleg Erfolg meldet.
- [x] Ein reines Modell liefert pro Kriterium Herkunft, Prüfstand, Ergebnis und Gründe für die nächste Handlung. Priorität nach Q53 und Q77. Kein gemeldeter Test zählt durch Einlesen als unabhängig bestätigt.
- [x] Tabellengetriebene Unit-Tests für widersprüchliche Quellen, fehlende Basis, offene Änderungen, unvollständige Kriterien, alte Fassungen, sechs Kriterien mit zwei Wiederholungen und die leere Liste. Keine Abhängigkeit von der UI.
- [x] Ein manueller Eintrag ohne Commit bleibt als manuell erkennbar. Ohne eindeutig zugeordneten Stand ist er keine automatische Bestätigung. Bei offenen Änderungen ist er veraltet.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 14715e734 · gebaut in Welle 2, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
