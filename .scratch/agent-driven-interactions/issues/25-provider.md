# 25: Zweiten Provider mit demselben Vertrag anbinden

**What to build:** Prüfe den zweiten Provider anhand des Codex-Adapters mit einem autorisierten, isolierten Konto. Halte die Fähigkeit bei fehlendem Nachweis deaktiviert.

**Type:** task

**Blocked by:** 41

**Status:** needs-triage

Plan: [Q6, Q73–74, Q81](../specs/entscheidungen.md) · [Auftrag 25](../specs/uebergabe.md#auftrag-25) · [Providerprüfung](../specs/native-sessions.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] Codex durchläuft Quick und Custom in einer isolierten Testumgebung. Die tatsächlich unterstützten Fähigkeiten, Einschränkungen und Versionen sind festgehalten.
- [ ] Fehlende Push-Fähigkeit führt zum sichtbaren Abrufweg. Konfiguration und Schreiberregel bleiben gewahrt.
- [ ] Vertrag, SDK und Katalog bestehen unabhängig von Electron getestete Beispiele. Ohne Provider bleiben lokale Seiten nutzbar.

## Comments
