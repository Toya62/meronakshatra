# Agent skills sources

Skills in this folder are copied from public GitHub repositories.
Each skill keeps its own `SKILL.md` and reference files.
License files are kept inside each skill folder where the source has one.
The `license` field in `SKILL.md` covers the Vercel skills.

Added on 2026-12-26. Commit pins are the source HEAD at copy time.

| Skill | Source repository | Commit | License |
| --- | --- | --- | --- |
| `vercel-react-best-practices` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/react-best-practices` | `18e8440f8e9eebe072fe1617bf19af957e942a97` | MIT |
| `vercel-composition-patterns` | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) `skills/composition-patterns` | `18e8440f8e9eebe072fe1617bf19af957e942a97` | MIT |
| `next-performance` | [vercel/next.js](https://github.com/vercel/next.js) `skills/next-performance` | `bc742d672dece384d5b9dbbc00121f3c2b7b26e9` | MIT |
| `next-bundle-optimizer` | [vercel/next.js](https://github.com/vercel/next.js) `skills/next-bundle-optimizer` | `bc742d672dece384d5b9dbbc00121f3c2b7b26e9` | MIT |
| `python-testing-patterns` | [wshobson/agents](https://github.com/wshobson/agents) `plugins/python-development` | `6bd882757248cbe78282d8625b61fec169bf3045` | MIT |
| `python-type-safety` | [wshobson/agents](https://github.com/wshobson/agents) `plugins/python-development` | `6bd882757248cbe78282d8625b61fec169bf3045` | MIT |
| `python-error-handling` | [wshobson/agents](https://github.com/wshobson/agents) `plugins/python-development` | `6bd882757248cbe78282d8625b61fec169bf3045` | MIT |
| `wcag-audit-patterns` | [wshobson/agents](https://github.com/wshobson/agents) `plugins/accessibility-compliance` | `6bd882757248cbe78282d8625b61fec169bf3045` | MIT |
| `screen-reader-testing` | [wshobson/agents](https://github.com/wshobson/agents) `plugins/accessibility-compliance` | `6bd882757248cbe78282d8625b61fec169bf3045` | MIT |
| `systematic-debugging` | [obra/superpowers](https://github.com/obra/superpowers) `skills/systematic-debugging` | `522986dabe61efd8bee711a6ffe30df679cf6195` | MIT |
| `test-driven-development` | [obra/superpowers](https://github.com/obra/superpowers) `skills/test-driven-development` | `522986dabe61efd8bee711a6ffe30df679cf6195` | MIT |
| `verification-before-completion` | [obra/superpowers](https://github.com/obra/superpowers) `skills/verification-before-completion` | `522986dabe61efd8bee711a6ffe30df679cf6195` | MIT |
| `webapp-testing` | [anthropics/skills](https://github.com/anthropics/skills) `skills/webapp-testing` | `719bc4d770751e89b8937629f83a2f87bcdef070` | Apache-2.0 |
| `security-audit` | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) `skills/security-audit` | `ff8913ca900023b4b50b7d0db54fb9c321d7d29f` | MIT |

## Why these skills

- Frontend: React 19 and Next.js 16 code patterns, rendering performance, and client bundle size.
- Backend: pytest patterns, strict type hints for mypy, and API error handling for FastAPI.
- Quality: root cause debugging, test first changes, and evidence before completion claims.
- Browser checks: Playwright recipes for local web apps.
- Accessibility: WCAG 2.2 audit steps and VoiceOver, NVDA, JAWS and TalkBack checks.
- Security: full codebase and diff security review, including auth, payments, secrets and dependencies.
