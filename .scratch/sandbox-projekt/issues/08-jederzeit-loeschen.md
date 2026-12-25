---
stage: verify
---

# 08: Sandbox-Projekt jederzeit löschen (Schnitt 2)

**What to build:** „Sandbox löschen …“ im Ordnerumschalter und auf der Karte löscht eine offene Sandbox sofort, nicht erst beim Beenden.

Plan: [Entscheidungen](../specs/sandbox-projekt.md) 8, 12, 16; [ADR 0048](../../../docs/adr/0048-sandbox-projekte-im-eigenen-ordner.md).

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Sandbox löschen …“ fragt mit Name, Änderungen und laufenden Sessions; danach schließt das Fenster der Sandbox und die Startseite erscheint
  - Prüfung: standard · E2E-Journey mit Fake-Anbieter · manual
  - Beleg: test · E2E sandbox-loeschen, remove-open.test.ts „löschen“, FolderSwitcher.test.ts; CI grün · 0ac53a834
  - Beleg: manuell · laufende Dev-App unter Windows, 2026-12-23: aus Umschalter und Karte gelöscht, Ordner fort, Startseite da
- [x] Gelöscht wird über den Baustein aus 04; verweigert er (`foreign-writer`, `busy`), bleibt das Fenster offen und nennt den Grund
  - Prüfung: critical · Test mit Fake eines fremden Prozesses: Fenster bleibt, nichts gelöscht · manual
  - Beleg: test · remove-open.test.ts „bleibt“, delete.test.ts; Abweichung bei `busy` vom Nutzer angenommen, siehe Comments; CI grün · 0ac53a834

## Comments

- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 5 (ff9eb33f8 bis e0a107719), Prüfung am Ende. Offen bis dahin: Löschen mit echter laufender Session und mit direktem Terminal, Ordner von einem anderen Programm gehalten.
- 2026-12-23: Fertig zum Nachprüfen auf 0ac53a834. CI grün (Lauf 51224095501): Format, Typen, Lint, Unit-Tests mit Abdeckung, fallow, Build, E2E unter Linux, Proben „Entfernen“. Lokal: `quality:change` ohne Befund; betroffene E2E auf 37ae04f33 227 von 228, der eine Fall (sandbox-aufraeumen, Fehler im Protokoll) in 0ac53a834 behoben und danach dreimal grün. Abweichung von Kriterium 2, vom Nutzer am 2026-12-23 angenommen: Bei `foreign-writer` bleibt das Fenster offen. Bei `busy` schließt es und geht mit dem Grund wieder auf, denn ob ein Programm den Ordner hält, zeigt erst das Umbenennen, und dafür müssen die Fenster zu sein. Beleg: remove-open.test.ts „bleibt“. Nicht von Hand geprüft: echte laufende Session, direktes Terminal, Explorer oder Editor offen. Löschen dauert ohne laufende Arbeit rund 5 statt 6 bis 12 Sekunden (zwei Abfragen der Anbieter statt vier).
- 2026-12-23: Aufgeräumt in d9f279441, Verhalten unverändert. Verwaiste und offene Sandboxes löscht jetzt dieselbe Funktion (`orphans.ts`); die zwei Anfragen bleiben getrennt. Tests zu Beenden, Sandbox und Anfragen grün, `quality:change` ohne Befund.
