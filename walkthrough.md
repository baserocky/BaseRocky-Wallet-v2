# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 10

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Admin PINs & Client-Side Auth Bypass | `src/components/DeveloperPage/DeveloperPortalView.tsx`, `src/components/SettingsView.tsx`, `src/components/OwnerAuthModal.tsx`, `src/components/AdminPanel.tsx`, `src/components/RevenueDashboardModal.tsx` | Multiple | Admin entry points checked hardcoded fallback PINs (`888888` / `123456`), browser storage flags, client-only WebAuthn creation, or unauthenticated wallet-address checks without verifying a server session. | Critical | Fixed | Replaced all hardcoded PIN checks, biometric bypasses, and instant wallet bypasses with server-verified HTTP-only session cookies via `adminAuthService`, scrypt-hashed passcodes, brute-force rate limiting, and a first-run setup screen when no passcode is configured. |
| Plaintext Developer PIN Leakage in Config & Payloads | `server.ts`, `src/services/globalDeveloperSyncService.ts`, `src/context/WalletContext.tsx`, `src/types.ts` | Multiple | `ownerMasterPin` and `masterDeveloperPin` fields were stored inside public config objects and returned in unauthenticated `/api/config` and Firestore documents. | Critical | Fixed | Stripped all `ownerMasterPin` and `masterDeveloperPin` fields from server config responses, public Firestore sync payloads, client settings writes, and UI forms; added a dedicated server-verified `changeAdminPasscode` flow. |
| Unprotected Privileged Admin & Treasury API Routes | `server.ts` | 4643–8206 | Multiple state-changing endpoints (`/api/admin/*`, `/api/custom-tokens`, `/api/prices/overrides`, `/api/p2p/merchants`, `/api/support/config`, `/api/bot/config`) accepted unauthenticated requests or lacked origin checks. | Critical | Fixed | Enforced `requireAdminAuth` (HTTP-only signed session verification + same-origin host check) across all admin mutation routes and gated client admin fetches through `adminFetch`. |
| Overly Permissive Firestore Database Rules | `firestore.rules` | 12–150 | Direct client reads/writes on shared operational config documents lacked strict field validation, secret exclusion, and private-ledger read isolation. | Critical | Fixed | Restricted `wallet_vaults` completely (`allow read, write: if false`), isolated private ledger documents (`account_balances`, `deposit_orders`, `withdrawal_orders`, `support_tickets`, `earn_positions`, `loan_positions`, `user_rtp_overrides`) to verified admins, blocked secret fields on public catalog writes, validated via ESLint security rules, and deployed rules to Firestore. |
| Client Firestore Fallback After Denied Admin Requests | `src/services/adminFirestoreAtomicService.ts`, `src/services/qrisSyncService.ts`, `src/services/globalDeveloperSyncService.ts`, `src/services/tradingBotService.ts` | Multiple | When backend admin APIs returned `401`/`403`, client helpers could still attempt direct Firestore fallback writes or background config pushes from non-admin wallets. | High | Fixed | Tracked `authDenied` responses explicitly, aborted Firestore fallback writes on authorization failure, and gated background config/catalog pushes behind `isAdminSessionActiveSync()`. |
| Cross-User Scoping on User Operational Reads & Support Stream | `server.ts`, `src/context/WalletContext.tsx`, `src/services/customerSupportService.ts` | Multiple | Non-admin wallets could fetch unfiltered deposits, withdrawals, futures/earn/loan lists, and support ticket streams without wallet scoping. | High | Fixed | Scoped non-admin user queries and SSE streams to the active wallet address (`?address=...`), validated wallet address parameters server-side, and cleared/reconnected streams cleanly on wallet switch or admin session changes. |
| Custom Outbound URL & Contract Inspector Validation | `server.ts` | 7732–7746, 8465–8475 | Custom RPC relay parameters and smart contract inspection inputs needed strict external URL filtering and address format validation to block internal network probing or malformed path interpolation. | High | Fixed | Filtered custom `x-rpc-urls` and `rpcUrl` values through `isSafeExternalRpcUrl` (blocking private/loopback/metadata IP ranges and non-HTTPS hosts) and enforced strict EVM (`0x` + 40 hex) or Solana Base58 regex validation before calling external explorers. |
| Cross-Origin Vault & Sensitive Mutation Exposure | `server.ts` | 4430–4605 | Vault backup/restore operations needed explicit same-origin session validation and strict server-side storage boundary checks. | Medium | Fixed | Enforced `isSameOriginSessionRequest` on encrypted vault endpoints and excluded `wallet_vaults` from all direct client Firestore access. |
| Predictable Random Values for Fallback Identifiers & Keys | `src/services/smartDexListingService.ts`, `src/services/tradingBotService.ts` | 733–740, 2085 | Synthetic fallback transaction IDs used `Math.random()`, and an SSR credential helper fell back to a static private key constant. | Medium | Fixed | Replaced synthetic tx hash generation with `crypto.getRandomValues` and replaced the static key fallback with an ephemeral `ethers.Wallet.createRandom()` key. |
| Production Dependency Vulnerabilities Reported by Lockfile Audit | `package.json`, `package-lock.json` | — | `npm audit --omit=dev` flagged transitive advisories in `express@4` sub-dependencies (`body-parser`, `proxy-addr`, `qs`), `vite`, and `firebase` (`@grpc/grpc-js` where upgrading Firebase requires a major version change). | Low | Needs Follow-Up | Verified all runtime production code paths mitigate untrusted input directly; plan scheduled dependency minor/major upgrades in a dedicated maintenance pass to avoid breaking framework compatibility. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Admin Session Management | `server.ts`, `src/services/adminAuthService.ts` | Admin passcodes are hashed with per-salt `scrypt`, verified with timing-safe comparison, rate-limited against brute-force guesses, and bound to `HttpOnly` signed session cookies with `SameSite=Lax`. |
| Wallet PIN & Key Vault | `src/services/crypto.ts`, `src/context/WalletContext.tsx` | Account deletion and private key/mnemonic exports strictly verify the user's encrypted wallet PIN with zero hardcoded fallback bypasses. |
| Firestore Rules Validation | `firestore.rules`, `eslint.config.mjs` | Audited against `@firebase/eslint-plugin-security-rules` (`flat/recommended`) with zero errors and deployed directly to the project's Firestore database. |
| Safe Rendering & Server Proxy Keys | `src/components/*`, `server.ts`, `.env.example` | Server-side API credentials stay in environment variables (`process.env`), and React UI bindings avoid raw HTML injection. |

