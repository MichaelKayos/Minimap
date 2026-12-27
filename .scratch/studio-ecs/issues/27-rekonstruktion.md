# 27: Bestehende Projekte erschließen

**What to build:** Der Agent rekonstruiert aus freigegebenem Code, Tests und Dokumentation einen ersten Ablauf mit Fundstellen. Minimap ist das erste Referenzprojekt.

**Type:** task

**Plan:** [Entscheidungen D4, D8](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 03, 11, 15, 24

**Status:** ready-for-agent

## Umsetzungsschnitt

Die vorhandenen Code-, Test- und Textquellen nur lesend erfassen. Jede Aussage verlangt Pfad, Stand und Herkunft. Die fünf Markierungsfälle am Beispiel prüfen. Für ein unbeschriebenes Repository eine explizite Lücke zurückgeben.

## Abnahmekriterien

- [ ] Die fünf Fälle von Design-Studio 19 lassen sich bis zur Anzeige verfolgen. Dokumentierte Vorgabe, Codebefund, Testergebnis und Vermutung bleiben getrennt.
  - Prüfung: standard · Der Rückweg führt zur belegten Codezeile oder markiert eine Lücke · studio
- [ ] Ein Projekt ohne Minimap-Tickets erhält keine erfundenen Arbeitsspuren. Verworfene Zuordnungen kehren erst bei neuer Grundlage zurück.
  - Prüfung: standard · Die verworfene Zuordnung bleibt beim Neuaufbau verworfen · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Lokale Testprojekte mit fehlender Historie, konkurrierenden Quellen und einem unsichtbaren Ziel · studio

## Comments

![Fundstellen in Regel, Test und Ticket](assets/27-rekonstruktion-1.png)

22.12.2026 · Die lokale Quellenprüfung der Markierungsregel ermittelt Pfad, Zeile und Version aus Code, Test und Ticket. Fehlende oder mehrdeutige Treffer bleiben offen. Agentische Rekonstruktion und alle fünf Fälle sind noch ausstehend. [Prüfweg und Grenzen](../research/integration-292.md).

21.12.2026 · Übergabe an den Autopilot. Fünf Referenzfälle mit Codefundstellen.
