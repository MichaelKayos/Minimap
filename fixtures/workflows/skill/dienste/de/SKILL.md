---
name: "release-vorbereiten"
description: "Führt den Workflow „Release vorbereiten“ aus. Verwenden, wenn das Ticket .scratch/release/issues/01-release.md bereit ist oder der Nutzer den Workflow „Release vorbereiten“ starten will."
metadata:
  minimap-workflow: "wf-dienste"
  minimap-version: "3"
  minimap-fingerprint: "b6de0b027d0b37dc"
---

# Release vorbereiten

Dieser Skill beschreibt den Workflow „Release vorbereiten“ in der veröffentlichten Fassung `3`. Halte dich an `AGENTS.md`.

## Schritte

Arbeite die Schritte der Reihe nach ab. Jeder Schritt sagt, wie es weitergeht.

### 1. Abhängigkeiten installieren

Führe diesen Befehl aus:

> ```
> <Installationsbefehl>
> ```

Im Ordner `app`.

Ersetze Platzhalter in spitzen Klammern durch den passenden Befehl dieses Projekts. Findest du ihn nicht, frag den Nutzer.

Weiter mit Schritt 2.

### 2. Bauen

Führe dieses Skript mit Node aus:

> ```
> node scripts/build.mjs
> ```

Zugangsdaten: `NPM_TOKEN`. Hier stehen nur die Namen, die Werte gibt dir der Nutzer.

Weiter mit Schritt 3.

### 3. Notizen schreiben

Schreibe die Datei `docs/release.md` mit diesem Inhalt:

> ```
> # Release
>
> - neu
> ```

Weiter mit Schritt 4.

### 4. Ticket anlegen

Lege das Ticket `.scratch/release/issues/02-nacharbeit.md` mit diesem Inhalt an:

> ```
> # Nacharbeit
> ```

Weiter mit Schritt 5.

### 5. Nutzer informieren

Teile dem Nutzer mit:

> Der Build ist fertig.

Weiter mit Schritt 6.

### 6. An Review geben

Gib diese Nachricht an die Rolle `reviewer` weiter:

> Bitte prüfen.

Weiter mit Schritt 7.

### 7. Auf Freigabe warten

Warte hier, bis 30 Minuten vergangen sind, dann mach weiter. Kannst du nicht warten, frag den Nutzer.

Weiter mit Schritt 8.

### 8. Committen

Committe die Änderungen auf `HEAD` mit dieser Nachricht:

> release: vorbereiten

Weiter mit Schritt 9.

### 9. Pull Request öffnen

Öffne einen Pull Request als Entwurf von `release` nach `main` mit dem Titel „Release vorbereiten“.

Zugangsdaten: `GITHUB_TOKEN`. Hier stehen nur die Namen, die Werte gibt dir der Nutzer.

Weiter mit Schritt 10.

### 10. Status melden

Sende eine HTTP-Anfrage (POST) an das Ziel „Status melden“. Adresse und Zugang kennt der Nutzer.

Weiter mit Schritt 11.

### 11. Notizen zurücknehmen

Führe diesen Befehl aus:

> ```
> git checkout -- docs/release.md
> ```

Danach ist der Ablauf fertig.

### 12. Fehler klären

Nur wenn ein Schritt scheitert oder in die Zeit läuft, siehe „Wenn es scheitert“.

Halte an und frage den Nutzer.

Mögliche Antworten:

- annehmen: Der Schritt ist erledigt.
- ablehnen: Brich den Ablauf ab.
- überarbeiten: Geh zurück zu dem Schritt, den der Nutzer nennt (Schritt 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 oder 11).

Danach ist der Ablauf fertig.

## Fertig, wenn

- [ ] Schritt 1: der Befehl ist ohne Fehler beendet (Exit-Code 0)
- [ ] Schritt 2: der Befehl ist ohne Fehler beendet (Exit-Code 0)
- [ ] Schritt 3: die Datei `docs/release.md` liegt vor
- [ ] Schritt 4: das Ticket ist angelegt
- [ ] Schritt 5: das Ergebnis liegt vor
- [ ] Schritt 6: das Ergebnis liegt vor
- [ ] Schritt 7: das Ergebnis liegt vor
- [ ] Schritt 8: das Ergebnis liegt vor
- [ ] Schritt 9: das Ergebnis liegt vor
- [ ] Schritt 10: das Ergebnis liegt vor
- [ ] Schritt 11: der Befehl ist ohne Fehler beendet (Exit-Code 0)

## Wenn es scheitert

- Scheitert ein Schritt ohne eigene Regel, halte an und frag den Nutzer, statt weiterzumachen.
- Alle Schritte: Ein weiterer Versuch. Nach 30 Minuten aufgeben.
- Schritt 1: Bis zu 2 weitere Versuche. Nach 10 Minuten aufgeben. Scheitert er: Weiter mit Schritt 12.
- Schritt 2: Läuft die Zeit ab: Weiter mit Schritt 12.

## Wenn du abbrichst

- Hast du Schritt 3 schon erledigt, führe Schritt 11 aus, um ihn zurückzunehmen.
