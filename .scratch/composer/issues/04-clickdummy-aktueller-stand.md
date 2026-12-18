# 04: Clickdummy des aktuellen Stands

**What to build:** Ein Clickdummy auf der Clickdummy-Werkbank zeigt den Composer, wie er heute gebaut ist: Eingabe und Antwortverlauf der Agenten-Session und des Inbox-Chats in ihren wichtigen Zuständen.

**Type:** prototype

**Status:** needs-triage

## Abnahmekriterien

- [ ] `npm run clickdummy -- composer/aktueller-stand` zeigt den echten Chat einer Agenten-Session mit Verlauf und Antwort über der Eingabe; Senden erzeugt eine gestreamte Antwort.
- [ ] Zustände für frei, läuft, braucht dich (Rückfrage), Warteschlange, beendet und den Inbox-Chat sind über das Panel und Hash-Links erreichbar.
- [ ] Randfälle (schmale Seitenleiste 380 px, lange Dateinamen, Skills nicht unterstützt) und Lastdaten (`#last`) zeigen Größenprobleme.
- [ ] Der README nennt, was echt und was Beispieldaten ist, und die Hash-Links.

## Comments

18.12.2026 · [Clickdummy „Aktueller Stand“](../prototype/aktueller-stand/README.md): echte `NativeChat` und `InboxView` mit Beispieldaten, neun Zustände, drei Randfälle und Lastdaten. Im Browser durchgeklickt: Senden mit gestreamter Antwort in `#antwort`, Weiterstreamen in `#laeuft`, Senden mit Antwort des Agenten in `#inbox`, `#entwurf&seitenleiste&lange-namen`. Die übrigen Zustände nur in Bildern bei 1280, 1030 und 700 px geprüft. Auffällig im heutigen Stand: Eine volle Warteschlange (`#warteschlange&last`) drückt den Verlauf weit nach oben; die Überschrift „Inbox“ trägt beim Öffnen einen Fokusrahmen.
