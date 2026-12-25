---
stage: verify
---

# 82: Aufträge mit jedem Anbieter

**What to build:** Eine Promptaufgabe startet mit jedem Anbieter, der im Register angemeldet ist, nicht nur mit Claude Code. Ein neuer Anbieter braucht seinen Adapter und die Anmeldung, an den Workflows ändert sich nichts.

**Type:** task

**Blocked by:** None

**Status:** ready-for-human

## Abnahmekriterien

- [x] Ein Anbieter, den kein Teil der App nennt, steht nach der Anmeldung im Register zur Wahl, startet einen Auftrag und liefert Vorschlagswerte.
  - Prüfung: critical · Test mit einem erfundenen Anbieter durch den Zusammenbau der App · manual
  - Beleg: test · tests/unit/main/app/workflow-agents.test.ts (neu registrierter Anbieter, Vorschlagswerte) · 5a6771970
- [x] Ohne Angabe gilt der Anbieter der Umgebung; bestehende Workflows und ihre Freigaben gelten weiter.
  - Prüfung: critical · Test von Vorgabe und Schlüssel der Freigabe · manual
  - Beleg: test · tests/unit/main/app/workflow-agents.test.ts (Vorgabe der Umgebung, unveränderter Schlüssel für Claude Code) · 5a6771970
- [x] Startplan und Dialog nennen den Anbieter je Recht; die Freigabe gilt nur für ihn.
  - Prüfung: critical · Test des Startplans, Ansicht in der App · manual
  - Beleg: test · tests/unit/main/app/workflow-agents.test.ts (eigene Freigabe je Anbieter) · 5a6771970
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: Anbieter steht im Startdialog je Recht
- [x] Modell, Aufwand und Rechte prüft der Anbieter; passt etwas nicht, startet nichts und keine leere Session bleibt zurück.
  - Prüfung: critical · Test der Ablehnung · manual
  - Beleg: test · tests/unit/main/app/workflow-agents.test.ts (unbekannter Anbieter, unbekanntes Modell, fehlendes Recht: keine Session) · 5a6771970
- [x] Derselbe Ablauf läuft in der App mit einem anderen Anbieter als Claude Code.
  - Prüfung: critical · Lauf in der App · manual
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: Wertstrom und Autopilot unverändert mit Ollama; belegt ist der Ablauf, nicht die Qualität der Antworten

## Comments

- 23.12.2026: aus der [Retro zu PR 330](../../../docs/retros/pr-feature-wertstrom-73e0668.md), Verbesserung 8.
- 23.12.2026: In der App gefunden und behoben: Der Chat eines Auftrags öffnete sich nicht von selbst; ein Ordner ohne Vertrauen in Claude Code ergab „Ungeklärt“ statt „Fehlgeschlagen“; ein kleines Modell nannte den Block der Werte `json`.
- 23.12.2026: Nicht live gezeigt: Claude Code (der Demo-Ordner hat kein Vertrauen, das bestätigt nur ein Mensch) und der Chat von Codex (das Testprofil ist nicht angemeldet).
- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 5a6771970.
