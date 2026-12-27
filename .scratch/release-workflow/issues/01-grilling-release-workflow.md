# 01: Grilling Release-Workflow: Version, Changelog und Ablauf eines Releases

**What to build:** Im Grilling entscheiden, wie Version, Tag, Changelog und der Release-Workflow auf GitHub Actions aussehen, die Spezifikation auf den Stand bringen und in Tickets schneiden. In diesem Ticket wird nichts gebaut.

**Type:** grilling

**Status:** resolved

Bezug: [Spezifikation](../spec.md), [updates/01](../../updates/issues/01-grilling-updates.md), [release/01](../../release/issues/01-release-stand-festlegen.md), [release/02](../../release/issues/02-pakete-veroeffentlichen.md), [security/05](../../security/issues/05-entscheidung-signieren-vor-veroeffentlichung.md), `.github/workflows/`.

Zu klären, unter anderem:

- Versionsschema: SemVer, Vorabversionen als `0.2.0-beta.1`? Wer erhöht die Version in `package.json`, und wie?
- Changelog: von GitHub erzeugte Notes, `CHANGELOG.md` oder beides? Was steht im Text des Releases (er erscheint in der App, `updates/05`)?
- Ablauf: Wer setzt den Tag, an welchem SHA, mit welchen grünen Prüfungen (`checks.yml`, `electron-e2e.yml`) vorher?
- Secrets und Rechte im Workflow (`GITHUB_TOKEN` mit `contents: write`; später Signierzertifikate aus `security/05`).
- SHA256-Prüfsummen neben den Paketen (`release/02`).

## Abnahmekriterien

- [x] Die Entscheidungen stehen in der Spezifikation.
- [x] Die Umsetzung ist in Tickets unter `issues/` geschnitten; `updates/02` nennt das Ticket, auf das es wartet.

## Comments

- 2026-12-12, angelegt aus dem Grilling von `updates/01` (Q9, Q16).
- 2026-12-15, Grilling geführt: 18 Entscheidungen in der [Spezifikation](../spec.md). Der Installer entsteht zuerst als Test-Build ohne Release (02); `appId` (03), Release-Entwurf (04) und Changelog (05) folgen. Abweichend vom Grilling Updates startet der Workflow nur von Hand, nicht durch einen Tag; den Tag legt der Workflow selbst an.
