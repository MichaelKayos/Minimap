# 04: Clickdummy des aktuellen Stands

**What to build:** Ein Clickdummy auf der Clickdummy-Werkbank zeigt den Composer, wie er heute gebaut ist: Eingabe und Antwortverlauf der Agenten-Session und des Inbox-Chats in ihren wichtigen Zuständen.

**Type:** prototype

**Status:** resolved

## Abnahmekriterien

- [x] `npm run clickdummy -- composer/aktueller-stand` zeigt den echten Chat einer Agenten-Session mit Verlauf und Antwort über der Eingabe; Senden erzeugt eine gestreamte Antwort.
  - Beleg: manuell · vom Nutzer am 18.12.2026 im Browser abgenommen · f4406db63
- [x] Zustände für frei, läuft, braucht dich (Rückfrage), Warteschlange, beendet und den Inbox-Chat sind über das Panel und Hash-Links erreichbar.
  - Beleg: manuell · vom Nutzer am 18.12.2026 im Browser abgenommen · f4406db63
- [x] Randfälle (schmale Seitenleiste 380 px, lange Dateinamen, Skills nicht unterstützt) und Lastdaten (`#last`) zeigen Größenprobleme.
  - Beleg: manuell · vom Nutzer am 18.12.2026 im Browser abgenommen · f4406db63
- [x] Der README nennt, was echt und was Beispieldaten ist, und die Hash-Links.
  - Beleg: manuell · vom Nutzer am 18.12.2026 im Browser abgenommen · f4406db63

## Comments

18.12.2026 · [Clickdummy „Aktueller Stand“](../prototype/aktueller-stand/README.md): echte `NativeChat` und `InboxView` mit Beispieldaten, neun Zustände, drei Randfälle und Lastdaten.

- Im Dev-Server durchgeklickt: Senden mit gestreamter Antwort, Unterbrechen, Rückfrage beantworten, Befehl einmal erlauben, `@` und `/` mit Auswahl, Warteschlange verschieben und entfernen, „Fortsetzen“ in `#beendet`, `&ohne-skills`, `#entwurf&seitenleiste&lange-namen`, Senden mit Antwort des Agenten in `#inbox`.
- Nur in Bildern des statischen Builds gesehen: alle Zustände bei 1280, 1030 und 700 px (davon angesehen: `#warteschlange&last`, `#leer`, `#inbox`, `#entwurf&last`, `#inbox&last`, `#antwort&panel`), keine Konsolenfehler.
- Auffällig im heutigen Stand: Eine volle Warteschlange (`#warteschlange&last`) und zwölf Bezüge (`#entwurf&last`) lassen den Composer stark wachsen und drücken den Verlauf nach oben; die Überschrift „Inbox“ trägt beim Öffnen einen Fokusrahmen; ein Skill-Bezug im gespeicherten Entwurf erscheint nicht als Chip.

18.12.2026 · Vom Nutzer abgenommen („Looks right“) und geschlossen. `npm run check` lief nicht: In diesem Worktree fehlt `oxlint` in `node_modules`; die Typprüfung von `tsconfig.web.json` war fehlerfrei.
