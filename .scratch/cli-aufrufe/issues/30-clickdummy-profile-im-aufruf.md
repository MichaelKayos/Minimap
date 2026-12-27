# 30: Clickdummy: Profile im Teil „Aufruf“

**What to build:** Der Clickdummy aus 09 bekommt je Weg einen Block „Profile“: Abbildung je Profil, Zustand als Wort, Ändern, Entfernen, Zurücksetzen, feste Werte lesend.

**Type:** prototype

**Blocked by:** 09, 27

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Zustände: Vorgabe, geändert, fest (`read-only`, Codex-RPC), `flag-locked`, Folge bei Lockerung, Warnung bei `full`; Profile mit den Kennungen aus Q10 je Weg (Agenten-Turn ohne `approval`); die Wege `claude.background` (Dialog „Neue Session“) und `antigravity.terminal` mit ihrer Abbildung auf die Modi; `read-only` lesend; im Teil von Ollama das Werkzeugangebot nur lesend.
  - Prüfung: standard · alle Zustände erreichbar · studio
- [ ] Kein erklärender Hinweistext; Status immer als Wort.
  - Prüfung: review · Impeccable-Kritik ohne Befund dazu · studio
- [ ] Der Nutzer hat den Block abgenommen; Abweichungen stehen in der Spec.
  - Prüfung: critical · Abnahme des Nutzers im Ticket vermerkt · manual

## Comments

- 2026-12-22: Clickdummy unter `.scratch/cli-aufrufe/prototype/profile/` (README mit Hash-Links und sieben offenen Fragen mit Empfehlung, Bilder je Zustand bei 1280 und 1030 px unter `bilder/`); baut auf `../aufruf/` auf. Abnahme durch den Nutzer offen.
- 2026-12-22 (Abnahme Clickdummy, Orchestrator): Clickdummy abgenommen wie gebaut (Q33); Q36 (keine Rückfrage vor einer Lockerung, nur die Zeile mit der Folge), Q37 (Wahl „Profil“ auf jedem Weg mit Abbildung) und Q41 (übrige Fragen nach Empfehlung).
