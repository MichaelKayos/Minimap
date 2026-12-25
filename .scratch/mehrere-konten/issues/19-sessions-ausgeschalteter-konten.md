---
stage: verify
description: "Sessions eines ausgeschalteten Kontos bleiben sichtbar, lassen sich aber nicht fortsetzen."
---
# 19: Sessions ausgeschalteter Konten

**What to build:** Sessions eines im Projekt ausgeschalteten Kontos bleiben lesbar, nennen den Grund und lassen sich nicht fortsetzen.

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) D20 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Die Session steht im Raster und ist lesbar, mit „Konto in diesem Projekt aus“ als Wort.
  - Prüfung: standard · Komponententest · studio
- [x] Fortsetzen, neue Nachrichten und Antworten im Hintergrund lehnt Minimap mit diesem Grund ab. Eine laufende Session endet normal.
  - Prüfung: critical · Test je Weg · manual
- [x] Schaltet der Nutzer das Konto wieder ein, geht es ohne Neustart weiter.
  - Prüfung: standard · Test · studio

## Comments

2026-12-24: Angelegt nach den Entscheidungen D19 bis D22.

2026-12-24: Gebaut (Pull Request #356). Rechte und Gründe in `src/main/sessions/native-access.ts`, Fortsetzen in `resume.ts`, Wort in `AccountOff.vue`.

- Belege: `account-off`, `native-account`, `ipc/plugins/inbox/resume`, `account-turns`, `SessionTile`, `SessionFooter`, `NativeChatIdentity`, `NativeChat.account`.
- Grenze: Eine Session im Hintergrund oder Terminal, die `claude` noch als laufend führt, lässt sich weiter anhängen; dort Eingetipptes geht an ihr Konto. Führt `claude` sie ohne Prozess, kann das Anhängen sie wecken (aus dem Code gelesen, nicht beobachtet).

2026-12-24: Die Grenze zum Anhängen schließt [22](22-laufende-sessions-ausgeschalteter-konten.md).
