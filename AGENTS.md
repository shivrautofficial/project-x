<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# URJA — ENGINEERING PRINCIPLES

URJA is intended to become a reliable EV charging marketplace, not just a frontend demonstration.

All development must follow these principles:

1. Correctness over speed.
2. Security over convenience.
3. Real backend integration over fabricated functionality.
4. Database consistency over client-side assumptions.
5. Reusable architecture over duplicate implementations.
6. Mobile usability over desktop-only design.
7. Transparent financial operations over approximate calculations.
8. Privacy by default, especially for residential charging providers.
9. Testable functionality over visual-only completion.
10. Documentation for every significant architectural change.

Before modifying any existing functionality:
- Inspect its implementation.
- Understand its dependencies.
- Identify the risks.
- Preserve backward compatibility wherever possible.

Never silently:
- Delete database records.
- Reset databases.
- Change production configurations.
- Expose secrets.
- Activate live payments.
- Change financial calculations.
- Modify user permissions.
- Deploy unapproved changes.

Every development task must finish with:
- Summary of implementation.
- Files changed.
- Database changes.
- Tests performed.
- Test results.
- Remaining issues.
- Recommended next action.

Do not mark incomplete or untested functionality as complete.

The long-term goal is to make URJA a dependable marketplace for EV charging infrastructure, private charger sharing and commercial charging networks.