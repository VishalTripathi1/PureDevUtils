# PureDevUtils — Priority 1 Security Remediation (2026)

**Date:** December 25, 2026  
**Branch:** `security-fixes/priority-1` (branched from `origin/seo-work` commit `84788f7`)  
**Commit status:** Changes left **uncommitted** on `security-fixes/priority-1` for review before committing. Nothing was pushed, merged, or deployed.  
**Scope:** Priority 1 remediation only (no Priority 2 or Priority 3 work started).

---

## 1. Summary of Changes

1. **JSON to CSV prototype-property handling (`tools/json-to-csv/logic.ts`):**
   - Replaced plain `{}` default accumulator in `flatten()` with `Object.create(null)` so special keys (`constructor`, `toString`, `valueOf`, `hasOwnProperty`, `__proto__`) are stored as ordinary own data properties without triggering inherited setters or prototype lookups.
   - Replaced `row[column] ?? ""` with `Object.hasOwn(row, column) ? row[column] : ""` when serializing CSV rows.
2. **JSON to CSV formula-injection guard (`tools/json-to-csv/logic.ts`, `content/tool-guides.ts`):**
   - Tightened `escapeCsv()` regex from `/^[=+\-@\t\r]/` to `/^(?:[\s\u0000-\u001f\u007f]*[=+\-@]|[\t\r])/` so formula prefixes preceded by leading whitespace or ASCII control characters are also prefixed with `'`, while keeping ordinary text, numeric values, and existing quoting unchanged.
   - Updated the `json-to-csv` limitations text in `content/tool-guides.ts` to document this behavior accurately.
3. **JSON Diff prototype-property lookup (`tools/json-diff/logic.ts`):**
   - Replaced `key in left` / `key in right` with `Object.hasOwn(left, key)` / `Object.hasOwn(right, key)` so `constructor`, `toString`, `__proto__`, etc. are accurately reported as `added`, `removed`, or `changed`.
