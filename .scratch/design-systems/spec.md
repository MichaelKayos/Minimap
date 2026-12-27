---
title: "Designsysteme"
description: "Mehrere Designsysteme je Projekt im Studio pflegen, KI-gestützt bearbeiten, eines als Standard setzen und mit den Prototypen verbinden."
epic: "agentic-development"
---

# Designsysteme

Im Studio legt der Nutzer mehrere Designsysteme eines Projekts an, bearbeitet sie über die Session des Designsystems und setzt eines als Standard. Prototypen sind mit genau einem Designsystem verknüpft: Ihre Tokens folgen ihm von selbst, Änderungen an Leitlinien und Komponenten übernimmt die Session des Prototyps auf Wunsch. Teil des Studios ([Design Studio](../design-studio/spec.md)); dessen Entscheidungen Q1–Q22, N1–N15 und S1–S16 gelten weiter.

Stand: Grilling vom 2026-12-18 abgeschlossen (D1–D24, [01](issues/01-grilling-designsysteme.md)); Clickdummy Runde 1 und 2 ([02](issues/02-clickdummy-designsysteme.md)) mit Review-Interview (D27–D36); Clickdummy am 2026-12-18 abgenommen; Bau-Tickets 03–13 angelegt (13 später).

## Entscheidungen (Grilling 2026-12-18)

Runde 1 – Zuschnitt und Modell:

- **D1 Bereich:** Eigener Bereich `design-systems`, gehört inhaltlich zum Studio.
- **D2 Ablage:** Ein Ordner je Designsystem: `.minimap/studio/design-systems/ds-<id>/` mit `DESIGN.md` (Quelle, im DESIGN.md-Format: Tokens im Frontmatter, Leitlinien als Text, wie das `DESIGN.md` im Repo-Wurzelordner), dazu erzeugt `tokens.css` und `preview.html`. Eingecheckt wie der Rest von `.minimap/studio/`. IDs nach S7.
- **D3 Standard:** Projekteinstellung, eingecheckt (`default` in `.minimap/studio/design-systems.json`), für das ganze Team gleich.
- **D4 KI-Bearbeitung:** Über eine zugehörige Session in der rechten Seitenleiste, mit Rückmeldungen auf der Musterseite und Aufträgen wie bei Prototypen. Kein zweiter KI-Weg mit eigenen Modellaufrufen.
- **D5 Kein Formulareditor:** Das Studio bietet keinen Token-Editor. Von Hand bleibt `DESIGN.md` im Explorer editierbar; das Studio bemerkt Änderungen von außen und erzeugt `tokens.css` neu.
- **D6 Verbindung zu Prototypen:** (a) Jeder Prototyp ist mit genau einem Designsystem verknüpft, der Standard ist vorbelegt, im Menü des Prototyps änderbar. (b) Erzeugen und Überarbeiten von Prototypen gibt das Designsystem als verbindliche Vorgabe mit. (c) Ändert sich ein Designsystem, bieten seine Prototypen „Übernehmen“ als Auftrag an. (d) Einen Prototyp unter einem anderen Designsystem vergleichen: später, eigenes Ticket.
- **D7 Musterseite:** Jedes Designsystem hat eine Musterseite (`preview.html`: Farben, Schrift, Abstände, Kernkomponenten mit Zuständen), die als Tab der Browser-Ansicht öffnet; Rückmeldungen, Aufträge und Review gelten dort unverändert.

Runde 2 – Anlegen, Ablage, Einstieg:

