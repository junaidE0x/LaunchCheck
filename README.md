# LaunchCheck

LaunchCheck is a pre-launch check for code built with AI tools. It finds common security mistakes, checks exact dependency versions for known issues, and can explain a finding in plain language.

It uses plain HTML, CSS, and JavaScript with Vite. GitHub repo fetching, dependency checks, and AI explanations run in server functions. The app can deploy on Netlify or Vercel.

## What it checks

Code checks run in your browser:

1. Hardcoded keys and passwords
2. `eval()` calls
3. Unsafe `innerHTML` (Acorn checks whether user input flows into it)
4. Unencrypted `http://` links
5. Sensitive data in `localStorage`
6. Known vulnerable dependencies from `package-lock.json` (checked against the OSV API)

Secrets are masked before they appear in findings, copied prompts, or AI requests.

## What is sent, and when

- **Pasted code, dropped files, and GitHub files:** the code scan runs in your browser. File content is not uploaded when you paste, drop, or scan it.
- **GitHub repo fetch:** when you click "Fetch repo", the repo URL goes to our server function. The function asks the public GitHub API for the file list and file contents, then returns them to your browser.
- **Dependency check:** when you run a scan and a `package-lock.json` file is present, the exact package names and versions go to our server function, which asks the OSV API. Nothing else is sent for this check.
- **AI explanation:** when you click "Explain with AI", the rule name and a short masked snippet (up to 300 characters) go to our server function, which sends them to the Gemini API. The snippet is masked again on the server.
- **Server host:** these functions run on the host you deploy to (Netlify or Vercel). Server logs may include request metadata.

## Setup

```bash
npm install
npm run dev
```

`npm run dev` serves the page with Vite. The `/api/*` functions need a local runtime that runs Netlify Functions or Vercel Functions:

```bash
npx netlify dev
# or
npx vercel dev
```

Other commands:

```bash
npm test        # run the unit tests with Node's test runner
npm run build   # build the site into dist/
```

## Deploy on Netlify

`netlify.toml` already sets the build command (`npm run build`), the publish folder (`dist`), the functions folder (`netlify/functions`), and the `/api/*` routing.

Netlify Functions only deploy when Netlify runs a build. A zip upload (drag and drop) does **not** deploy the functions. Use Git or the Netlify CLI.

**Option A: Git deploy**

1. Push this folder to a GitHub, GitLab, or Bitbucket repository.
2. In Netlify, choose **Add new site → Import an existing project** and pick the repository.
3. Keep the build command `npm run build` and publish folder `dist` (also set in `netlify.toml`). Click **Deploy site**.

**Option B: Netlify CLI**

1. In the project folder, run `npx netlify login` and then `npx netlify deploy --prod --build`.
2. The CLI builds the site and uploads the functions.

**Environment variables (both options)**

4. Go to **Site configuration → Environment variables** (older menus say **Site settings → Environment variables**).
5. Add `AI_API_KEY`. Optionally add `AI_MODEL` and `GITHUB_TOKEN`.
6. Go to **Deploys → Trigger deploy → Deploy site** so the functions pick up the new variables.
7. Open the site URL and run one scan to check the functions work.

## Deploy on Vercel

`vercel.json` sets the build command (`npm run build`), the output folder (`dist`), and a 30-second limit for the functions. The three functions live in `api/` and reuse the same code as the Netlify Functions, so both hosts work from one codebase.

1. Push this folder to a GitHub, GitLab, or Bitbucket repository.
2. In Vercel, choose **Add New → Project** and import the repository. Vercel detects Vite and reads the build settings from `vercel.json`.
3. Go to **Settings → Environment Variables** and add `AI_API_KEY`. Optionally add `AI_MODEL` and `GITHUB_TOKEN`.
4. Click **Deploy**. If you added the variables after the first deploy, open **Deployments** and redeploy so the functions see them.
5. Open the site URL and run one scan to check the functions work. In **Settings → Functions** you should see `api/github`, `api/osv`, and `api/explain`.

The page calls `/api/github`, `/api/osv`, and `/api/explain` on both hosts. Vercel maps those paths to `api/*.js` automatically; Netlify maps them with `netlify.toml`.

## Environment variables

Set these in Netlify (Site configuration → Environment variables) or Vercel (**Settings → Environment Variables**), or in a local `.env` file for `netlify dev` or `vercel dev`. To start a local file, copy `.env.example` to `.env`. Never put keys in frontend code.

| Name | Required | Purpose |
| --- | --- | --- |
| `AI_API_KEY` | For AI explanations | Gemini API key. Without it, "Explain with AI" shows a clear error and the built-in explanation stays. |
| `AI_MODEL` | No | Gemini model name. Defaults to `gemini-3.8-flash`. Google shuts models down over time; if AI errors mention the model, set a current model from Google AI Studio. |
| `GITHUB_TOKEN` | No | A GitHub token raises the GitHub API rate limit for repo fetches. Public repos work without it. |

`.env` is listed in `.gitignore`.

## Limits

- **Repo fetch:** up to 100 files, 100 KB per file, and 2 MB in total. It skips `node_modules`, build folders, hidden files, binaries, media, and file types that are not scanned. Skipped files are listed in the report.
- **Dependency check:** up to 300 packages per check. Only exact versions from `package-lock.json` are checked. Other lock files are not read.
- **AI explanations:** 10 requests per minute per visitor (server) and 10 per minute in the browser. Each snippet is capped at 400 characters on the server. Answers are shown as plain text.
- **GitHub and OSV:** if either service is slow or down, the page shows an error and keeps the rest of the report.

## Limitations

- LaunchCheck finds common patterns. A clean report does not mean your code is secure.
- `package-lock.json` is the only supported lock file.
- GitHub repo scanning reads the default branch only.
- Acorn parses JavaScript. Files that do not parse (for example TypeScript with type syntax or JSX) use pattern rules for `innerHTML` instead.
- The rate limit for AI explanations is kept in function memory. It is best-effort and resets when the function restarts.
- AI answers can be wrong. The built-in explanation is always shown and is not replaced.
- `AI_MODEL` must be a model your Gemini key can use. If Google shuts a model down, the AI error names the problem and the server log shows the upstream status and body.
- The editor and report are designed for quick checks of small to medium files. Very large files may be skipped by the repo fetch.

## Project layout

- `index.html`, `app.js`, `style.css` — page and UI
- `rules.js` — detection rules and secret masking
- `scanner.js` — scanning, batched multi-file API, Acorn `innerHTML` flow check
- `lib/dependencies.js` — lock-file parsing and OSV helpers
- `netlify/functions/` — shared server handlers: `github.js`, `osv.js`, `explain.js`
- `api/` — Vercel function wrappers that call the shared handlers
- `netlify.toml`, `vercel.json` — build and routing settings for each host
- `tests/` — unit tests for rules, scanner, dependencies, and AI input handling
