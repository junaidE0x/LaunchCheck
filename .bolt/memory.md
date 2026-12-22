# Project memory

## Product intent & audience

- LaunchCheck: browser-only tool for beginners to check AI-generated code for common security mistakes before publishing.
- Files: `index.html`, `style.css`, `app.js`, `rules.js` — plain HTML/CSS/JS only (no React, TypeScript, Tailwind, backend).
- Explicit user instructions live in `.bolt/prompt`; see it for authoritative tech, rules, layout, and safety requirements.

## Brand personality & voice

- "Pre-launch inspection desk" metaphor: crisp, modern, trustworthy — explicitly not a dark "hacker" theme.
- Beginner-friendly: plain-language explanations, actionable fix prompts.

## Visual design & UX direction

- Colors: background #EEF2F7 with faint blueprint grid; text #101B33; primary #2743E3; warning #FF6A1F; danger #D92D20; success #087F5B.
- Fonts (Google Fonts): Bricolage Grotesque headings, IBM Plex Sans body, IBM Plex Mono code only.
- Structure: header (logo, "How it works", "What we check") → hero with scanner visible → editor/report workspace → how-it-works (paste, scan, fix) → expandable rules list → footer disclaimer (finds common mistakes only, no security guarantee).
- Workspace: code editor left, inspection report right; stacked on mobile.
- Signature interaction: scan beam animates down editor marking risky lines as it passes; "Hold" / "No common issues found" status stamp; score updates each rescan.
- Issue cards: severity, plain explanation, "Copy fix prompt"; clicking an issue scrolls to and highlights its line.
- Editor supports paste, drag-and-drop file upload, and "Try sample code" (fake keys only).
- Quality bar: responsive, keyboard accessible, good contrast, respects reduced motion, helpful empty/error states.
- Editor is layered (line numbers / code / highlights); layers must scroll together — line numbers stay fixed vertically; code and highlight layers must scroll horizontally in sync with the editing area so long lines aren't truncated (bug found and being fixed: highlights stayed in place while text scrolled).

## Decisions, constraints & rationale

- All scanning happens in-browser; user code is never run, uploaded, or stored — rendered as escaped text.
- Detected secrets are masked in the report and copied fix prompts; never echo raw secrets anywhere.
- Rules are hardcoded in `rules.js`: hardcoded keys/passwords, `eval`, unsafe `innerHTML`, `http://` links, sensitive data in `localStorage`.
- Editing during an active scan must reset scan state so the scan button can't stay disabled (edge case fixed).
- Starter demo files were removed; project contains only LaunchCheck implementation and assets.

## Open questions & assumptions

- Performance with very large pasted files (editor/report) is untested.
- Rule list is fixed; whether users will need custom rules or additional checks is unresolved.