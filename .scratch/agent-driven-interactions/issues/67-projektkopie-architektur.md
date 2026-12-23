# 67: Projektkopie für Architektur-Belege

**What to build:** Gib dem Hauptprozess über einen genehmigten Weg eine freigegebene Kopie der Projektdateien, damit Architektur-Belege geprüft werden können.

**Type:** task

**Blocked by:** 52

**Status:** needs-triage

## Anlass

Folgeticket aus der Gesamtreview. Entscheidung des Nutzers vom 21.12.2026: Das Kriterium zur Prüfung der Belege in Ticket 52 bleibt offen. `createArchitectureOrder({copyOf})` (`src/main/ipc/plugins/interactions/index.ts`, Zeile 155) bekommt heute keine Kopie; deshalb ist jeder Beleg „ungeprüft“, auch im Offline-Bericht.

## Was zu bauen ist

Der Nutzer genehmigt einmal, dass eine Kopie der Projektdateien für die Prüfung genutzt wird. Der Hauptprozess übergibt sie an `createArchitectureOrder({copyOf})`; Belege werden gegen die Kopie geprüft.

## Abnahmekriterien

- [ ] Es gibt einen genehmigten Weg (Anfrage mit Umfang, Zustimmung, Widerruf), der dem Hauptprozess eine Kopie der Projektdateien gibt; ohne Zustimmung bleibt der Beleg „ungeprüft“.
- [ ] Die Kopie enthält keine Dateien, die die Ausschlüsse der Umgebung ausnehmen (Geheimnisse, `.git`, `node_modules`); Test mit Beispielordner.
- [ ] `createArchitectureOrder` bekommt `copyOf` aus diesem Weg; ein Beleg ist nach der Prüfung „bestätigt“ oder „widerlegt“, Test mit beiden Fällen.
- [ ] Der Offline-Bericht zeigt geprüfte Belege als solche, nicht mehr alle als „ungeprüft“.
- [ ] Die Kopie wird nach dem Lauf entfernt; Test, dass nichts im Projekt zurückbleibt.

## Comments
