# 33: Studio: Produktmodell (ECS) lesen und ändern

**What to build:** Inventar, Belege und das Produktmodell einer Umgebung sind lesbar, und das Modell lässt sich über Fenster, CLI und MCP speichern, aktivieren und zurücksetzen.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 32, studio-ecs/33, studio-ecs/35

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 116, 127, 97, 107

**Anforderungen:** A2, A4, A5, A11

Einträge (3): `studio.inventory`, `studio.evidence`, `studio.model`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-2. Sechs Operationen aus drei Einträgen. „ECS“ ist kein eigener Vertragsbereich, sondern das Produktmodell hinter diesen drei Einträgen (`src/shared/studio/product-model.ts`).

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Lesende Operationen verlangen die Stufe der Tabelle, schreibende `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer und Stufe; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `studio.model` wird je Aktion eine Operation (E116): `load` ab `see`, `save`, `activate` und `reset` mit `control`.
  - Prüfung: standard · Test je Aktion und Stufe · manual
- [ ] `studio.inventory` hat ein Ausgabeschema, und Ein- und Ausgabe der vier Operationen des Modells sind Schemas statt JSON-Text (A5); eine ungültige Eingabe antwortet mit einem geschlossenen Grund.
  - Prüfung: standard · Test mit gültiger und ungültiger Eingabe; `catalog.describe` nennt die Schemas · manual
- [ ] Die `ecs.*`-Operationen stehen im Katalog und gehen durch das Tor; `minimap ecs …` ruft sie nicht mehr direkt (studio-ecs/33, 35).
  - Prüfung: critical · Test: Aufruf ohne Stufe wird abgewiesen · manual

## Comments
