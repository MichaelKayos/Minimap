# 08: Workflow- und Systemschritte zusammenhängend verfolgen

**What to build:** Die Spur verbindet Ereignis, Watcher, Workflow-Schritt und Systemaufruf mit belegter Herkunft und dem wirksamen Modellstand.

**Type:** task

**Plan:** [Diagnostik, Entscheidungen 1–7](../specs/diagnostik.md) · [Schichten](../../../docs/howto/architektur-einstieg.md)

**Blocked by:** 06, studio-ecs/07, studio-ecs/18

**Status:** needs-triage

## Abnahmekriterien

- [ ] Laufzeit, Wartezeit und Wiederholung sind unterscheidbar. Parallelzweige haben dieselbe Ursache und eigene Messungen.
  - Prüfung: review · Zwei parallele Aufgaben und eine menschliche Antwort werden mit kontrollierter Uhr in der richtigen Spur dargestellt. · manual
- [ ] Diagnosedaten sind keine auslösenden Workflow-Ereignisse.
  - Prüfung: critical · Das Nachlesen eines Journals und das Anzeigen einer Simulation erzeugen keinen produktiven Auftrag. · manual
- [ ] Jede genannte Quelle kann über einen freigegebenen Bezug im Studio geöffnet werden oder zeigt den konkreten Grund für die fehlende Zuordnung.
  - Prüfung: review · Ein Branchwechsel zeigt den historischen Stand. Eine entzogene Quelle gibt keine Restinhalte preis. · manual

## Comments

21.12.2026 · Folgeauftrag. Kein Netzwerkexport und kein Zugriff auf echte Nutzerdaten für die Prüfung.
