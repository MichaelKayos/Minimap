# 05: Seite „Inbox“ zum Lesen

**What to build:** Zeile „Inbox“ in der Seitenleiste und eine Seite mit Liste, Filtern, Suche, Verlauf und Details, wie im Clickdummy; zunächst nur lesend.

**Type:** task

**Blocked by:** 04

**Status:** needs-triage

Plan: [spec.md](../spec.md), §7, Q27, Q29, Q31. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [ ] Zeile „Inbox“ unter „Alle Sessions“ und „Features“; zeigt die Zahl offener Chats (Q29).
- [ ] Liste mit Filtern „Braucht dich“, „Ungelesen“, „Alle“, „Archiv“ und Suche nach Titel, Teilnehmer und Referenz; je Zeile Titel, Zeit, letzter Absender mit Ausschnitt, ein Zustandswort, „n neu“ und erste Referenz.
- [ ] Verlauf als Zeilen ohne Blasen und Avatare, in einer linksbündigen Lesespalte; Markdown sicher gerendert, ohne rohes HTML und ohne Anfragen nach außen (§9.1).
- [ ] Details als Leiste: über dem Verlauf, daneben erst bei genug Breite; Öffnen verschiebt den Verlauf nicht; × schließt.
- [ ] Leerer Zustand nur mit „Neuer Chat“ und „Agent anlegen“ (Q27); schmale Breite zeigt Liste oder Verlauf mit Zurück.
- [ ] Texte nur aus dem Katalog, DE und EN; Statuswörter immer als Wort.
- [ ] Komponententests; e2e mit Fixture-Chats unter `fixtures/agent-inbox/`.

## Comments
