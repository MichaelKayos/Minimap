---
stage: verify
description: "Einen Chat nach einem Wechsel der Anmeldung auf Klick fortsetzen."
---
# 20: Chat nach geänderter Anmeldung

**What to build:** Ein Chat, dessen Konto inzwischen anders angemeldet ist, sagt das und lässt sich auf Klick mit der neuen Anmeldung fortsetzen.

**Type:** task

**Blocked by:** keine

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) D22, D14 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Der Chat nennt den Wechsel und bietet das Fortsetzen an. Erst nach dem Klick geht etwas an die neue Anmeldung.
  - Prüfung: critical · Test · studio
- [x] Autopilot, Inbox, Workflows und Aufträge bestätigen den Wechsel nie selbst.
  - Prüfung: critical · Test · manual
- [x] Nach dem Klick gilt die neue Kennung für diesen Chat, auch nach einem Neustart. Andere Chats fragen selbst.
  - Prüfung: standard · Test · manual

## Comments

2026-12-24: Angelegt nach den Entscheidungen D19 bis D22.

2026-12-24: Gebaut (Pull Request #356). Vertrag `native.accept-login`; nur die Route des Fensters ruft ihn auf. Autopilot, Inbox, Workflows und Aufträge nutzen den gewöhnlichen Start, der mit `wrong-account` ablehnt und nichts sendet.

- Belege: `native-account` (auch nach Neustart), `NativeChat.account` (auch für wartende Nachrichten), `NativeRunStatus`. Dass kein Weg ohne Nutzer bestätigt, belegen Review und Suche nach den Aufrufern, kein eigener Test.
