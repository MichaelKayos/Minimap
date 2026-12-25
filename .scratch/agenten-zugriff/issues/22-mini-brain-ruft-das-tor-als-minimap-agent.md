# 22: Mini-Brain ruft das Tor als `minimap-agent`

**What to build:** Das Mini-Brain ruft das Tor der Agenten-API ohne Session als `minimap-agent` mit `agentId`; im Produkt ruft heute nichts `minimapAgentCaller`; abgespalten aus Ticket 15 (Kriterium 2).

**Type:** task

**Blocked by:** agents-actors-and-personas/69, agents-actors-and-personas/70, agents-actors-and-personas/71

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Das Mini-Brain ruft das Tor ohne Session als `minimap-agent` mit `agentId`; Freigaben hängen am Agenten und an der Umgebung, alle Sessions des Agenten erben sie.
  - Prüfung: standard · Test: Freigabe des Agenten gilt in zwei Sessions, endet mit dem Widerruf in beiden · manual

## Comments

- 2026-12-22 (Aufteilung, Orchestrator): Abgespalten aus [15](15-aufrufer-und-token-je-session.md), Kriterium 2. Den Aufrufer des Mini-Brains (`minimapAgentCaller`) gibt es, und der Test „ein Zugriff des Agenten gilt in zwei Sessions und endet mit dem Widerruf in beiden“ besteht (Prüfung Spec-Review 2026-12-20); im Produkt ruft ihn aber nichts, bis die Minimap-Agenten gebaut sind.
- 2026-12-22 (Aufteilung, Orchestrator): Gesperrt durch `.scratch/agents-actors-and-personas/issues/`: 69 (Grilling Minimap-Agenten mit Mini-Brain und Big-Brain), 70 (Spike Takt und Nachspielen), 71 (mitgelieferter Agent) (in den Kommentaren als „aap/69–71“ genannt, Entwurf `agents-actors-and-personas/specs/minimap-agenten.md`). Erst wenn dort ein Mini-Brain gebaut ist, das das Tor ruft, lässt sich das Kriterium im Produkt belegen.
- 2026-12-24 (Zielarchitektur, E144): Der Nutzer hat entschieden, dass der Lauf des Umbaus dieses Ticket mitbaut; es gehört nicht zu Pull Request #351. Status von `needs-triage` auf `ready-for-agent`. Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md), Schritt 6.
- 2026-12-25 (gebaut, Schreiber): Das Mini-Brain ruft das Tor im Zusammenbau (`operationsAt` in `src/main/app/minimap-agents-parts.ts`) mit `minimapAgentCaller`, ohne Session und ohne Token. Es hängt nicht am Schalter `mcpServerMinimap`: Der schaltet den Server und die lokale Tür (ADR 0054). „Seite mitsenden“ gilt auch hier. Test im Zusammenbau: `tests/unit/main/app/minimap-agents-parts.test.ts`, Abschnitt „Das Mini-Brain am Tor der Agenten-API“. Die Aktivierung baut agents-actors-and-personas/77, die Kennung am Tor schließt 76 ab. Offen: Live-Prüfung in der App.
