# 09: Markdown-Darstellung aus der Dateivorschau herauslösen

**Früher:** `session-app/45`

**What to build:** Vorbereitender Umbau für [Leseansicht rendert Nachrichten als Markdown](../../sessions/issues/26-leseansicht-rendert-markdown.md). Die Markdown-Darstellung der Dateivorschau wird ein wiederverwendbarer Baustein: Aussehen (Überschriften, Listen, Tabellen, Code, Links), sichere Link-Behandlung (ein Link führt das Fenster nie weg, nur Adressen aus dem Netz öffnen sich im Browser) und Rendern im eigenen Arbeits-Thread. Der Arbeits-Thread kann bisher nur den letzten wartenden Auftrag erledigen. Künftig soll er auch viele Texte auf einmal rendern können, etwa alle Nachrichten einer Session. Für den Nutzer ändert sich nichts.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Aussehen und Link-Behandlung des gerenderten Markdowns stecken in einem Baustein, den die Dateivorschau nutzt und eine andere Ansicht ebenso nutzen kann
- [x] Der Arbeits-Thread rendert auf Wunsch mehrere Markdown-Texte in einem Auftrag und liefert jedes Ergebnis seinem Text zugeordnet
- [x] Die Sicherheitsregeln bleiben unverändert: HTML erscheint als Text, Bilder werden nicht geladen, nur Web-Adressen bleiben Link-Ziel
- [x] Die Dateivorschau sieht aus und verhält sich wie vorher (Gerendert/Quelltext, Links, Einfärbung, „Wird dargestellt …“)
- [x] Vorhandene Unit- und Ende-zu-Ende-Tests bleiben grün; der Mehrfach-Auftrag bekommt einen Vitest-Test

## Comments

### Beim Abschluss (2026-12-02)

- Geprüft mit Typecheck, Vitest (neu: Mehrfach-Auftrag des Arbeits-Threads) und der ganzen Ende-zu-Ende-Suite (41 grün). Die bisherigen Tests der Dateivorschau prüfen das unveränderte Verhalten.
- Der Arbeits-Thread behält weiterhin nur den letzten wartenden Auftrag. Wer viele Texte darstellt, schickt sie als einen Auftrag mit mehreren Texten und den nächsten erst nach der Antwort; so macht es die Leseansicht.
