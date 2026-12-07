---
stage: verify
---

# 46: Liste rollt neben den Ticket-Details seitlich

**What to build:** Die Listenansicht eines Features passt sich dem Platz an, den sie hat, und rollt nie seitlich, auch wenn die Ticket-Details daneben offen sind.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Mit offenem Ticket bekommt die Liste bei 1200 px Fensterbreite 528 px Platz, braucht aber 749 px: Nummer, Typ, Spalte und Stand brechen nicht um (zusammen etwa 450 px), der Titel hat mindestens 200 px. Die Liste rollt seitlich, die Spalte „Stand“ ist abgeschnitten. Die Regel für schmal (`@media (width <= 720px)`) richtet sich nach dem Fenster, nicht nach dem Platz der Liste.

## Was passieren sollte

Die Liste nutzt den Platz, den sie hat: breit als Tabelle, schmaler ohne Spalte Typ, ganz schmal je Ticket in zwei Zeilen, ohne seitliches Rollen.

## Schritte zum Nachstellen

1. Fenster 1200 × 800, Feature Alpha öffnen, **Liste** wählen.
2. Ticket #02 öffnen.
3. Die Liste rollt seitlich; „Stand“ ist nur zur Hälfte zu sehen.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gemeldet vom Nutzer am 7. Dezember 2026 („die Liste lässt die Seite seitlich rollen“).
- Behoben in `WorkflowBoard.vue`: `.list-wrap` ist ein Container (`container: ticket-list / inline-size`). Ab 800 px Platz die Tabelle wie bisher, darunter ohne Spalte Typ (der Bug steht dann vor dem Titel), unter 600 px je Ticket zwei Zeilen: oben Nummer und Titel, darunter Spalte und Stand bündig mit dem Titel; die Kopfzeile bleibt für Screenreader. Die Auswahl der Spalte ist mindestens 8em breit („Klären“ war in der Tabelle abgeschnitten).
- Test: Der E2E-Fall `Workflow-Board (workflow-board/09)` emuliert 1200 × 800 mit offenem #02 in der Liste und prüft, dass `.list-wrap` nicht breiter rollt, als es ist. Vor der Behebung gemessen: 749 px Inhalt bei 528 px Platz.
- Geprüft unter Linux (Stufe `fake`) mit Bildern bei 1600, 1200, 960, 800 und 640 px Fensterbreite. Bei 960 px und schmaler liegen die Details über dem Board wie bisher. Nicht unter macOS und Windows geprüft.
- Nachgemeldet vom Nutzer (7. Dezember 2026, Bild aus dem Build `76f7326`): Auch ohne Details rollte die Liste seitlich. Ursache: Die Beschreibung erbte von der Karte `white-space: nowrap`; in einer Tabelle macht eine Zeile ohne Umbruch die Spalte so breit wie der ganze Text. Jetzt bricht sie in der Liste um, höchstens zwei Zeilen. Der E2E-Fall hat dafür ein Ticket mit langer Beschreibung und prüft die Liste auch ohne Details bei 1200 × 800; ohne die Behebung scheitert er (2922 px Inhalt bei 948 px Platz).
