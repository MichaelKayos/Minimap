# 31: Board-Chat und Verlauf am Canvas

**What to build:** Chat für den vorhandenen Anbieter integrieren. Die Bedienung mit Ersatzanbieter und einer vorgeschlagenen Haftnotiz prüfen. Studio-Profile, Persona und Actor-Laufzeit folgen separat in 29.

**Type:** task

**Blocked by:** 03, 04, 19

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 7, 33, 34, 36.

## Abnahmekriterien

- [ ] Das Uhrsymbol klappt den Gesprächsverlauf unmittelbar über dem Composer ohne Dialog auf und zu. Neue Beiträge erscheinen unten. Die Eingabe bleibt verfügbar und behält ihren Entwurf. Nur der Sparkle-Button schaltet den gesamten Chat ein und aus.
- [ ] Der Composer am unteren Rand zeigt Actor, Modus und Kontext. Ein Klick auf den Kontext erlaubt eine Teilmenge. Enter sendet, Umschalt+Enter fügt einen Zeilenumbruch ein. Der Sparkle-Button blendet den Chat ein und aus. Entwürfe und offene Vorschläge bleiben pro Board und Profil erhalten.
- [ ] „Zuhören“ ist voreingestellt und hält einen Gesprächsbeitrag fest. „Mitschreiben“, „Co-Design“ und „Kritisch prüfen“ zeigen einen Vorschlag bei den Bezugsobjekten. Hilfslinien sind von gespeicherten Verbindungen unterscheidbar. Verwerfen ändert das Board nicht. Eine Übernahme ist rückgängig zu machen.
- [ ] „Neu prüfen“ stellt den ursprünglichen Auftrag wieder her und lässt den Kontext neu wählen. Die erneute Übermittlung geschieht ausdrücklich.
- [ ] „Im Chat besprechen“ fokussiert den Composer ohne Öffnen des Inspektors. Der Chat bleibt beim Start eines leeren Boards still. Der vorhandene Anbieterweg läuft im Test mit einem Ersatzanbieter. Die Auswahl eines Rahmens umfasst dessen Inhalt, eine gewählte Kante ihre beiden Endpunkte.
- [ ] Gespräch und Entwurf sind zwischen Profilen und Boards getrennt. Es gibt keinen Ausblende-Chevron. Der Sparkle-Button bleibt bei offenen Details erreichbar und bewahrt Entwurf, Verlauf und Vorschlag.

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#chat)

15.12.2026 · Übergabe an den Autopilot. Composer und lokaler Verlauf unabhängig vom Studio.
