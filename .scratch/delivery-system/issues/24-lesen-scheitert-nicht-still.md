---
stage: verify
---

# 24: Der Kanal hält Unlesbares nie für nicht vorhanden

**What to build:** Kann der Kanal-Befehl eine Datei gerade nicht lesen, versucht er es noch einmal oder bricht mit dem Grund ab. Er arbeitet in jedem Ordner des Klons gleich.

**Type:** bug

**Status:** ready-for-agent

Plan: [Delivery System](../spec.md)

**Anlass:** Im Hauptprojekt (#372, Commit `26d9451fef`) überschrieb ein Eintrag ein gemeinsames Dokument, weil es sich unter Windows kurz nicht lesen ließ und als leer galt. Auftrag des Delivery Managers vom 28.12.2026, die Behebung zu übernehmen und nach weiteren solchen Stellen zu suchen.

**Gefunden:**

- Die Behebung fragt mit `git ls-tree`, ob es die Datei gibt. Das sucht relativ zum aktuellen Ordner: Aus einem Unterordner galt weiter alles als nicht vorhanden, und ein Eintrag ging verloren.
- Aus demselben Grund zeigte `lesen` in einem Unterordner keine einzige Nachricht, ohne Hinweis. Am laufenden Kanal: 0 statt 456.
- Pause, Stand, Ruhemarke, Lesezeichen, Nachrichten und das Erweitern lesen alle über dieselbe Funktion und sind damit mit behoben.
- `team.mjs` von `product-team` hält Unlesbares ebenfalls für nicht vorhanden, gibt dann aber nur keinen Startprompt aus. Es überschreibt nichts und bleibt, wie es ist.

## Abnahmekriterien

- [x] Ein Dokument, das sich kurz nicht lesen lässt, behält beim Anhängen seinen Inhalt.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel.platform.test.ts`, „hält ein Dokument nie für leer“
- [x] Dasselbe gilt aus einem Unterordner, und `lesen` zeigt dort jede Nachricht.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-lesen.platform.test.ts`, beide Fälle vorher rot
- [x] Lassen sich Pause, Stand, Ruhemarke, Lesezeichen oder Nachricht nicht lesen, bricht der Befehl mit dem Grund ab.
  - Prüfung: critical · Test · manual
  - Beleg: test · `tests/unit/scripts/session-channel-lesen.platform.test.ts`, fünf Fälle

## Comments

- Die gestellten Fehler laufen als Shell-Skript und darum nicht unter Windows. Der echte Fall dort ist nicht nachgestellt.
- Kopien des Befehls in laufenden Sessions haben den Fehler, bis sie den neuen Startprompt bekommen. Bis dahin hilft: den Befehl im obersten Ordner des Klons aufrufen.
