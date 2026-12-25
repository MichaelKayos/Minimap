## Worum es geht

**Was:** <!-- Was gebaut wird, ein bis zwei Sätze in Alltagssprache. Verständlich ohne Tickets und Code: keine Pfade, Nummern, Klassennamen. -->

**Nutzen:** <!-- Was die Person, die es benutzt, davon hat: was heute stört und was danach leichter geht. -->

**Outcome:** <!-- Welche Veränderung wir erreichen wollen und woran wir sie erkennen. Steht im Plan ein messbares Ziel, dann dieses. Ist es eine Annahme, dann als solche. -->

<!-- Bild: direkt hier, wenn es etwas zu zeigen gibt. Screenshot aus Clickdummy oder App (docs/howto/bild-im-pull-request.md), sonst ein kleines Mermaid-Diagramm. Ein Bild reicht. Ohne sinnvolles Bild steht hier nichts. -->

**Vorhaben:** <!-- Der Titel aus docs/ueberblick/roadmap.md, sonst „neben der Roadmap“. -->

## Tickets

<!-- Je Ticket eine Zeile: `.scratch/<bereich>/issues/NN-titel.md` · sein Stand (gebaut, Nachprüfen, offen). -->

## Von Hand prüfen

<!-- Höchstens fünf Abläufe, die kein Test abdeckt, je eine Zeile. Sonst „nichts“. -->

## Offen

<!-- Bekannte Grenzen, Abweichungen, Folgearbeit, je eine Zeile. Sonst „nichts“. -->

## Änderungen

<details>
<summary>Für Reviewer</summary>

<!-- Höchstens acht Punkte zum Stand jetzt, je eine Zeile: neue Module, geänderte Verträge, Entscheidungen mit Verweis auf Plan oder ADR. Kein Verlauf der Commits. -->

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

<!-- Je Zeile ein Befehl mit kurzem Ergebnis, nur für den letzten Commit. Frühere Läufe und lange Belege stehen unter `## Comments` der Tickets. -->

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>