- **D8 Anlegen:** Das Plus im Studio bietet „Aus Beschreibung“ und „Aus dem Projekt ableiten“ (beide über den Dialog „Neue Session“ mit vorbelegtem Startauftrag), „DESIGN.md importieren“ (Kopie) und „Duplizieren“ (Kopie, ohne KI).
- **D9 Designsystem als Prototyp:** Ein Designsystem ist ein Prototyp mit `kind: "design-system"`, Quelle ist seine `preview.html`, genau eine Session (Zuordnung lokal nach N14). Tabs, Rückmeldungen, Aufträge und Review werden wiederverwendet; neu sind nur Tokens, Standard und Verknüpfung.
- **D10 Wer schreibt was:** Minimap erzeugt `tokens.css` deterministisch aus dem Frontmatter; der Agent pflegt `DESIGN.md` und `preview.html`, die Musterseite nutzt die Tokens.
- **D11 Verknüpfung:** Im eingecheckten `pr-<id>.json` (siehe D17). Neue Prototypen bekommen den Standard; bestehende Prototypen und Dev-URLs zeigen „Kein Designsystem“, bis der Nutzer eines wählt, nie still der Standard.
- **D12 Vorgabe an die KI:** Die Ideation (ohne Dateizugriff) bekommt den Inhalt von `DESIGN.md` im Prompt, gedeckelt auf 24 KB; darüber „Designsystem zu groß“ als Wort und kein Erzeugen. Auftragsdateien eines verknüpften Prototyps bekommen eine Verweiszeile „Designsystem: `<pfad>/DESIGN.md`, verbindlich“, keine Kopie.
- **D13 Vorhandene DESIGN.md:** Vorhandene `DESIGN.md`-Dateien im Projekt (etwa im Wurzelordner) zeigt das Studio als „nicht eingerichtet“. Beim ersten Öffnen: „Verknüpfen“ (vorgewählt; das Designsystem zeigt auf die Datei an ihrem Ort) oder „Importieren“ (Kopie). Ein verknüpftes Designsystem hat `tokens.css` und `preview.html` in seinem Ordner unter `.minimap/studio/design-systems/`.
- **D14 Einstieg:** Abschnitt „Designsysteme“ in der linken Seitenleiste des Studios über den Prototypen: Name, Wort „Standard“, Zahl verknüpfter Prototypen, gegebenenfalls „Tokens ungültig“. „Als Standard setzen“ im Menü des Designsystems; die Studio-Übersicht bekommt denselben Abschnitt.
- **D15 Löschen:** Mit verknüpften Prototypen erst, wenn sie im selben Dialog auf ein anderes Designsystem umgehängt sind (Standard vorbelegt). Der Standard erst, wenn ein anderes Standard ist. Löschen entfernt den Ordner; eine verknüpfte Datei bleibt. Kein Archiv, Git ist die Historie.

Runde 3 – Tokens und Änderungen:

- **D16 Tokens im Prototyp:** Ein verknüpfter Prototyp trägt einen markierten Block `<style data-design-system="ds-…">` mit den `--ds-*`-Variablen; der Auftragstext verlangt, nur diese Variablen zu nutzen. Ändern sich die Tokens, ersetzt Minimap nur diesen Block, deterministisch über den Datei-Port mit `expect` auf den Hash (S2), ohne KI und ohne Auftrag (Bedingungen in D23).
- **D17 „Designsystem geändert“:** `pr-<id>.json` (Schema-Fassung 2) hält `design_system: { id, guidance_hash }`. Der Hash deckt nur den Leitlinien- und Komponententeil von `DESIGN.md` ab. Weicht er ab, zeigt der Prototyp „Designsystem geändert“ mit „Übernehmen“ (Auftrag an seine Session) und „Ignorieren“ (nur Hash setzen). Minimap setzt den Hash beim Anlegen, beim Wechsel der Verknüpfung und wenn ein „Übernehmen“-Auftrag mit Ergebnis zurückkommt; nur der Hauptprozess schreibt ihn.
- **D18 Auf alle übernehmen:** „Auf alle übernehmen (n)“ auf der Seite des Designsystems erzeugt je Prototyp einen Auftrag an dessen Session und folgt der Warteschlange (N5): „Wartet“ bei nicht freier Session, „Keine Session“ wird übersprungen.
- **D19 Ideation:** Im Ideenschritt eine Auswahl „Designsystem“ (Standard vorbelegt, „Keins“ möglich). Das gewählte geht in den Prompt (D12); die erzeugte Fassung ist damit verknüpft, samt Token-Block (D16). Die Ausgabeprüfung der Ideation lässt genau diesen einen `<style data-design-system>`-Block zu.
- **D20 Token-Prüfung:** Valibot nach DESIGN.md-Format, nachsichtig: `name` und `colors` Pflicht; `typography`, `spacing`, `rounded`, `components` optional; unbekannte Schlüssel bleiben und werden ignoriert. Ungültig: „Tokens ungültig“, letzte gute `tokens.css` und Token-Blöcke bleiben.
- **D21 Auftragstexte:** Start- und Übernehmen-Aufträge kommen aus dem i18n-Katalog in der Sprache der Oberfläche und nennen Dateien und Regeln (DESIGN.md-Format; `preview.html` zeigt Farben, Schriftskala, Abstände und jede Komponente aus `components` mit Zuständen; nur `--ds-*`-Variablen). Kein Skill, keine Hook, keine Änderung an der Claude-Code-Konfiguration.

