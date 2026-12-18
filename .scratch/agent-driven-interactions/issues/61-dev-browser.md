# 61: Dev-Browser aus der Session öffnen

**What to build:** Öffne über open_dev_browser die registrierte Studio-Quelle der Session und erhalte die Gesprächsposition.

**Type:** task

**Blocked by:** 20, 34

**Status:** needs-triage

Plan: [Q7, Q12, Q46, E13, Q86](../specs/entscheidungen.md) · [Dev-Browser](../specs/dev-browser.md) · [Auftrag 61](../specs/uebergabe.md#auftrag-61) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang

Nutze die Studio-Quelle aus 20 und den Linkweg aus 34. Der native Composer ist über 20 → 18 → native-agent-sessions/47 abgedeckt. Setze open_dev_browser, dev_status und dev_close um. Die Prüffreigabe und Aktualisierung folgen in 62 und 63.

[Quellen](../../../src/main/studio/sources.ts) · [Studio-MCP](../../../src/shared/studio/studio-mcp.ts) · [BrowserHost](../../../src/main/adapters/electron/browser-host.ts)

## Nachweis

[Quelltests](../../../tests/unit/main/studio/sources.test.ts) · [Sessionstart](../../../tests/unit/main/sessions/new-session.studio-tool.test.ts)

Die bestehenden Tests um die folgenden Fälle erweitern. Nur isolierte Fixtures und Test-Provider verwenden. Der [Referenzlauf](../specs/dev-browser.md#referenzprüfung-und-produktabnahme) veranschaulicht das Verhalten. Der Produktcode importiert nichts aus .scratch.

## Abnahmekriterien

- [ ] Ein zweiter Aufruf nutzt dieselbe Instanz. Fremde Session, freie URL und ungeprüfter Pfad werden abgelehnt. Die Quelle stammt aus dem vorhandenen Studio-Register.
- [ ] Der Einstieg ist aus nativem Composer, Terminal und Interaktionsrahmen erreichbar. Kein Agentenaufruf öffnet einen zweiten Schreiber.
- [ ] Ein Test weist nach, dass beim Öffnen noch keine Prüffreigabe besteht. Nicht verfügbare Provider zeigen einen Grund.
- [ ] Zwei parallele Aufrufe derselben Bindung öffnen genau eine Ansicht. Zwei Sessions mit gleichnamigen Prototypen bleiben getrennt. Ein fehlendes oder mehrdeutiges Ziel liefert einen lokalisierten Grund.
- [ ] dev_status enthält weder Nutzereingaben noch Dokumentinhalt. dev_close und Verbindungsende entziehen nur den eigenen Zugriff. Der Nutzerentwurf, Composer mit Anhängen und Leseposition bleiben erhalten.

## Comments
