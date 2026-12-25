# 34: Studio schreiben: Designsysteme

**What to build:** Designsysteme anlegen, importieren, duplizieren, verknüpfen, einem Prototyp zuordnen, ignorieren und löschen gehen über Fenster, CLI und MCP.

**Type:** task

**Blocked by:** agenten-zugriff/54, workflow-board/68, 31

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 9 · Entscheidungen 76, 127, 97, 107

**Anforderungen:** A2, A4, A11

Einträge (9): `studioDesignSystems.setDefault`, `studioDesignSystems.create`, `studioDesignSystems.import`, `studioDesignSystems.duplicate`, `studioDesignSystems.link`, `studioDesignSystems.choose`, `studioDesignSystems.ignore`, `studioDesignSystems.restoreHash`, `studioDesignSystems.delete`. Einordnung je Eintrag: [Tabelle](../../architecture/research/einordnung/c-studio.md), Gruppe ST-4.

## Abnahmekriterien

- [ ] Jeder Eintrag der Gruppe ist eine Operation des Katalogs mit Wirkung, Stufe und Antwortform aus der Tabelle, oder er fällt auf die dort genannte Operation. Die Route des Fensters ruft denselben Handler durch das Tor; die CLI liefert gegen einen Kern ohne Fenster dasselbe Ergebnis.
  - Prüfung: standard · Test je Operation: ein Handler, Fenster und CLI, gleiche Antwort · manual
- [ ] Vor dem Bau ist je Eintrag am Dienst bestätigt, dass Einordnung und Stufe der Tabelle stimmen. Jede Abweichung steht mit Grund unter `## Comments`, und die Tabelle ist nachgeführt.
  - Prüfung: critical · Kommentar im Ticket; geänderte Zeilen der Tabelle im Diff · manual
- [ ] Jede Operation nimmt die Umgebung vom Aufrufer oder als Argument (agenten-zugriff/54), läuft ohne Fenster und berührt nur Daten dieses Ordners.
  - Prüfung: critical · Test im Zusammenbau ohne Fenster und mit zwei Ordnern · manual
- [ ] Jede Operation verlangt `control` im Ordner der Wirkung; ein Fehler antwortet mit einem geschlossenen Grund, und nichts bleibt halb geschrieben.
  - Prüfung: critical · Test je Art von Aufrufer; Test mit einem Abbruch mitten im Schreiben · manual
- [ ] `studioDesignSystems.import` nimmt als Operation nur die Quelle `project`; die Quelle `chosen` und die Dateiwahl bleiben ein Ablauf am Fenster (E127), und ein anderer Aufrufer bekommt dafür `outside`.
  - Prüfung: critical · Test je Quelle und Art von Aufrufer · manual
- [ ] `setDefault` schreibt nur gegen den gelesenen Stand von `design-systems.json`; `delete` löscht nie den Standard (`is-default`) und hängt die Prototypen um.
  - Prüfung: critical · Test je Grund; Test: Nach `delete` hat jeder Prototyp ein Designsystem · manual

## Comments