Runde 4 – Schreiber und Worktrees:

- **D22 Worktrees:** Arbeitet die Session eines Designsystems in einem Worktree, zeigt die Musterseite dessen Stand (S12). Liste, Standard, „Tokens ungültig“ und die Token-Blöcke anderer Prototypen richten sich nach `DESIGN.md` im Ordner des Fensters (S8); eine Änderung erreicht verknüpfte Prototypen erst nach dem Merge. Solange beide abweichen: „Im Worktree geändert“.
- **D23 Token-Blöcke und laufende Sessions:** Minimap schreibt den Block nur, wenn die Session des Prototyps *frei* ist oder er keine hat; sonst „Tokens warten“, geschrieben beim nächsten *frei*. Ziel ist die Quellwurzel nach S12, immer mit `expect` auf den Hash; eine Ablehnung lässt „Tokens warten“ stehen und versucht es beim nächsten *frei* erneut. Nie zwei Schreiber zugleich.
- **D24 Clickdummy zuerst:** Vor dem Ticketschnitt ein Clickdummy (`npm run clickdummy -- design-systems/design-systems`), danach Tickets zur Triage.

## Entscheidungen Clickdummy (2026-12-18)

- **D25 Prototypen am Designsystem:** Die Spalte neben der Musterseite hat die Reiter „Rückmeldungen (n)“ und „Prototypen (n)“; „Prototypen“ listet die verknüpften Prototypen mit Session und Zustandswort, oben „Auf alle übernehmen (n)“. Reicht der Platz nicht (N6), stehen „Chat“, „Rückmeldungen (n)“ und „Prototypen (n)“ als Reiter der rechten Seitenleiste.
- **D26 Clickdummy-Daten:** Rahmen und Sessions aus diesem Repo, die `DESIGN.md` im Wurzelordner als „nicht eingerichtet“ (oder verknüpft als „Minimap“), dazu die erfundenen Designsysteme „Kundenportal“ (Standard) und „Marketing“ mit Prototypen eines fiktiven Kundenportals.

## Entscheidungen Review (Interview 2026-12-18)

Aus dem Impeccable-Review der Runde 2 (22/40); alle Empfehlungen angenommen.

- **D27 Übernehmen als Auftrag** (R1): „Übernehmen“ und „Auf alle übernehmen“ gehen durch eine Vorschau wie `StudioHandoffPreview`: je Prototyp senden (Session *frei*), einreihen (*läuft*, *braucht dich*), fortsetzen und senden (*beendet*, nach `nextAccess`) oder ohne Session (übersprungen). Erst „n Aufträge senden“ stellt zu; danach eine Ergebniszeile („2 gesendet · 1 wartet · 1 ohne Session“); ein wartender Auftrag hat „Zurückhalten“ (N5). Ein Prototyp ohne Session behält „Designsystem geändert“ und bietet „Neue Session …“. Der Zähler an „Auf alle übernehmen (n)“ zählt nur Prototypen mit Session.
- **D28 Erste Verknüpfung** (R2, ändert D17): Wird ein Designsystem neu verknüpft oder gewechselt, ersetzt Minimap den Token-Block sofort, der Prototyp steht aber auf „Designsystem geändert“, bis ein „Übernehmen“ mit Ergebnis zurückkommt. Den `guidance_hash` setzen nur Übernehmen (mit Ergebnis) und Ignorieren, nicht das Verknüpfen.
- **D29 Ohne Session** (R3): Importieren, „Am Ort verknüpfen“ und Duplizieren starten keine Session. Fehlt die Musterseite, zeigt die Seite „Musterseite fehlt“ mit „Session starten …“. Duplizieren kopiert die Musterseite mit.
- **D30 Rückgängig nach Ignorieren** (R4): Die Leiste zeigt „Ignoriert · Rückgängig“, bis der Tab verlassen wird; danach endgültig.
- **D31 Abschnitt in der Seitenleiste** (R5, ergänzt D14): einklappbar, Zustand je Ordner gemerkt. Ab sieben Designsystemen nur Standard, das offene und auffällige (geänderte Prototypen, „Tokens ungültig“, Worktree, Session *braucht dich*), dazu „Alle anzeigen (n)“. Reihenfolge: Standard zuerst, dann nach Namen.
- **D32 Prototypzeilen** (R6, ändert `StudioPrototypeRow`): „Designsystem geändert“ und „Tokens warten“ stehen als Wort in der Session-Zeile, an der Stelle von „n offen“.
- **D33 Worktree sperrt nicht** (R7, ergänzt D22): „Auf alle übernehmen“ bleibt bei „Im Worktree geändert“ verfügbar; Aufträge verweisen auf die `DESIGN.md` im Ordner des Fensters. Die Leiste nennt den Worktree („Im Worktree geändert · <name>“). Nach dem Merge folgt ein neues „Designsystem geändert“.
- **D34 Session beim Löschen** (R8, ergänzt D15): Die Session bleibt unberührt, nur die Zuordnung fällt weg; der Löschdialog zeigt Ordner und Session mit Statuswort.
- **D35 Ableiten bleibt** (R9): „Aus dem Projekt ableiten …“ bleibt auch bei vorhandener, nicht eingerichteter `DESIGN.md`, ohne zusätzlichen Hinweis.
- **D36 Zwei Zeilen je Designsystem** (R10): Name mit „Standard“; darunter Session mit Statuswort und die Zustände („n geändert“, „Tokens ungültig“, „Im Worktree geändert“, „→ Datei“). Die Zahl der Prototypen steht im Tooltip und in der Spalte „Prototypen (n)“.

