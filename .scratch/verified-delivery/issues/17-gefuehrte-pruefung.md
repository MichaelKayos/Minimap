---
stage: verify
---

# 17: Geführte Einzelprüfung und manuelles Urteil

**What to build:** Das Prüfmodell Punkt für Punkt mit direktem Diff bedienen. Manuelle Bestätigung, Beanstandung und Zurückstellen sind getrennte Urteile.

Plan: [Prüfen und Abnehmen](../spec.md), Q55, Q56, Q58, Q59, Q60, Q64, Q66, Q71, Q77. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 05, 15, 07

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Geführt prüfen“ zeigt jeweils einen offenen Befund mit Erwartung, Beobachtung und passender Prüfung. Wechsel zur Detailansicht und zurück erhält den Punkt. Eine Sichtung kann einen fehlenden Nachweis nicht ersetzen (Q55).
- [x] Die abschließende Übersicht zeigt zurückgestellte und beanstandete Punkte. Erst die explizite Entscheidung über das Ticket schließt es oder gibt es zurück.
- [x] Pfeile, J und K bleiben innerhalb der Prüfpunkte. „Erfüllt“ führt am letzten manuellen Kriterium zur Entscheidung. Bei reinen Befunden führt „Zur Entscheidung“ dorthin. Auf der Entscheidung bleibt die Pfeilleiste am selben Ort und führt zum letzten besuchten Punkt. Das gilt auch bei nur einem Punkt (Q58).
- [x] Jeder Schritt und die Entscheidung zeigen dieselben Datei- und Zeilenzahlen wie „Änderungen“. Ein Klick öffnet den Diff direkt unter dem Prüfpunkt oder der Entscheidung. Schließen bewahrt Position, Notizen und Serie. Ohne belastbare Zahlen steht der Grund im Kopf (Q59).
- [x] Manuelle Bestätigungen zählen in Prüfung und Entscheidung für denselben Stand. Navigation bestätigt nichts (Q60).
- [x] „Erfüllt“ bestätigt und führt weiter. Manuelle Bestätigung bleibt von reiner Navigation getrennt. Zurücknehmen einer Beanstandung bewahrt normale Notizen. Die Integration mit Bugverweisen folgt in 19 (Q66).
- [x] Prüfnotizen aus Kriterien, Testergebnissen und Runbook-Schritten tragen Bezug und Stand. Beim Wechsel der Fassung bleibt das Original erreichbar. UI-Regionen folgen in 23, Bugverweise in 19.
- [x] „Geführt prüfen“ ist ein Link in der Reiterleiste. Am selben Ort pausieren und fortsetzen. Die Pfeile ändern kein Urteil. Beim letzten „Erfüllt“ folgt die Entscheidung mit Rückweg. Der eingebettete Diff behält den Punkt und den Lesestand.
- [x] Bestätigung an Kriterium, Stand und Ergebnis binden. Bei Änderungen erneut öffnen. Eine gewöhnliche Notiz sperrt keine Rücknahme. Bei fehlendem Worktree die Zahl offener Kriterien zeigen.
- [x] E2E prüft neun manuelle Kriterien, acht Bestätigungen mit einer Beanstandung, einen ausgesetzten Test, Wechsel zum Diff und zurück sowie den letzten Einzelpunkt. Details und Abnahmedialog zählen gleich.
- [x] Das Prüfmodell verwenden und zusätzliche Änderungen als Befundtyp per Fixture prüfen. Die tatsächliche Zuordnung liefert 14. „Geführt prüfen“ und die Fortsetzung stehen als Link in der Tab-Leiste. Bei neun manuell erfüllten Kriterien zeigt der Dialog neun Bestätigungen und keine ungeprüften Kriterien.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 58c85fbc5, d79a2a775, 5e8c2b882 · gebaut in Welle 9, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: E2E öffnet den Abnahmedialog bei 8+1 und prüft bei neun Bestätigungen keine ungeprüften Kriterien (nicht ausgeführt) (c2b764c23)
