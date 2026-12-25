# PureDevUtils — Comprehensive Website Security Audit (2026)

**Audit date:** December 25, 2026  
**Target website:** https://puredevutils.com  
**Repository:** https://github.com/VishalTripathi1/PureDevUtils  
**Production branch audited:** `origin/seo-work` (commit `84788f7`, read-only snapshot extracted to scratch without switching branches)  
**Local checkout note:** The local workspace working tree is on `master`, which is 61 files behind `origin/seo-work` (missing `lib/browser-files.ts`, `tools/json-to-java/logic.ts`, `components/url-converter.tsx`, tutorials, CI workflow, and updated converter/header hardening). All findings below reflect the production branch `origin/seo-work` unless explicitly noted.  
**Framework & hosting:** Next.js `15.5.23`, React `19.1.1`, TypeScript `5.8.3`, static export (`output: "export"`) on Cloudflare Pages.  
**Audit phase:** Audit only. No existing source files, configs, lockfiles, git branches, or deployments were modified.

---

## 1. Executive Summary

PureDevUtils has a **strong baseline security posture** appropriate for a privacy-first, static developer-tools website. There is no application backend, no database, no authentication, no user-controlled HTML injection sinks (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`), and no transmission of tool inputs or outputs to external services.

**No Critical or High runtime vulnerabilities were confirmed on the deployed static application.** However, the audit identified:

- **17 `npm audit` dependency advisories** (5 Critical, 4 High, 8 Moderate), including `next@15.5.23` (`15.5.31` patch available), `sharp@0.35.3`, and dev-only `vitest@3.2.7` / `tinypool` / `vite`. Crucially, Next.js server-side CVEs (Image Optimization RCE, Server Actions DoS, Edge cookie leak, SSG/ISR cache poisoning) are **not exploitable in production** because the site runs as a pure static export on Cloudflare Pages — though build/dev environments remain affected until patched.
- **Confirmed Medium/Low source-level correctness and security-hardening bugs** in JSON transformation logic (`json-to-csv` prototype-property leakage and silent `__proto__` dropping, `json-diff` prototype lookup via `in`, and `json-to-code` Python `$&` replacement-pattern corruption).
- **Missing `Strict-Transport-Security` (HSTS)** header on live HTTPS responses and in `public/_headers`.
- **Cloudflare Web Analytics beacon injection conflict:** the live HTML still injects `https://static.cloudflareinsights.com/beacon.min.js`, which is absent from the repository and blocked by the live CSP.
- **Missing input size and recursion depth caps** on 14 of 16 tools (only `json-to-java` and `uuid-generator` enforce hard bounds), allowing large or deeply nested pastes to freeze the browser tab.
- **Inline script CSP limitation:** `script-src` relies on `'unsafe-inline'` due to Next.js App Router RSC hydration scripts (`self.__next_f.push(...)`) and the inline Google Analytics bootstrap `<Script>`.

### Findings Summary

| Severity | Confirmed Vulnerability | Potential Vulnerability | Config Not Verified | Best-Practice / Hardening | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Critical** | 0 | 0 | 0 | 0 | **0** |
| **High** | 0 (build/dev deps only*) | 2 (dep advisories in build/dev) | 0 | 0 | **2** |
| **Medium** | 2 | 4 | 1 | 0 | **7** |
| **Low** | 4 | 2 | 1 | 2 | **9** |
| **Informational** | 0 | 0 | 4 | 5 | **9** |

\* `next@15.5.23` and `vitest@3.2.7` carry Critical-rated upstream advisories in `npm audit`, but **neither is runtime-exploitable on the static Cloudflare Pages deployment**; see Findings H-01 and H-02 for exact reachability analysis.

---

## 2. Overall Security Assessment

| Domain | Rating | Assessment |
| --- | --- | --- |
| **XSS & HTML Injection** | Strong | All tool inputs/outputs render through React text nodes or `<textarea value={...} readOnly />`. No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` in app code. |
| **Client-Side Privacy & Data Flow** | Strong | Zero `fetch`, `XMLHttpRequest`, `sendBeacon`, or custom `gtag` calls in any tool. Tool data stays in memory and never touches URLs, `localStorage`, or cookies. |
| **Secrets & Git History** | Strong | No API keys, tokens, private keys, or `.env` files found in source or git history. Only public GA4 ID `G-NJGDM6G49C` is present. |
| **Cryptography & Randomness** | Strong | `uuid-generator` uses `crypto.randomUUID()` exclusively with no `Math.random` fallback. |
| **Input Validation & DoS Resilience** | Needs Work | `json-to-java` and `uuid-generator` enforce strong limits, but most other converters lack input size and recursion depth limits. |
| **Dependencies & Supply Chain** | Needs Work | `next@15.5.23`, `sharp@0.35.3`, and dev tooling (`vitest`, `vite`, `tinypool`, `cross-spawn`, etc.) have active CVEs. Patch `next` and `sharp` promptly. |
| **HTTP Security Headers & CSP** | Good (gaps) | Solid CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. Missing HSTS, COOP/CORP, and still contains `'unsafe-inline'`. |
| **Cloudflare Deployment** | Partially Verified | HTTPS + HTTP→HTTPS 301 + `www`→apex 301 + TLS cert verified. WAF, preview access controls, rate limiting, and Web Analytics toggle require dashboard verification. |

---

## 3. Findings Grouped by Severity

Each finding explicitly carries one classification:
- **Confirmed vulnerability** — reproduced or directly proven in code/headers.
- **Potential vulnerability** — realistic risk depending on runtime environment, user-supplied data, or build/dev usage.
- **Configuration not verified** — cannot be confirmed from repository source or passive external inspection.
- **Best-practice recommendation** — defense-in-depth improvement without a currently exploitable flaw.

---

### High Severity (Build-Time / Dev-Environment Dependencies — Not Exploitable in Static Production)

#### H-01 — Outdated `next@15.5.23` and `sharp@0.35.3` with Critical/High upstream advisories
- **Classification:** Potential vulnerability (build/dev environment only; **not exploitable** on static Cloudflare Pages production)
- **Affected files:**
  - `package.json` (`next: "15.5.23"`, `eslint-config-next: "15.5.23"`, `overrides.sharp: "^0.35.3"`)
  - `package-lock.json` (`next@15.5.23`, `sharp@0.35.3`)
- **Evidence (`npm audit --omit=dev` against `origin/seo-work` lockfile):**
  - `next` (`<=15.5.28`, fix: `15.5.31`, non-breaking patch):
    - `GHSA-p293-qw3h-jr36` (Critical): Unauthenticated RCE on Windows-hosted servers
    - `GHSA-2xp9-vwfh-vxw4` (Critical): Unauthenticated RCE in Image Optimization API (AVIF)
    - `GHSA-2464-fhr4-w9xw` (Critical): Unauthenticated RCE in Image Optimization API (SVG)
    - `GHSA-p3m5-59mp-jv5r` (High): DoS in App Router using Server Actions
    - `GHSA-4jqv-mc3x-m676`, `GHSA-mcj8-r9mp-w47p` (Moderate): SSG/ISR cache poisoning (self-hosted)
    - `GHSA-7qx7-33qx-rqx2` (Moderate): SVG rejection bypass in image optimization
    - `GHSA-f3mh-rxg3-f5g2` (Moderate): HttpOnly cookie exposure on Edge runtime routes
    - `GHSA-pc58-hwjq-p385` (Moderate): Cross-client response injection/disclosure in self-hosted forwarding
  - `sharp` (`<=0.35.5-rc.1`, fixed via `next@15.5.31` / override bump):
    - `GHSA-rgj7-g3m4-5g8c` (High): `libheif` vulnerabilities
    - `GHSA-wq5f-xc86-pv6w` (High): `librsvg` vulnerability (`CVE-2026-96889`)
- **Attack scenario & impact:** On the live Cloudflare Pages site, `output: "export"` produces static HTML/JS/CSS with no Next.js runtime, no Image Optimization endpoint, no Server Actions, and no Edge runtime — so external attackers cannot trigger these advisories against production. Risk is limited to local development (`next dev`), CI builds, or future migration away from static export. `sharp` runs only during build-time image generation (`app/opengraph-image.tsx`).
- **Recommended remediation:** Upgrade `next` and `eslint-config-next` to `15.5.31` (same minor line, non-breaking) and update `overrides.sharp` to `>=0.35.6` (or remove the override if `next@15.5.31` resolves a patched version). Re-run `npm run lint`, `npm test`, `npm run build`, and `npm run check:export`.

#### H-02 — Outdated dev/test dependency tree (`vitest@3.2.7`, `vite@7.3.6`, `tinypool@1.1.1`, `cross-spawn@7.0.6`, `js-yaml@4.3.1`, `brace-expansion@1.1.18`, `source-map-js@1.2.1`)
- **Classification:** Potential vulnerability (dev/CI/local only; **never bundled into `out/`**)
- **Affected files:** `package.json`, `package-lock.json`
- **Evidence (`npm audit` full report: 5 Critical, 4 High, 8 Moderate = 17 total):**
  - `tinypool@1.1.1` (Critical): `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr` (prototype pollution gadget to RCE)
  - `vite@7.3.6` (Critical): `GHSA-p4f5-76q4-ffq7` (network-exposed dev server RCE), `GHSA-587h-7wmj-h5pm` (High, Windows), `GHSA-rq7h-c2jc-7f22`, `GHSA-698v-4r3x-3vcv`, `GHSA-r825-w8mm-5pxw`, `GHSA-9jrq-w75r-8gcw`
  - `vitest@3.2.7` (Critical via `tinypool`/`@vitest/mocker`): `GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8` (Moderate) — `fixAvailable` requires major version `vitest@5.1.2`
  - `cross-spawn@7.0.6` (Critical, Windows-only): `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`
  - `js-yaml@4.3.1` (High): `GHSA-2883-xcg3-v3hh`
  - `brace-expansion@1.1.18` (High): `GHSA-qhr7-859c-m2p7`, `GHSA-6j4f-fj2g-mc7p`, `GHSA-q2hr-2g5m-vwhr`
  - `source-map-js@1.2.1` (High): `GHSA-68fv-2mgg-jv7q` (note: flagged under `--omit=dev` as a transitive dependency of `next`/PostCSS build tooling, not executed in the browser)
  - `minimatch@3.1.5` (Moderate), `semver@7.8.5` (Moderate), `@typescript-eslint/*` (Moderate via `minimatch`)
- **Attack scenario & impact:** None of these packages run on end-user browsers or Cloudflare Pages edge. Exposure is limited to developer machines and CI runners (especially Windows hosts or if a Vite/Vitest dev server is bound to `0.0.0.0`).
- **Recommended remediation:**
  - Run `npm audit fix` (without `--force`) on a dedicated branch to patch compatible ranges (`cross-spawn`, `js-yaml`, `brace-expansion`, `minimatch`, `semver`, `source-map-js`, `vite`).
  - Plan a separate, tested upgrade for `vitest` (`^3.2.7` → `^5.1.2`, major version) instead of blindly forcing it.

---

### Medium Severity

#### M-01 — Missing `Strict-Transport-Security` (HSTS) header
- **Classification:** Confirmed vulnerability (missing transport hardening header)
- **Affected files:** `public/_headers` (lines 1–6), live responses on `https://puredevutils.com`
- **Evidence:** Passive HTTPS inspection on December 25, 2026 confirmed `strict-transport-security` is absent on `/`, `/tools/jwt-decoder`, `/nonexistent-audit-check`, and `/_next/static/...`. Both `http://puredevutils.com/` and `https://www.puredevutils.com/` already return `301` redirects to `https://puredevutils.com/`.
- **Attack scenario & impact:** Without HSTS, a first-time or returning user connecting over plain HTTP on an untrusted network could be targeted by SSL-stripping / downgrade interception before the HTTP→HTTPS 301 redirect occurs.
- **Recommended remediation:** Add HSTS to `public/_headers` (or enable via Cloudflare Dashboard → SSL/TLS → Edge Certificates → HSTS). Start conservatively and ramp up:
  ```text
  Strict-Transport-Security: max-age=86400; includeSubDomains
  ```
  After confirming all subdomains serve valid HTTPS, increase to `max-age=31536000; includeSubDomains` (only add `; preload` once you are permanently committed to HTTPS on every subdomain).

#### M-02 — Prototype-property lookup bug and silent `__proto__` drop in `json-to-csv`
- **Classification:** Confirmed vulnerability (data-integrity / prototype-property confusion bug; not prototype pollution)
- **Affected files:** `tools/json-to-csv/logic.ts` (lines 3–8, line 29)
- **Code location:**
  ```ts
  function flatten(value: unknown, path = "", result: Record<string, string> = {}) {
    if (value === null || typeof value !== "object") { result[path] = value === null ? "" : String(value); return result; }
    if (Array.isArray(value)) { result[path] = JSON.stringify(value); return result; }
    for (const [key, item] of Object.entries(value)) flatten(item, path ? `${path}.${key}` : key, result);
    return result;
  }
  // line 29:
  columns.map((column) => escapeCsv(row[column] ?? ""))
  ```
- **Reproducible evidence (verified with Node `v22.23.5` on `origin/seo-work`):**
  - Input: `[{"constructor":"abc"},{"name":"Ada"}]`
  - Output:
    ```csv
    constructor,name
    abc,
    function Object() { [native code] },Ada
    ```
  - Input: `[{"__proto__":"x","name":"Ada"}]`
  - Output:
    ```csv
    name
    Ada
    ```
    (`__proto__` is silently dropped because `result["__proto__"] = "x"` invokes the `Object.prototype.__proto__` setter on a plain `{}`.)
- **Attack scenario & impact:** Untrusted or arbitrary JSON containing keys like `constructor`, `toString`, `valueOf`, `hasOwnProperty`, or `__proto__` leaks native `Object.prototype` function strings into exported CSV rows where those columns are missing, and silently discards `__proto__` data. Does **not** mutate `Object.prototype` globally.
- **Recommended remediation:** Create `result` with `Object.create(null)` in `flatten()` (or use a `Map<string, string>`) and check `Object.hasOwn(row, column)` when building CSV cells (`Object.hasOwn(row, column) ? row[column] : ""`). Add unit tests for `constructor`, `toString`, and `__proto__` keys.

#### M-03 — Prototype-property lookup bug in `json-diff` (`in` operator)
- **Classification:** Confirmed vulnerability (data-integrity / prototype-property confusion bug; not prototype pollution)
- **Affected files:** `tools/json-diff/logic.ts` (lines 20–21)
- **Code location:**
  ```ts
  if (!(key in left)) entries.push({ path: nextPath, kind: "added", right: right[key] });
  else if (!(key in right)) entries.push({ path: nextPath, kind: "removed", left: left[key] });
  else walk(left[key], right[key], nextPath, entries);
  ```
- **Reproducible evidence (verified with Node `v22.23.5` on `origin/seo-work`):**
  - `diffJson('{"a":1}', '{"constructor":"x"}')` returns:
    `{"ok":true,"entries":[{"path":"root.a","kind":"removed","left":1},{"path":"root.constructor","kind":"changed","right":"x"}]}`
    (Should be `kind: "added"`; `left` was `Object.prototype.constructor` — a function omitted by `JSON.stringify`!)
  - `diffJson('{}', '{"toString":"custom"}')` returns `kind: "changed"` instead of `kind: "added"`.
- **Attack scenario & impact:** Security reviewers or developers diffing JSON configs/policies containing prototype-named keys get misleading `changed` entries instead of `added`/`removed`, hiding unexpected key additions. Does not mutate `Object.prototype`.
- **Recommended remediation:** Replace `key in left` / `key in right` with `Object.hasOwn(left, key)` / `Object.hasOwn(right, key)` and add regression tests for `constructor`, `toString`, and `__proto__`.

#### M-04 — Unbounded input size and recursion depth across 14 of 16 tools (Client-Side DoS / Tab Freeze)
- **Classification:** Potential vulnerability (browser denial of service / UI freeze)
- **Affected files:**
  - `tools/json-formatter/logic.ts`
  - `tools/json-validator/logic.ts`
  - `tools/json-minifier/logic.ts`
  - `tools/json-diff/logic.ts` (unbounded recursion in `walk`)
  - `tools/json-to-csv/logic.ts` (unbounded recursion in `flatten`)
  - `tools/csv-to-json/logic.ts`
  - `tools/json-to-yaml/logic.ts` (unbounded recursion in `toYaml`)
  - `tools/json-to-code/logic.ts` (TypeScript & Python: unbounded recursion in `typeScriptType` / `pythonType`, no size cap)
  - `tools/base64-encoder/logic.ts` (string concatenation loop `binary += String.fromCharCode(byte)` — poor scaling on multi-MB inputs)
  - `tools/base64-decoder/logic.ts`
  - `tools/jwt-decoder/logic.ts`
  - `tools/url-encoder/logic.ts`
  - `tools/url-decoder/logic.ts`
  - *(Note: `tools/json-to-java/logic.ts` already enforces 1,000,000 chars, depth 40, and 200 types; `tools/uuid-generator/logic.ts` already caps quantity at 1,000.)*
- **Attack scenario & impact:** Pasting a very large payload (tens of MB) or deeply nested JSON freezes the browser tab synchronously on the main thread or triggers `RangeError: Maximum call stack size exceeded` (caught by `try/catch` in JSON tools, surfacing raw V8 error text).
- **Recommended remediation:** Add consistent input length limits (e.g., 1–5 MB depending on tool, matching `json-to-java`'s clear error message pattern) and recursion depth limits (e.g., 40–100 levels) for `diffJson`, `jsonToCsv`, `jsonToYaml`, and `jsonToCode`. For `base64-encoder`, chunk `String.fromCharCode(...chunk)` or use a chunked array join instead of single-byte `+=`. Optionally show a warning above a soft threshold (e.g., 500 KB).

#### M-05 — CSP `script-src` includes `'unsafe-inline'` (Static Export Constraint)
- **Classification:** Potential vulnerability (reduced defense-in-depth against XSS)
- **Affected files:** `public/_headers` (line 6), `app/layout.tsx` (lines 48–55)
- **Current live CSP:**
  ```text
  default-src 'self';
  script-src 'self' 'unsafe-inline' https://www.googletagmanager.com;
  connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com;
  img-src 'self' data: https://www.google-analytics.com;
  style-src 'self' 'unsafe-inline';
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none'
  ```
- **Why `'unsafe-inline'` is currently required (verified on live HTML):**
  - Live `https://puredevutils.com/` contains **25 inline `<script>` tags** emitted by Next.js App Router for React Server Component hydration (`self.__next_f.push(...)`), which change per route and per build.
  - `app/layout.tsx` lines 48–55 add an inline Google Analytics bootstrap `<Script id="google-analytics">`.
  - Because `next.config.ts` uses `output: "export"`, there is no runtime server to inject per-request CSP nonces. **Removing `'unsafe-inline'` from `script-src` without hashes or a Worker/Pages Function will break Next.js hydration and GA.**
- **Attack scenario & impact:** PureDevUtils has no confirmed XSS sink today, so `'unsafe-inline'` is not currently exploitable. However, if an XSS bug were introduced later (or via a compromised dependency), `script-src 'unsafe-inline'` would not block injected inline script execution.
- **Recommended remediation (compatible options, ordered by effort):**
  1. *Low effort:* Move the GA bootstrap snippet from inline `<Script>` in `app/layout.tsx` to a static file `public/ga-init.js` loaded with `src="/ga-init.js"`. (Reduces custom inline code, though Next.js RSC scripts still need hashes or `'unsafe-inline'`.)
  2. *Medium effort (strongest static fix):* Add a post-build script that computes `sha256-...` hashes for every non-`ld+json` inline `<script>` in each exported HTML file in `out/` and emits per-route `Content-Security-Policy` headers in `out/_headers` (watch Cloudflare Pages `_headers` rule/line limits — 100 rules max, 2,000 chars per line!).
  3. *Higher effort:* Add a Cloudflare Pages Function / middleware (`_middleware.ts`) to inject per-request nonces using `HTMLRewriter` — note this introduces runtime compute on Cloudflare Pages.
  4. *For `style-src`:* Live homepage inspection found **0 `<style>` tags and 0 `style=` attributes** in initial HTML. Test all 22 routes and client interactions (including GA and theme toggle) in a local browser before testing whether `style-src 'self'` works without `'unsafe-inline'`.

#### M-06 — Cloudflare Web Analytics beacon injected on live HTML conflicts with CSP
- **Classification:** Configuration not verified (host-level Cloudflare setting; confirmed present on live HTML)
- **Affected files:** Not in repository; injected by Cloudflare proxy/Pages onto live `https://puredevutils.com/`
- **Evidence (verified December 25, 2026):**
  - Live HTML contains `<script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "ea617204f7a34773829eef9d461fc4be"}'>`.
  - Live CSP `script-src` does not permit `static.cloudflareinsights.com` (and `connect-src` does not permit `cloudflareinsights.com`), causing browser console CSP violation errors on every page load.
  - Note: `app/privacy/page.tsx` already accurately documents this conflict, and `scripts/check-export.py` asserts `cloudflareinsights.com` is not in the exported HTML.
- **Attack scenario & impact:** Unexpected third-party script injection at the hosting layer contradicts the minimal third-party script policy and causes CSP violations. If you do not intend to run Cloudflare Web Analytics alongside Google Analytics, leaving automatic injection enabled introduces unnecessary surface area.
- **Recommended remediation:** In Cloudflare Dashboard → **Web Analytics** (or Pages project → **Metrics** / **Web Analytics**), **disable automatic script injection**. Do **not** broaden CSP to silence the console error unless you intentionally decide to enable Cloudflare Web Analytics and update the privacy policy accordingly.

#### M-07 — Missing spreadsheet formula-injection guard for leading whitespace in `json-to-csv`
- **Classification:** Potential vulnerability (CSV formula-injection edge case)
- **Affected files:** `tools/json-to-csv/logic.ts` (line 16)
- **Code location:**
  ```ts
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  ```
- **Reproducible evidence (verified with Node `v22.23.5`):**
  - `jsonToCsv('[{"cell":"=1+1"}]')` → `cell\n'=1+1` (properly escaped).
  - `jsonToCsv('[{"cell":" =1+1"}]')` → `cell\n =1+1` (**not** escaped because of the leading space).
- **Attack scenario & impact:** Some spreadsheet importers/versions trim leading spaces or control characters before evaluating formula prefixes (`=`, `+`, `-`, `@`). If a user converts untrusted JSON and opens the downloaded `.csv` in Excel/LibreOffice/Sheets, a leading-whitespace formula payload could bypass the prefix guard. (Note: the tool's own `uuid-generator` CSV output contains only header `uuid` and RFC 4122 UUIDs, so it is unaffected.)
- **Recommended remediation:** Check leading whitespace before the formula prefix — e.g., `/^\s*[=+\-@\t\r]/` (or `/^[\s\u0000-\u001f]*[=+\-@]/`) — and document the behavior in `content/tool-guides.ts` (note: this also prefixes negative numbers or spaced strings starting with `-`/`+`, which is already documented for `^-` today).

---

### Low Severity

#### L-01 — Python codegen `replaceAll("KEY", ...)` interprets `$`-replacement patterns in JSON keys
- **Classification:** Confirmed vulnerability (code-generation integrity bug)
- **Affected files:** `tools/json-to-code/logic.ts` (line 108)
- **Code location:**
  ```ts
  deserialize: field.deserialize.replaceAll("KEY", JSON.stringify(jsonKey)),
  ```
- **Reproducible evidence (verified in Node `v22.23.5`):**
  - `"data.get(KEY)".replaceAll("KEY", JSON.stringify("a$&b"))` evaluates to `data.get("aKEYb")` instead of `data.get("a$&b")`.
  - Similarly, `$$`, `` $` ``, and `$'` in a JSON key are interpreted by JS `String.prototype.replaceAll` when the replacement is a string rather than a callback function.
- **Attack scenario & impact:** JSON keys containing `$&`, `$$`, `` $` ``, or `$'` silently generate wrong `data.get(...)` lookups in Python codegen output.
- **Recommended remediation:** Pass a replacer function:
  ```ts
  deserialize: field.deserialize.replaceAll("KEY", () => JSON.stringify(jsonKey)),
  ```
  Add a unit test with key `"a$&b"`.

#### L-02 — `json-formatter` and `json-minifier` bypass `lib/browser-files.ts`
- **Classification:** Confirmed vulnerability (unhandled promise rejection & unreliable blob cleanup)
- **Affected files:**
  - `tools/json-formatter/interface.tsx` (lines 21–31)
  - `tools/json-minifier/interface.tsx` (lines 14–15)
- **Evidence:** Both call `await navigator.clipboard.writeText(output)` without `try/catch` (unhandled promise rejection when clipboard permissions are denied or unavailable) and call `URL.revokeObjectURL(url)` synchronously immediately after `link.click()` (without appending to the DOM or delaying revocation, which can cancel downloads in some browsers).
- **Recommended remediation:** Reuse `copyText` and `downloadText` from `lib/browser-files.ts` (already used by `TextConverter` and `UuidGeneratorInterface`), with error display.

#### L-03 — `jwt-decoder` lacks inline "signature NOT verified" warning and accepts non-Base64URL input
- **Classification:** Confirmed vulnerability (weak input validation & security UX gap)
- **Affected files:** `tools/jwt-decoder/logic.ts` (lines 3–15), `tools/jwt-decoder/interface.tsx` (lines 14–19)
- **Evidence:**
  - `decodeSegment` replaces `-`/`_` with `+`/`/` but does not reject raw `+`, `/`, or `=` characters in input, nor verify that parsed header/payload are JSON objects (it accepts strings, numbers, arrays, or `null`).
  - The workbench renders `Header` and `Payload` without an inline warning banner directly adjacent to the decoded output stating that signatures, `exp`, `iss`, and `aud` are **not** verified (that warning currently appears lower on the page in `longDescription` and FAQ).
- **Attack scenario & impact:** Users pasting a forged or malformed JWT may visually inspect it as valid/decoded without seeing the verification caveat directly alongside the claims.
- **Recommended remediation:** Validate segments against `/^[A-Za-z0-9_-]+$/`, ensure decoded JSON header/payload are plain objects, and add a concise inline notice above/below the decoded panels: *"Decoded only — signature and claims are not verified."* (Positive note: omitting Copy/Download buttons on JWT Decoder avoids accidental persistence of sensitive tokens.)

#### L-04 — Missing `useEffect` dependency arrays cause `keydown` listener churn on every render
- **Classification:** Confirmed vulnerability (minor performance / event-listener hygiene defect)
- **Affected files:**
  - `components/text-converter.tsx` (line 30)
  - `tools/json-formatter/interface.tsx` (line 32–35)
  - `tools/json-minifier/interface.tsx` (line 16)
  - `tools/json-diff/interface.tsx` (line 15)
  - `tools/json-validator/interface.tsx` (line 16–19)
  - `tools/jwt-decoder/interface.tsx` (line 13)
- **Evidence:** Each registers `window.addEventListener("keydown", ...)` inside `useEffect(() => { ... })` with **no dependency array**, so the listener is torn down and re-attached on every keystroke/state change.
- **Recommended remediation:** Use a ref for the latest handler (or `useCallback` + proper dependency array) so the listener attaches once per mount.

#### L-05 — Raw `JSON.stringify` output embedded in `<script type="application/ld+json">`
- **Classification:** Best-practice recommendation (not exploitable today)
- **Affected files:** `app/page.tsx` (lines 35–36), `app/tools/[slug]/page.tsx` (lines 50–57)
- **Evidence:** `<script type="application/ld+json">{JSON.stringify(...)}</script>` uses build-time static data from `lib/seo.ts`, `config/site.ts`, and `tools/*/index.ts`. No user input reaches JSON-LD. However, `JSON.stringify` does not escape `<` (e.g., `</script>`).
- **Recommended remediation:** Create a small helper `safeJsonLd(data)` that does `JSON.stringify(data).replaceAll("<", "\\u003c")` to protect against future accidental breakage/injection if external strings are ever added.

#### L-06 — `json-to-yaml` misses YAML 1.1 single-letter boolean keys (`y`, `n`)
- **Classification:** Potential vulnerability (subtle data-integrity / config-parsing edge case)
- **Affected files:** `tools/json-to-yaml/logic.ts` (line 24)
- **Evidence:** `const reserved = /^(?:null|true|false|yes|no|on|off|~)$/i.test(key);` omits `y` and `n` (which YAML 1.1 parsers interpret as booleans `true`/`false`). Values are always double-quoted via `JSON.stringify`, so scalar values are safe.
- **Recommended remediation:** Extend regex to `/^(?:null|true|false|yes|no|y|n|on|off|~)$/i` and add a test case.

#### L-07 — `lib/seo.ts` `getSitemapXml()` interpolates URLs without XML escaping
- **Classification:** Best-practice recommendation (unused by Next.js build; safe with current static URLs)
- **Affected files:** `lib/seo.ts` (lines 18–24)
- **Evidence:** `entries = urls.map((url) => \`  <url><loc>${url}</loc></url>\`)`. Next.js uses `app/sitemap.ts` (which handles XML escaping natively), so `getSitemapXml()` is only used in unit tests unless called elsewhere. If `NEXT_PUBLIC_SITE_URL` ever contained XML metacharacters, `getSitemapXml()` would emit malformed XML.
- **Recommended remediation:** XML-escape `<`, `>`, `&`, `"`, `'` in `getSitemapXml()`, or remove it if unused outside tests.

#### L-08 — Missing `CAA` and `_dmarc` DNS records
- **Classification:** Configuration not verified / Best-practice recommendation
- **Affected files:** DNS zone for `puredevutils.com` (outside repository)
- **Evidence (verified via `dig` on December 25, 2026):**
  - `A`: `172.67.195.248`, `104.21.21.17` (Cloudflare proxy)
  - `AAAA`: `2606:4700:3033::ac43:c3f8`, `2606:4700:3033::6815:1511`
  - `TXT`: `"v=spf1 include:_spf.mx.cloudflare.net ~all"` and Google Search Console verification token
  - `CAA`: **none returned**
  - `_dmarc.puredevutils.com TXT`: **none returned**
- **Impact:** Without CAA, any public CA could theoretically be asked to issue a cert for the domain (note: Cloudflare manages certs via Google Trust Services / Let's Encrypt, so configure CAA carefully to include all CAs Cloudflare uses). Without DMARC, SPF softfail (`~all`) lacks reporting/enforcement against email spoofing.
- **Recommended remediation:** Add a `_dmarc` TXT record (start with `v=DMARC1; p=none; rua=mailto:...` if you receive mail) or `v=DMARC1; p=reject;` if you do not send email from the domain, and optionally configure CAA records matching Cloudflare's Universal SSL CAs (`pki.goog`, `letsencrypt.org`, `digicert.com`, `ssl.com`).

#### L-09 — `access-control-allow-origin: *` returned on HTML and 404 responses
- **Classification:** Best-practice recommendation (Cloudflare Pages default)
- **Affected files:** Live response headers on `https://puredevutils.com` (not set in `public/_headers`)
- **Evidence:** Live responses for `/`, `/tools/jwt-decoder`, `/nonexistent-audit-check`, and `/_next/static/...` include `access-control-allow-origin: *`.
- **Impact:** Minimal on a public, unauthenticated static website with no cookies/session state or private data. However, if any authenticated feature or private endpoint is ever added, wildcard CORS would be unsafe.
- **Recommended remediation:** Accept for static assets or explicitly restrict/remove on HTML routes via Cloudflare Transform Rules / `_headers` if desired. Keep noted in architecture reviews if APIs are added later.

---

### Informational

#### I-01 — Missing `Cross-Origin-Opener-Policy` and `Cross-Origin-Resource-Policy` headers
- **Classification:** Best-practice recommendation
- **Details:** Neither `COOP`, `CORP`, nor `COEP` is set in `public/_headers`. Adding `Cross-Origin-Opener-Policy: same-origin` (or `same-origin-allow-popups`) and `Cross-Origin-Resource-Policy: same-origin` provides extra browser process-isolation hardening. Avoid blindly enabling `Cross-Origin-Embedder-Policy: require-corp` because third-party Google Analytics (`googletagmanager.com` / `google-analytics.com`) resources may not send `CORP: cross-origin`.

#### I-02 — `Permissions-Policy` includes deprecated `interest-cohort=()` and omits other unused APIs
- **Classification:** Best-practice recommendation
- **Affected files:** `public/_headers` (line 5)
- **Details:** Current value is `camera=(), microphone=(), geolocation=(), interest-cohort=()`. `interest-cohort` (FLoC) is deprecated in Chromium. Consider keeping `camera=(), microphone=(), geolocation=()` and optionally adding `payment=(), usb=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=()`.

#### I-03 — Google Analytics privacy / consent-banner review
- **Classification:** Best-practice recommendation (compliance/privacy, not a technical vulnerability)
- **Affected files:** `app/layout.tsx` (lines 44–55), `app/privacy/page.tsx`
- **Details:**
  - `G-NJGDM6G49C` is a public GA4 Measurement ID (not a secret).
  - No tool calls `gtag(...)`, and no tool writes user inputs/outputs into the URL (`page_location`) or referrer. Thus tool contents are never transmitted to GA4.
  - Because GA4 sets cookies (`_ga`, `_ga_*`) on page load without a consent banner, review whether your target audience triggers GDPR/ePrivacy/UK PECR requirements (or consider Google Consent Mode v2 / cookieless analytics).

#### I-04 — Local git workspace branch drift (`master` vs `origin/seo-work`)
- **Classification:** Best-practice recommendation (operational hygiene)
- **Details:** The local checkout is on `master`, while production is `origin/seo-work` (`84788f7`). Older code on `master` lacks security fixes already present on `seo-work` (e.g., `json-to-java` limits & escaping, `lib/browser-files.ts`, `csv-to-json` strict parser, `uuid-generator` secure-only crypto). Keep branches aligned to avoid accidentally deploying or auditing stale code.

#### I-05 — `config/site.ts` reads `NEXT_PUBLIC_SITE_URL` without scheme validation
- **Classification:** Best-practice recommendation
- **Affected files:** `config/site.ts` (line 5)
- **Details:** `url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://puredevutils.com"` is controlled at build time only. Validate that it starts with `https://` in production builds to prevent misconfigured canonical/sitemap URLs.

#### I-06 — `json-to-java` & `json-to-code` generated output disclaimer
- **Classification:** Best-practice recommendation
- **Details:** PureDevUtils' code generators produce source code that developers copy into their own projects. `json-to-java/logic.ts` already does an excellent job (octal escaping of `\` and control chars to block Java Unicode pre-lexing escape injection, identifier/package validation, 1M char / 40 depth / 200 type limits). Continue clearly warning users to review generated code before using it in production (already noted on `app/privacy/page.tsx` and tool guides).

#### I-07 — Verified Cloudflare TLS & edge caching details
- **Classification:** Configuration verified (passive)
- **Details:**
  - TLS certificate: `CN = puredevutils.com`, issued by Google Trust Services (`WE1`), valid `Dec 12 2026` – `Feb 10 2027` (auto-renewed Cloudflare edge certificate).
  - HTTP/2 and HTTP/3 (`alt-svc: h3=":443"; ma=86400`) enabled.
  - `GET /_headers` → `404` (correctly stripped by Cloudflare Pages, not publicly downloadable).
  - `GET /__preview-probe.js` → `404` (correctly excluded from `out/`).
  - HTML responses use `cache-control: public, max-age=0, must-revalidate` (`cf-cache-status: DYNAMIC`); 404 uses `cache-control: no-store`; `/_next/static/*` chunks use `cache-control: public, max-age=14400, must-revalidate` (could safely be extended to `immutable` long-term cache because Next.js hashes chunk filenames).
  - `sitemap.xml` lists exactly 22 URLs, all under `https://puredevutils.com`.

#### I-08 — Live production security headers vs `origin/seo-work`
- **Classification:** Configuration verified (note on deployment state)
- **Details:** Unlike the historical note in `docs/implementation-review.md` (November 9, 2026), live `https://puredevutils.com/` on December 25, 2026 **does** include `googletagmanager.com/gtag/js?id=G-NJGDM6G49C` and the updated CSP matching `origin/seo-work:public/_headers`.

#### I-09 — `scripts/preview.mjs` local-only preview server
- **Classification:** Best-practice recommendation
- **Details:** `scripts/preview.mjs` binds safely to `127.0.0.1:3000`, validates path traversal (`target !== root && !target.startsWith(root + sep)`), and is not deployed. Minor: `decodeURIComponent` handles malformed `%` via `try/catch` returning 400.

---

## 4. Affected Files and Exact Code Locations (Quick Index)

| Finding | File | Lines |
| --- | --- | --- |
| H-01 | `package.json`, `package-lock.json` | `dependencies.next`, `overrides.sharp` |
| H-02 | `package.json`, `package-lock.json` | `devDependencies.vitest`, transitive tree |
| M-01 | `public/_headers` | Lines 1–6 (missing HSTS) |
| M-02 | `tools/json-to-csv/logic.ts` | Lines 3–8, 29 |
| M-03 | `tools/json-diff/logic.ts` | Lines 20–21 |
| M-04 | Multiple `tools/*/logic.ts` (14 tools) | Missing input/depth bounds |
| M-05 | `public/_headers`, `app/layout.tsx` | `_headers:6`, `layout.tsx:48–55` |
| M-06 | Cloudflare Dashboard (live HTML) | `static.cloudflareinsights.com/beacon.min.js` |
| M-07 | `tools/json-to-csv/logic.ts` | Line 16 |
| L-01 | `tools/json-to-code/logic.ts` | Line 108 |
| L-02 | `tools/json-formatter/interface.tsx`, `tools/json-minifier/interface.tsx` | `formatter:21–31`, `minifier:14–15` |
| L-03 | `tools/jwt-decoder/logic.ts`, `tools/jwt-decoder/interface.tsx` | `logic:3–15`, `interface:14–19` |
| L-04 | `components/text-converter.tsx` + 5 tool interfaces | `text-converter:30`, etc. |
| L-05 | `app/page.tsx`, `app/tools/[slug]/page.tsx` | `page.tsx:35–36`, `[slug]/page.tsx:50–57` |
| L-06 | `tools/json-to-yaml/logic.ts` | Line 24 |
| L-07 | `lib/seo.ts` | Lines 18–24 |
| L-08 | DNS zone (`puredevutils.com`) | Missing `CAA`, `_dmarc` |
| L-09 | Cloudflare Pages default headers | `access-control-allow-origin: *` |

---

## 5. Checks That Passed (No Vulnerability Found)

- **Cross-Site Scripting (XSS):** All 16 tools render inputs and outputs safely via React JSX text nodes or `<textarea value={...} readOnly />`. Zero occurrences of `dangerouslySetInnerHTML`, `eval`, `new Function`, `document.write`, `insertAdjacentHTML`, `outerHTML`, `postMessage`, or `window.open` across `app/`, `components/`, `lib/`, and `tools/`.
- **Open Redirects:** No tool reads query parameters, hash fragments, or user input to navigate or redirect. `ScrollLink` / `ScrollTargetHandler` only reads a `sessionStorage` element ID and calls `document.getElementById(target)?.scrollIntoView(...)` — no navigation, no URL mutation.
- **Unsafe URL Schemes (`javascript:` / `data:`):** No user input or decoded URL is ever placed in an `href`, `src`, or `window.location`. `UrlConverter` explicitly informs users that URL encoding/decoding does not validate URLs or make them safe.
- **File Downloads & Filenames:** All download filenames are hardcoded constants (`formatted.json`, `minified.json`, `converted.csv`, `converted.json`, `converted.yaml`, `decoded.txt`, `encoded-base64.txt`, `url-encoded.txt`, `url-decoded.txt`, `uuids.txt`, `uuids.csv`, `model.ts`, `model.py`) except `json-to-java`, which validates `options.rootName` with `/^[A-Za-z_$][A-Za-z0-9_$]*$/` (blocking path traversal characters `/`, `\`, `..`). MIME types are hardcoded safe types.
- **CSV Injection in `uuid-generator`:** Output is strictly `uuid\r\n` followed by `crypto.randomUUID()` outputs.
- **Prototype Pollution in `csv-to-json`:** Uses `Object.fromEntries(...)`, which creates own data properties via `CreateDataPropertyOrThrow` and cannot mutate `Object.prototype`.
- **Java String Escape Injection in `json-to-java`:** `javaString()` converts `\` to octal `\134` and control chars to 3-digit octal escapes, neutralizing Java's pre-lexing `\uXXXX` escape parsing.
- **Secrets & Git History:** Scanned full git history (excluding `package-lock.json` and `docs/`) for private key headers, `AKIA`, `ghp_`, `AIza`, `xoxb-`, `API_KEY`, `SECRET`, `PASSWORD`, and `.env`/`.pem`/`.key`/`.p12` files. **Zero real secrets found.** (The only commit matching `secret` was educational prose in `content/tutorials.ts` stating UUIDs are not secret tokens.)
- **SVG Assets:** `app/icon.svg` and `public/brand.svg` contain pure vector primitives (`<rect>`, `<path>`) with no `<script>`, `<foreignObject>`, or event handlers.
- **Data Exfiltration:** Zero `fetch()`, `XMLHttpRequest`, or `navigator.sendBeacon()` calls exist anywhere in application code (`app/`, `components/`, `lib/`, `tools/`). Only `gtag` page-view loading exists in `app/layout.tsx`.
- **CI Workflow Permissions:** `.github/workflows/ci.yml` sets least-privilege `permissions: { contents: read }` and uses `npm ci`.

---

## 6. False Positives and Items Requiring Manual Verification

| Item | Status | Explanation |
| --- | --- | --- |
| **`<a href={ref.url}>` missing `rel="noopener noreferrer"`** (`app/tutorials/[slug]/page.tsx:17`) | **False positive** | All tutorial reference links are hardcoded HTTPS URLs (`developer.mozilla.org`, `github.com/FasterXML/jackson/wiki/...`) and do **not** use `target="_blank"`. Reverse-tabnabbing only applies when opening a new browsing context (and modern browsers default `target="_blank"` to `noopener` anyway). |
| **`scripts/preview-probe.js` uses `panel.innerHTML`** | **False positive** | Static constant HTML string, bound only to local `scripts/preview.mjs` when `PDU_QA=1`, never included in `out/` or deployed (`GET /__preview-probe.js` → `404`). |
| **`G-NJGDM6G49C` hardcoded in `app/layout.tsx`** | **False positive** | Public GA4 Measurement ID, not a secret or API key. |
| **Plain-text rendering of `<script>` / HTML tags inside tool outputs** | **False positive** | React escapes text nodes and `<textarea value>` treats content purely as plain text; no execution path exists. |
| **`next@15.5.23` Critical RCEs reported by `npm audit`** | **Not exploitable in prod** | Static export (`output: "export"`) disables Next.js server, Image Optimization API, Server Actions, and Edge runtime. Still patch to `15.5.31` for dev/build hygiene. |
| **ReDoS in regexes across all 16 tools** | **No confirmed ReDoS** | Reviewed every regex in `tools/*`: all are anchored linear-time character classes or simple non-nested alternations (no catastrophic backtracking like `(a+)+`). Re-check if adding complex parsers later. |
| **`npm run build` / runtime browser test of `style-src 'self'`** | **Manual verification needed** | Initial HTML of `/` has zero inline `<style>` or `style=` attrs, but all 22 routes plus client-side interactions (Next.js router, GA4, focus) must be verified locally before tightening `style-src`. |
| **`localStorage.getItem("theme")` in `components/theme-provider.tsx`** | **Low-risk / verified** | Only stores `"light"` or `"dark"` in `document.documentElement.dataset.theme`. If tampered with locally, only affects CSS `[data-theme]` styling; validating `stored === "light" || stored === "dark"` is a minor cleanliness improvement. |

---

## 7. Cloudflare Dashboard Checks (Cannot Be Verified From Source Code)

Please check these directly in the Cloudflare Dashboard for `puredevutils.com`:

1. **Web Analytics automatic injection (Confirmed active — M-06):** Pages → Project → *Metrics* / *Web Analytics* (and Zone → *Analytics & Logs* → *Web Analytics*). Disable auto-injection so `static.cloudflareinsights.com/beacon.min.js` stops being injected against the CSP.
2. **SSL/TLS encryption mode & minimum TLS version:** Confirm SSL/TLS mode is **Full (Strict)** (not Flexible), Minimum TLS Version is **TLS 1.2** (prefer TLS 1.3 enabled), and **Always Use HTTPS** is ON.
3. **HSTS settings (M-01):** Confirm HSTS is enabled either in `public/_headers` or Edge Certificates (avoid duplicating conflicting headers).
4. **Preview deployment exposure (`*.pages.dev`):** Confirm whether branch/preview deployments (e.g., `audit-fixes/*`, PR previews) are publicly indexable or gated behind **Cloudflare Access** / `X-Robots-Tag: noindex`.
5. **Production vs preview environment separation:** Confirm `NEXT_PUBLIC_SITE_URL` and any build variables are separated between Production (`seo-work`) and Preview branches.
6. **WAF / Managed Rules / Bot Fight Mode:** Confirm Cloudflare Managed Ruleset (if on Pro+) and basic DDoS/Bot protection are configured appropriately without breaking legitimate dev traffic or crawlers.
7. **Rate limiting:** Static Pages sites have low origin risk, but confirm basic abuse/rate-limit rules if you ever add Pages Functions or API routes.
8. **Transform Rules / Page Rules / Redirect Rules:** Verify no unexpected rule overrides security headers or adds `access-control-allow-origin: *` where unintended.
9. **DNSSEC & DNS records:** Check whether DNSSEC is enabled at the registrar/Cloudflare, and review missing `CAA` and `_dmarc` records (L-08).
10. **Cloudflare Pages build logs & GitHub integration:** Confirm production branch is explicitly pinned to `seo-work` and no deprecated/unneeded preview builds expose old unpatched branches.

---

## 8. Prioritized Remediation Roadmap

### Priority 1 — Quick, high-value, zero-risk fixes (Next PR)
1. **Upgrade `next` & `eslint-config-next` to `15.5.31`** and bump `overrides.sharp` (`>=0.35.6`) — clears all prod-tree `npm audit` Critical/High findings (H-01).
2. **Add HSTS header** to `public/_headers` starting at `max-age=86400; includeSubDomains` (M-01).
3. **Disable Cloudflare Web Analytics auto-injection** in dashboard (M-06).
4. **Fix `json-to-csv` prototype lookup & `__proto__` drop** (`Object.create(null)` + `Object.hasOwn`) and leading-whitespace formula guard (M-02, M-07).
5. **Fix `json-diff` `Object.hasOwn` check** (M-03).
6. **Fix `json-to-code` Python `replaceAll` replacer function** `() => JSON.stringify(jsonKey)` (L-01).
7. **Align `local master` with `origin/seo-work`** (I-04).

### Priority 2 — Defense-in-depth & UX resilience
8. **Add input size & recursion depth limits** across the remaining 14 tools (matching `json-to-java`'s clear errors) and chunk `base64-encoder` (M-04).
9. **Refactor `json-formatter` and `json-minifier`** to use `lib/browser-files.ts` (`copyText` / `downloadText`) (L-02).
10. **Tighten `jwt-decoder`:** strict Base64URL regex, object-only check, and inline "signature NOT verified" banner directly by the decoded panels (L-03).
11. **Fix `useEffect` dependency arrays** for `keydown` listeners across 6 components (L-04).
12. **Run `npm audit fix`** (non-force) for compatible dev dependencies (H-02) and schedule a dedicated tested upgrade for `vitest` major version.

### Priority 3 — Hardening & longer-term improvements
13. **Evaluate CSP tightening:** move GA bootstrap to `public/ga-init.js`, test `style-src 'self'` across all 22 routes, and consider post-build SHA-256 script hashing for Next.js RSC scripts if feasible within Cloudflare Pages `_headers` limits (M-05).
14. **Add `COOP`/`CORP` and modernize `Permissions-Policy`** (I-01, I-02).
15. **Add `safeJsonLd()` escaping helper** (`<` → `\u003c`), XML-escape `getSitemapXml()`, and extend `json-to-yaml` reserved keys with `y`/`n` (L-05, L-06, L-07).
16. **Add `_dmarc` and optional `CAA` DNS records** (L-08) and review GA4 cookie/consent obligations for your audience (I-03).
17. **Complete Cloudflare dashboard checklist** (Section 7).
18. **Consider pinning GitHub Actions SHAs** and adding `npm audit --omit=dev --audit-level=high` as an advisory CI step in `.github/workflows/ci.yml`.
