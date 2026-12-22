# Project memory

## Product intent & audience

- LaunchCheck: pre-launch checker for beginners to find common security mistakes in AI-generated code before publishing.
- Plain HTML/CSS/JS with Vite (no React, TypeScript, or Tailwind). Netlify Functions are allowed and used for the backend.
- Files: `index.html`, `style.css`, `app.js`, `rules.js`, `scanner.js`, `lib/dependencies.js`, `netlify/functions/{github,osv,explain}.js`, `tests/`, `netlify.toml`, `README.md`.
- Explicit project brief lives in `.bolt/prompt`.

## Brand personality & voice

- "Pre-launch inspection desk" metaphor: crisp, modern, trustworthy — not a dark "hacker" theme.
- Beginner-friendly: plain-language explanations, actionable fix prompts.
- Honest: never say code is secure. Say what is sent and when. Show skipped files and failed checks.

## Visual design & UX direction

- Colors: background #EEF2F7 with faint blueprint grid; text #101B33; primary #2743E3; warning #FF6A1F; danger #D92D20; success #087F5B.
- Fonts (Google Fonts): Bricolage Grotesque headings, IBM Plex Sans body, IBM Plex Mono code only.
- Structure: header (logo, "How it works", "What we check") → hero → editor/report workspace → how-it-works → expandable rules list (5 code rules + dependency check) → footer disclaimer.
- Workspace: code editor left, inspection report right; stacked on mobile. GitHub repo URL field sits above the editor.
- Signature interaction: scan beam animates in batches; "Hold" / "No common issues found" stamp; score updates each rescan and shows before → after scores on rescan.
- Issue cards: severity, plain explanation, "Copy fix prompt", "Explain with AI". AI answers show as plain text below the built-in explanation. Clicking a line loads that repo file and highlights it.
- Editor supports paste, drag-and-drop on the drop box or editor, file input, and "Try sample code" (fake keys only).
- Repo findings are grouped by file. Skipped files show in a collapsible list.
- Dependency report shows package, issue summary, and fixed version from OSV; says when the check was skipped.
- Quality bar: responsive, keyboard accessible, good contrast, respects reduced motion, helpful empty/error states.

## Decisions, constraints & rationale

- Code scanning runs in the browser in `scanner.js` (Acorn for `innerHTML` flow analysis, pattern fallback on parse failure). `scanFiles()` handles many files.
- Detection and masking share one secret pattern; common key formats and Bearer tokens are also masked. Findings store masked source only. Raw secrets are never shown, copied, or sent.
- GitHub repo fetch goes through `netlify/functions/github.js`: public repos only, up to 80 files, 100 KB per file, 2 MB total; skips `node_modules`, build folders, hidden files, binaries, media, and unlisted types. Optional `GITHUB_TOKEN`.
- Dependency check uses exact lock-file versions from `package-lock.json` (v1–v3) via `netlify/functions/osv.js` and the OSV API. No lock file means the check is skipped and said so.
- AI explanations use `netlify/functions/explain.js` with Gemini. `AI_API_KEY` and `AI_MODEL` come from environment variables only. Snippet is masked on client and server, capped, wrapped as untrusted data, and answers show as plain text. Rate limit: 10/min per visitor (server memory) and 10/min in the browser. Built-in explanation stays if AI fails.
- `.env` is in `.gitignore`; Bolt preview image tags were removed; package name is `launchcheck`.

## Open questions & assumptions

- Serverless rate limiting is in-memory per function instance (best-effort).
- GitHub scanning reads only the default branch; only `package-lock.json` is supported.
- AI answers depend on the configured Gemini model and quota.
