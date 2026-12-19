# 54: Agents und Inbox als gemeinsamen Bereich prüfen

**What to build:** Wie schnell findet die Person die nächste notwendige Entscheidung und kehrt danach an den richtigen Ursprung zurück?

**Type:** prototype

**Status:** needs-info

[G1–G7](../spec.md) · [Software-Design und Prüfplan](../specs/agent-runtime.md) · [Framework-Vergleich](../research/agent-runtime/vergleich.md)

## Abnahmekriterien

- [ ] Mit 1030 und 1280 Pixeln sind Aufträge, Rückfragen, offene Freigaben und die nachgeordneten Profile über das Ribbon erreichbar. Status und Fokus sind ohne Farbe erkennbar.
- [ ] Zwei Fenster desselben Projektordners zeigen den gleichen Auftrag einmal. Ein anderes Projekt und ein weiterer Worktree zeigen keine Details. Öffnen und erneutes Laden starten keine Ausführung.
- [ ] Die Person findet die fachliche Entscheidung in ihrem Werkzeug wieder. Leere Liste, abgelehnter Seitenwechsel und nicht mehr erreichbares Ziel haben einen sichtbaren Zustand.
- [ ] Die Übersicht zählt die gemeinsame Scan-Rückfrage aus Auftrag und Chat nur einmal. Die Nachricht kann gelesen und beantwortet werden, ohne eine Freigabe auszulösen.
- [ ] „Neue Nachricht“, Antwortentwurf, Ungelesen, Archiv und Wiederherstellung sind auch bei schmalem Fenster erreichbar. Ein Link aus der Inbox führt in den gemeinsamen Bereich.
- [ ] Die Verwaltung von Profilen, Akteuren und Teams ist ausschließlich im gemeinsamen Bereich erreichbar. Der Interview-Link führt dorthin und die Rückkehr erhält die angefangene Antwort.
- [ ] Die vier Abschnitte lassen sich einzeln ein- und ausklappen. Bei vielen Profilen führen Name und Rolle zum passenden Actor. Die Auswahl geht auch per Tastatur.
- [ ] Ein Profil öffnet die eigene Gesprächsseite mit Eingabefokus. Beim erneuten Öffnen kann die Person direkt eine neue Nachricht schreiben oder darunter ein früheres Gespräch desselben Agents fortsetzen.
- [ ] Ein Entwurf für Alex bleibt beim Wechsel zu Sam getrennt. Profil und Inbox zeigen dieselbe Unterhaltung ohne doppelte Nachrichten. Archivierte Chats bleiben im Archiv.
- [ ] Der Statuspunkt im Direktchat zeigt mit einem Statuswort, ob der Agent antwortet, arbeitet, wartet, pausiert, bereit oder frei ist. Ein Profilwechsel lässt laufende Antworten und Aufträge weiterlaufen.
- [ ] Beim Öffnen einer Nachricht bleibt der Composer unter dem scrollbaren Verlauf sichtbar. Im Archiv stellt erst „Wiederherstellen und senden“ die Unterhaltung wieder her.
- [ ] Aus „Läuft“ öffnet ein Klick den vollständigen Auftragschat. Die Rückkehr zur Liste und erneutes Öffnen erhalten den Entwurf.

## Comments

16.12.2026 · [Leitstelle im gemeinsamen Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents). Der erste Entwurf zeigt fiktive Aufträge. Noch zu erproben sind die Wiedererkennung realer Quellen, die Reihenfolge bei vielen offenen Entscheidungen und die leere Ansicht.


16.12.2026 · G5 und G6 bündeln [Nachrichten](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#inbox), [Actor-Bibliothek](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors) und [Akteure & Teams](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#team). Die bestehende Zustelllogik und der bisherige Inbox-Datenbestand bleiben fachlich eigenständig.


16.12.2026 · Im Browser bei 700, 1030 und 1280 Pixeln geprüft. Die verknüpfte Frage erscheint in zwei Filtern und wird einmal gezählt. Antworten, ungelesen markieren, Archiv und Rückweg aus beiden Verwaltungsansichten wurden mit Beispieldaten durchgespielt. Ein ungesendeter Interviewtext blieb beim Wechsel erhalten. Die echte Zustellung und die Zuordnung mehrerer Fenster sind weiterhin offen.


16.12.2026 · [Profilseite](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#profile=0) und [27 Profile](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents&stress) bei 700, 1030 und 1280 Pixeln geprüft. Die Simulation trennt neue Nachrichten von Antworten und bewahrt Entwürfe während des Tab-Wechsels innerhalb des Clickdummys.

16.12.2026 · Impeccable-Review und Überarbeitung im [Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents&stress). Die Ausgangsbewertung war 30/40. Bei 1030 × 800 sind acht Profile vollständig sichtbar. Ein leerer Betreff übernimmt die erste Textzeile. Offene Rückfragen sind in den letzten Gesprächen erkennbar. „Nachricht senden“ lässt die fachliche Entscheidung im Studio offen. Nach „Als ungelesen markieren“ bleiben Filter und Tastaturfokus erhalten. Die Liste zeigt bei schmalem Fenster keine Auswahl ohne sichtbare Detailansicht. Die Simulation wurde in Chromium mit 390, 700, 1030 und 1280 Pixeln geprüft.


16.12.2026 · [Zweite unabhängige Impeccable-Review](../research/agent-runtime/review-agents-inbox.md) zu `71dd23ca7`. Geprüft wurden sechs Einstiege bei vier Fensterbreiten. Der überarbeitete Profilchat und seine Vorlagen sind separat in [composer/03](../../composer/issues/03-profil-composer.md) erfasst.

16.12.2026 · G14 sortiert die Favoriten an den Anfang der Direktchat-Liste. Der Direktchat folgt vor Aufträgen, Inbox und Verwaltung. Die Sterne ändern den Interview-Standard nicht. [Prüfweg 58](58-agent-editor.md)