4. **JSON to Python replacement-pattern corruption (`tools/json-to-code/logic.ts`):**
   - Changed `field.deserialize.replaceAll("KEY", JSON.stringify(jsonKey))` to `field.deserialize.replaceAll("KEY", () => JSON.stringify(jsonKey))` so `$&`, `$$`, `$'`, and `` $` `` inside JSON property names are preserved verbatim in generated Python code.
5. **Dependency security updates (`package.json`, `package-lock.json`):**
   - Upgraded `next` and `eslint-config-next` from `15.5.23` → `15.5.31` (patched 15.5 backport line).
   - Upgraded `overrides.sharp` from `^0.35.3` → `^0.35.6` (`libvips` `1.3.2` → `1.3.5`).
   - Ran `npm audit fix` (without `--force`) and `npm update brace-expansion` to apply compatible non-breaking security updates across transitive dev/build dependencies (`vite`, `source-map-js`, `js-yaml`, `cross-spawn`, `semver`, `@typescript-eslint/*`, `minimatch`, `brace-expansion`).
   - Kept `vitest` on `^3.2.7` (patchable only via major upgrade to `vitest@5.1.2`).
   - Result: `npm audit --omit=dev` dropped from **4 advisories (1 Critical, 2 High, 1 Moderate)** to **0 vulnerabilities**. Full `npm audit` dropped from **17 advisories (5 Critical, 4 High, 8 Moderate)** to **3 advisories (2 Critical, 0 High, 1 Moderate)** — all confined to dev-only `vitest` / `@vitest/mocker` / `tinypool`.
6. **HSTS header (`public/_headers`):**
   - Added `Strict-Transport-Security: max-age=86400` (conservative initial policy; no `includeSubDomains` or `preload`).
   - Preserved all existing headers and CSP unchanged. Verified `out/_headers` matches after `npm run build`.
7. **Cloudflare Web Analytics:**
   - CSP was **not** weakened. Analytics code and `app/privacy/page.tsx` were **not** modified. Exact manual dashboard steps and verification commands are documented in Section 7 below.

---

## 2. Files Modified / Created

### Modified tracked files (10)
- `tools/json-to-csv/logic.ts`
- `tools/json-to-csv/logic.test.ts`
- `tools/json-diff/logic.ts`
- `tools/json-diff/logic.test.ts`
- `tools/json-to-code/logic.ts`
- `tools/json-to-code/logic.test.ts`
- `content/tool-guides.ts`
- `public/_headers`
- `package.json`
- `package-lock.json`

### Created report files (untracked)
- `docs/security-audit-2026.md` (created in the audit phase, preserved intact)
- `docs/security-remediation-2026.md` (this report)

---

## 3. Vulnerabilities Fixed

| Audit ID | Issue | Fix |
| --- | --- | --- |
| H-01 | `next@15.5.23` & `sharp@0.35.3` upstream advisories | Upgraded to `next@15.5.31`, `eslint-config-next@15.5.31`, `sharp@0.35.6` (`npm audit --omit=dev` → 0) |
| H-02 (partial) | Transitive dev/build advisories (`vite`, `source-map-js`, `js-yaml`, `cross-spawn`, `semver`, `minimatch`, `brace-expansion`, `@typescript-eslint/*`) | Applied non-force `npm audit fix` + `npm update brace-expansion` (full audit 17 → 3) |
| M-01 | Missing `Strict-Transport-Security` header | Added `Strict-Transport-Security: max-age=86400` in `public/_headers` |
| M-02 | `json-to-csv` prototype-property leakage & silent `__proto__` drop | Used `Object.create(null)` in `flatten()` + `Object.hasOwn(row, column)` |
| M-03 | `json-diff` prototype-property confusion via `in` operator | Replaced `in` with `Object.hasOwn()` |
| M-07 | `json-to-csv` leading-whitespace / control-char formula bypass | Updated prefix guard to `/^(?:[\s\u0000-\u001f\u007f]*[=+\-@]|[\t\r])/` |
| L-01 | `json-to-code` Python `replaceAll` `$`-pattern corruption | Used callback replacer `() => JSON.stringify(jsonKey)` |

---

## 4. Regression Tests Added

- **`tools/json-to-csv/logic.test.ts`** (now 7 tests):
  - Formula injection for `=1+1`, `+1+1`, `-1+1`, `@SUM(A1:A2)`.
  - Formula injection preceded by leading space, tab, `\u0000`, `\r`, `\n`, and multiple spaces; tab-prefixed plain text (`\tplain`).
  - Normal text, integers, decimals, and leading-space plain text remain unaltered.
  - Prototype-named keys (`constructor`, `toString`, `valueOf`, `hasOwnProperty`, `__proto__`) preserved with no inherited function leakage, no dropped `__proto__`, and no `Object.prototype` mutation.
- **`tools/json-diff/logic.test.ts`** (now 5 tests):
  - `constructor`, `toString`, and `__proto__` accurately reported as `added`, `removed`, and `changed`.
- **`tools/json-to-code/logic.test.ts`** (now 12 tests):
  - Python JSON keys containing `$&`, `$$`, `$'`, and `` $` `` generate exact `data.get(...)` calls without expansion/corruption.

---

## 5. Dependency Versions Before and After

| Package | Before (`origin/seo-work`) | After (`security-fixes/priority-1`) | Change |
| --- | --- | --- | --- |
| `next` | `15.5.23` | `15.5.31` | Patched backport |
| `eslint-config-next` | `15.5.23` | `15.5.31` | Patched backport |
| `sharp` (override) | `0.35.3` | `0.35.6` | Patched minor/patch |
| `postcss` (override) | `8.5.26` | `8.5.26` | Unchanged |
| `react` / `react-dom` | `19.1.1` | `19.1.1` | Unchanged |
| `typescript` | `5.8.3` | `5.8.3` | Unchanged |
| `eslint` | `9.34.0` | `9.34.0` | Unchanged |
| `vitest` | `3.2.7` | `3.2.7` | Unchanged (major upgrade deferred) |
| `@vitest/mocker` | `3.2.7` | `3.2.7` | Unchanged (bundled with Vitest 3) |
| `tinypool` | `1.1.1` | `1.1.1` | Unchanged (bundled with Vitest 3) |
| `vite` | `7.3.6` | `7.3.8` | Patched |
| `cross-spawn` | `7.0.6` | `7.1.2` | Patched |
| `js-yaml` | `4.3.1` | `4.3.3` | Patched |
| `source-map-js` | `1.2.1` | `1.3.0` | Patched |
| `semver` | `7.8.5` | `7.8.6` (nested `6.3.1` → `6.3.2`) | Patched |
| `minimatch` (eslint-config-next) | `10.2.6` | `11.0.23` | Patched |
| `minimatch` (eslint 9) | `3.1.5` | `3.1.5` | Unchanged |
| `brace-expansion` (5.x) | `5.0.9` | `5.1.6` | Patched |
| `brace-expansion` (1.x) | `1.1.18` | `1.1.22` | Patched via `npm update brace-expansion` |
| `@typescript-eslint/*` | `8.67.0` | `8.77.0` | Patched transitive tree |

Additional transitive lockfile updates (61 total locked package entries updated across platform binaries of `@img/sharp-*`, `@img/sharp-libvips-*`, `@next/env`, `@next/swc-*`, `@next/eslint-plugin-next`, `@typescript-eslint/*`, and `fastq 1.20.1 → 1.20.5`). No unexpected direct dependencies added or removed.

---

## 6. Commands Executed and Actual Results

| Command | Result |
| --- | --- |
| `git fetch origin && git checkout -b security-fixes/priority-1 origin/seo-work` | Passed — branched cleanly from `84788f7` with `docs/security-audit-2026.md` preserved |
| `npm install` | Passed — installed `next@15.5.31`, `eslint-config-next@15.5.31`, `sharp@0.35.6` |
| `npm audit fix` (no `--force`) | Applied 19 package updates (+1 added); full audit dropped 15 → 4 |
| `npm update brace-expansion` | Bumped `brace-expansion` `1.1.18` → `1.1.22`; full audit dropped 4 → 3 |
| `npm audit --omit=dev` | **Passed — `found 0 vulnerabilities`** |
| `npm audit` | 3 remaining dev-only vulnerabilities (`@vitest/mocker`, `tinypool`, `vitest`) |
| `npm run lint` | **Passed** — `eslint .` exited 0 (re-verified after `brace-expansion` update) |
| `npm test` | **Passed** — `17 passed (17)` test files, `71 passed \| 1 skipped (72)` tests (re-verified after `brace-expansion` update; skipped test is optional external Jackson/Lombok jar compilation; standard `javac` POJO & record test passed) |
| `npm run build` | **Passed** — Next.js `15.5.31` compiled cleanly, `30/30` static pages generated and exported to `out/` |
| `npm run check:export` | **Passed** — `PASS: 22 public pages, unique titles/descriptions, one H1, self canonicals, initial HTML guides, structured data, internal links, Google Analytics tag, and no Cloudflare analytics injection.` |
| `cat out/_headers` | Verified `Strict-Transport-Security: max-age=86400` and existing CSP/headers are present |
| Tool registry check (`tools/registry.ts`) | Confirmed all 16 tools remain registered |
| Analytics/exfiltration grep (`app`, `components`, `lib`, `tools`) | Confirmed only `app/layout.tsx` loads `gtag` for page views; zero `fetch`/`XMLHttpRequest`/`sendBeacon`/custom `gtag` calls in any tool |

*Note on `next build` warning:* Next.js printed a pre-existing workspace-root inference warning because there is another `package-lock.json` in the parent directory (`/Users/vishaltripathi/Desktop/ProgLang/Projects/PureDevUtils/package-lock.json`). That parent directory was not modified.

---

## 7. Remaining `npm audit` Advisories & Impact

All 3 remaining advisories are **dev/test-only (`devDependencies`)** and are **never included in `out/` or deployed to Cloudflare Pages**:

| Package | Severity | Advisories | Reachability | Fix Path |
| --- | --- | --- | --- | --- |
| `tinypool@1.1.1` | Critical | `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr` | Dev/CI test runner only | Separate major upgrade: `vitest@5.1.2` |
| `@vitest/mocker@3.2.7` | Moderate | `GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8` | Dev/CI test runner only | Separate major upgrade: `vitest@5.1.2` |
| `vitest@3.2.7` | Critical (via deps) | Pulls `tinypool` + `@vitest/mocker` | Dev/CI test runner only | Separate major upgrade: `vitest@5.1.2` |

`vitest` was intentionally kept on `^3.2.7` per instructions so major-version testing is handled separately.

---

## 8. Issues Not Fixed in Priority 1 (Out of Scope / Deferred)

- **`vitest` major upgrade (`3.2.7` → `5.1.2`):** Deferred to a separate tested PR.
- **Priority 2 & Priority 3 audit items:** Input size/recursion limits on the remaining 14 tools, refactoring `json-formatter`/`json-minifier` to use `lib/browser-files.ts`, tightening `jwt-decoder`, `useEffect` dependency arrays, CSP hardening / `style-src` testing, `COOP`/`CORP`, `Permissions-Policy` cleanup, `safeJsonLd()`, `yamlKey` `y`/`n`, `getSitemapXml()` escaping, and DNS `CAA`/`_dmarc` records were intentionally not started.
- **Subdomain HSTS (`includeSubDomains` / `preload`):** Deliberately omitted until all subdomains are verified HTTPS-only.

---

## 9. Manual Cloudflare Dashboard Actions Required

Because Cloudflare Web Analytics is injected at the hosting layer outside repository code:

1. **Disable automatic Web Analytics injection:**
   - Open the [Cloudflare Dashboard](https://dash.cloudflare.com/) and select your account.
   - Check **both** locations (Cloudflare Pages and Zone settings can each enable it):
     - **Pages path:** *Workers & Pages* → `PureDevUtils` project → *Settings* → *Web Analytics* (or *Metrics* tab → *Web Analytics*) → **Disable** / turn off automatic injection.
     - **Zone path:** Select domain `puredevutils.com` → *Analytics & Logs* → *Web Analytics* → locate `puredevutils.com` → *Manage site* → set **Automatic setup** to **Disable** (or delete the automatic JS snippet configuration if unused).
   - Do **not** broaden `Content-Security-Policy` to allow `static.cloudflareinsights.com`.
2. **Verify removal from live HTML after deployment / toggling off:**
   ```bash
   curl -sS https://puredevutils.com/ | grep -i cloudflareinsights || echo "OK: no Cloudflare beacon injected"
   ```
   Also open `https://puredevutils.com/` in browser DevTools → Console and verify no CSP violation error references `static.cloudflareinsights.com`.
3. **Verify HSTS after deploying this branch (when approved):**
   ```bash
   curl -sI https://puredevutils.com/ | grep -i strict-transport-security
   ```
   Expected: `strict-transport-security: max-age=86400`.
   Check Cloudflare *SSL/TLS* → *Edge Certificates* → *HTTP Strict Transport Security (HSTS)* to make sure no conflicting HSTS rule overrides or duplicates the `_headers` value.
4. **Confirm Cloudflare Pages production branch** remains pinned to `seo-work` and no preview/staging settings expose sensitive values.