## Entscheidungen Nacharbeit (2026-12-19)

- **D37 Geöffnete Dateien ohne Standard** (F11, schärft D11): Den Standard bekommt nur ein Prototyp, den Minimap oder ein Agent anlegt: „Prototyp erstellen …“ (ohne Quelle, die Session schreibt die Datei), eine Fassung der Ideation (ihre Wahl, Standard vorbelegt) und die Abläufe der Designsysteme. Eine vorhandene HTML-Datei, die der Nutzer als Prototyp öffnet (Explorer „Im Studio öffnen“, ein erkannter Clickdummy), steht auf „Kein Designsystem“; erst „Designsystem wählen …“ verknüpft sie und schreibt den Token-Block. Grund: Minimap schreibt nie ungefragt in eine Datei des Nutzers.
- **D38 Fassung der Ideation steht auf aktuell** (ergänzt D17, D28): Eine Fassung, die mit einem Designsystem erzeugt ist, entstand nach dessen Leitlinien. Der Hauptprozess merkt beim Erzeugen den `guidance_hash` der `DESIGN.md`, die in den Prompt ging (in `version.json` der Fassung, nicht aus dem Ergebnis gerechnet), und setzt ihn beim Anlegen ihres Prototyps. Sie zeigt darum nicht gleich „Designsystem geändert“; ändert sich das Designsystem danach, schon. Das Verknüpfen eines bestehenden Prototyps setzt weiter keinen Hash (D28); ältere Fassungen ohne gemerkten Hash bleiben bei `null`.
- **D39 Abschnitt in der Übersicht** (F4, setzt D14 um): Die Studio-Übersicht ist der Hauptbereich ohne offenen Tab („Kein Tab offen“). Unter ihren Knöpfen steht derselbe Abschnitt „Designsysteme“ wie in der Seitenleiste (dieselbe Komponente und Zeilen, keine Kopie), kompakt und ohne Zuklappen: Das Zuklappen gehört der Seitenleiste und bleibt dort je Ordner gemerkt. Der Clickdummy hat keinen eigenen Zustand der Übersicht; maßgeblich sind darum die Zeilen der Seitenleiste.
- **D40 „Keins“ beim Löschen** (F10, ergänzt D15): Der Löschdialog bietet neben den anderen Designsystemen „Keins“ als Ziel; die verknüpften Prototypen stehen danach auf „Kein Designsystem“. Das bleibt so: Der Nutzer wählt es ausdrücklich (vorbelegt ist der Standard), und es ist der einzige Weg, ein Designsystem zu löschen, wenn es kein anderes passendes gibt, ohne Prototypen still einem fremden Designsystem zuzuordnen. Abgedeckt von `StudioDesignSystemDeleteDialog.test.ts` („Keins“ hängt ab).

## Clickdummy

[prototype/design-systems/](prototype/design-systems/README.md), Runde 1 und Runde 2 (Review und Politur) vom 2026-12-18.

## Tickets

[issues/](issues/)
