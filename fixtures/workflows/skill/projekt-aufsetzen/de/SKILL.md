---
name: "projekt-aufsetzen"
description: "Richtet ein frisch geklontes Projekt ein: Abhängigkeiten, Umgebung, erster Build und Test, Konventionen, offene Fragen. Verwenden, wenn der Nutzer den Workflow „Projekt aufsetzen“ starten will."
metadata:
  minimap-workflow: "wf-projekt-aufsetzen"
  minimap-version: "3"
  minimap-fingerprint: "2c5749ccf86cb2ba"
---

# Projekt aufsetzen

Dieser Skill beschreibt den Workflow „Projekt aufsetzen“ in der veröffentlichten Fassung `3`. Halte dich an `AGENTS.md`.

> Richtet ein frisch geklontes Projekt ein: Abhängigkeiten, Umgebung, erster Build und Test, Konventionen, offene Fragen.

## Schritte

Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht.

### 1. Abhängigkeiten installieren

Führe diesen Befehl aus:

> ```
> <Installationsbefehl>
> ```

Ersetze Platzhalter in spitzen Klammern durch den passenden Befehl dieses Projekts. Findest du ihn nicht, frag den Nutzer.

Weiter mit Schritt 2.

### 2. Umgebung prüfen

Führe diesen Befehl aus:

> ```
> <Prüfbefehl>
> ```

Ersetze Platzhalter in spitzen Klammern durch den passenden Befehl dieses Projekts. Findest du ihn nicht, frag den Nutzer.

Weiter mit Schritt 3.

### 3. Erster Build

Führe diesen Befehl aus:

> ```
> <Build-Befehl>
> ```

Ersetze Platzhalter in spitzen Klammern durch den passenden Befehl dieses Projekts. Findest du ihn nicht, frag den Nutzer.

Weiter mit Schritt 4.

### 4. Erster Test

Führe diesen Befehl aus:

> ```
> <Testbefehl>
> ```

Ersetze Platzhalter in spitzen Klammern durch den passenden Befehl dieses Projekts. Findest du ihn nicht, frag den Nutzer.

Weiter mit Schritt 5.

### 5. Ticket-Konventionen lesen

Anweisung:

> Lies AGENTS.md und die Dateien unter docs/agents/. Fasse zusammen, wo Tickets liegen, welche Status es gibt und wie eine Abnahme abläuft.

Weiter mit Schritt 6.

### 6. Offene Fragen klären

Halte an und frage den Nutzer.

Frag nach diesen Angaben:

- `task-5.answers` (Text, Pflicht)

Mögliche Antworten:

- annehmen: Der Schritt ist erledigt.
- ablehnen: Brich den Ablauf ab.
- überarbeiten: Geh zurück zu dem Schritt, den der Nutzer nennt (Schritt 1, 2, 3, 4 oder 5).

Danach ist der Ablauf fertig.

## Fertig, wenn

- [ ] Schritt 1: der Befehl ist ohne Fehler beendet (Exit-Code 0)
- [ ] Schritt 2: der Befehl ist ohne Fehler beendet (Exit-Code 0)
- [ ] Schritt 3: der Befehl ist ohne Fehler beendet (Exit-Code 0)
- [ ] Schritt 4: der Befehl ist ohne Fehler beendet (Exit-Code 0)
- [ ] Schritt 5: der Nutzer hat das Ergebnis bestätigt
- [ ] Schritt 6: der Nutzer hat das Ergebnis bestätigt

## Wenn es scheitert

- Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.