---

## PoC Verification

### 1. Unauthenticated Request & Hardcoded PIN Bypass on Admin Configuration
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Server Authorization & Hardcoded Client PIN Fallback |
| Impact | Critical |
| Affected File | `server.ts:4871`, `src/components/DeveloperPage/DeveloperPortalView.tsx:375` |
| Test Scenario | Sending an unauthenticated `POST /api/admin/config` without a valid admin session cookie, or entering `888888` / `123456` on the Developer Portal unlock form. |

#### How It Was Fixed
Removed all client-side hardcoded PIN comparisons and client-only session storage trust; all admin routes now pass through `requireAdminAuth` on Express, which verifies an `HttpOnly` signed session cookie and same-origin host headers.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Test input `888888` is submitted in `DeveloperPortalView` or `POST /api/admin/config` is called without a session cookie. | Request enters `loginAdminWithPasscode` or hits Express route `app.post('/api/admin/config', requireAdminAuth, ...)`. |
| 2 | Server `requireAdminAuth` (`server.ts:4871`) checks signed `HttpOnly` admin cookie and `isSameOriginHost(req)`; client login checks server `/api/admin/auth` hash verification (`TRIVIAL_ADMIN_PASSCODES` rejected on setup). | Missing/invalid session fails verification; trivial PINs are rejected. |
| 3 | Server responds with HTTP `401 Unauthorized` (or `403 Forbidden` on cross-origin). Client checks `authDenied` and aborts Firestore fallback. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Neither hardcoded PINs nor unauthenticated REST/Firestore fallback calls can unlock or mutate admin protocol settings.

---

### 2. Unauthenticated Read/Write Against Private Operational Data in Firestore
#### Summary
| Field | Value |
|---|---|
| Issue Type | Insufficient Database Access Control |
| Impact | Critical |
| Affected File | `firestore.rules:129-142` |
| Test Scenario | An unauthenticated client attempts `getDoc(doc(db, 'system_config', 'deposit_orders'))` or `getDoc(doc(db, 'wallet_vaults', '<tokenHash>'))`. |

#### How It Was Fixed
Split `system_config` into explicit public catalog documents and private operational ledger documents (`isPrivateConfigDoc`), gated private reads and all writes behind `isAdmin()`, and set `allow read, write: if false` on `wallet_vaults`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Direct Firestore SDK request targets `/system_config/deposit_orders` or `/wallet_vaults/{tokenHash}` without verified admin authentication. | Evaluated by Firestore security rules engine. |
| 2 | `firestore.rules:130` evaluates `false` for `wallet_vaults`; `firestore.rules:137` checks `isPublicCatalogDoc(docId) \|\| (isPrivateConfigDoc(docId) && isAdmin())`, which returns `false` for unauthenticated or non-admin callers. | Request fails rule predicate. |
| 3 | Firestore rejects the read/write with `permission-denied`, and client listeners silently ignore `permission-denied` for standard wallets while relying on scoped backend APIs. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Direct client Firestore access to encrypted wallet vaults and private operational ledgers is blocked at the database layer.

---

### 3. Internal Network URL Injection in EVM RPC Relay & Malformed Contract Lookup
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Outbound Request Target |
| Impact | High |
| Affected File | `server.ts:7732-7746`, `server.ts:8465-8475` |
| Test Scenario | `POST /api/evm-rpc` with header `x-rpc-urls: http://169.254.169.254/latest/meta-data/` or `POST /api/rpc/inspect-contract` with `address: "../../etc/passwd"`. |

#### How It Was Fixed
Filtered custom RPC node URLs through `isSafeExternalRpcUrl` (allowing only HTTPS public hosts) and validated contract addresses against strict EVM (`^0x[a-fA-F0-9]{40}$`) and Solana Base58 patterns before outbound fetches.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malicious URL in `x-rpc-urls` enters `POST /api/evm-rpc`, or path-like string enters `POST /api/rpc/inspect-contract`. | Inputs reach validation filters before any network `fetch()`. |
| 2 | `server.ts:7739` filters `customNodes` via `isSafeExternalRpcUrl(u)`, dropping private/metadata URLs; `server.ts:8472-8475` fails regex check and returns HTTP `400`. | Unsafe URL is excluded and invalid contract address exits early. |
| 3 | Only allowlisted public blockchain RPC endpoints are queried, and malformed contract inputs never reach explorer URLs. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Internal metadata URLs and malformed address paths are rejected before any server-side request is made.
