/**
 * BaseRocky Wallet — Cloudflare Worker API (100% Free Tier, Zero Credit Card)
 *
 * Uses pure Web Standards (fetch, crypto.subtle, URL, Headers) + Cloudflare KV
 * so it runs globally with zero cold-sleep and zero Node.js dependencies.
 */

interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

interface Env {
  BASEROCKY_KV?: KVNamespaceLike;
  ALLOWED_ORIGINS?: string;
  ADMIN_PASSCODE?: string;
  ADMIN_SESSION_SECRET?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
}

const DEFAULT_LAUNCHPAD_FEES: Record<string, {
  presaleListingFee: number;
  dexListingFee: number;
  futuresListingFee: number;
  currencySymbol: string;
  isEnabled: boolean;
}> = {
  'base-mainnet': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'ethereum': { presaleListingFee: 0.015, dexListingFee: 0.01, futuresListingFee: 0.025, currencySymbol: 'ETH', isEnabled: true },
  'bsc': { presaleListingFee: 0.03, dexListingFee: 0.02, futuresListingFee: 0.05, currencySymbol: 'BNB', isEnabled: true },
  'arbitrum': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'optimism': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'polygon': { presaleListingFee: 10, dexListingFee: 5, futuresListingFee: 20, currencySymbol: 'POL', isEnabled: true },
  'avalanche': { presaleListingFee: 0.2, dexListingFee: 0.1, futuresListingFee: 0.4, currencySymbol: 'AVAX', isEnabled: true },
  'morph': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'robinhood-chain': { presaleListingFee: 0.005, dexListingFee: 0.003, futuresListingFee: 0.01, currencySymbol: 'ETH', isEnabled: true },
  'solana': { presaleListingFee: 0.1, dexListingFee: 0.05, futuresListingFee: 0.2, currencySymbol: 'SOL', isEnabled: true }
};

const DEFAULT_TOKEN_CREATION_FEES: Record<string, { feeAmount: number; currencySymbol: string; isEnabled: boolean }> = {
  'base-mainnet': { feeAmount: 0.002, currencySymbol: 'ETH', isEnabled: true },
  'ethereum': { feeAmount: 0.008, currencySymbol: 'ETH', isEnabled: true },
  'solana': { feeAmount: 0.05, currencySymbol: 'SOL', isEnabled: true },
  'bsc': { feeAmount: 0.02, currencySymbol: 'BNB', isEnabled: true },
  'arbitrum': { feeAmount: 0.002, currencySymbol: 'ETH', isEnabled: true },
  'polygon': { feeAmount: 5, currencySymbol: 'POL', isEnabled: true },
  'optimism': { feeAmount: 0.002, currencySymbol: 'ETH', isEnabled: true },
  'avalanche': { feeAmount: 0.1, currencySymbol: 'AVAX', isEnabled: true }
};

const DEFAULT_EVM_RPCS: Record<string, string> = {
  'base-mainnet': 'https://mainnet.base.org',
  'ethereum': 'https://cloudflare-eth.com',
  'bsc': 'https://bsc-dataseed.binance.org',
  'arbitrum': 'https://arb1.arbitrum.io/rpc',
  'optimism': 'https://mainnet.optimism.io',
  'polygon': 'https://polygon-rpc.com',
  'avalanche': 'https://api.avax.network/ext/bc/C/rpc'
};

// In-memory fallback only if BASEROCKY_KV is not yet bound
const memoryStore = new Map<string, string>();
let fallbackSessionSecret: string | null = null;

const enc = new TextEncoder();
const dec = new TextDecoder();

function safeEqual(a: string, b: string): boolean {
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

function toBase64Url(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function kvGet<T>(env: Env, key: string, fallback: T): Promise<T> {
  try {
    const raw = env.BASEROCKY_KV ? await env.BASEROCKY_KV.get(key) : (memoryStore.get(key) ?? null);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function kvSet(env: Env, key: string, value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  if (env.BASEROCKY_KV) {
    await env.BASEROCKY_KV.put(key, raw);
  } else {
    memoryStore.set(key, raw);
  }
}

function getAllowedCorsOrigin(req: Request, env: Env): string | null {
  const origin = req.headers.get('Origin');
  if (!origin) return null;
  let host = '';
  try {
    host = new URL(origin).hostname.toLowerCase();
  } catch {
    return null;
  }
  const defaults = [
    'https://baserocky.com',
    'https://www.baserocky.com',
    'https://baserocky-wallet-v2.defibonk.workers.dev'
  ];
  const extra = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const allowedSet = new Set([...defaults, ...extra]);
  if (
    allowedSet.has(origin) ||
    host.endsWith('.pages.dev') ||
    host.endsWith('-baserocky-wallet-v2.defibonk.workers.dev') ||
    host === 'localhost' ||
    host === '127.0.0.1'
  ) {
    return origin;
  }
  return null;
}

function buildCorsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = getAllowedCorsOrigin(req, env);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=UTF-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, X-Admin-Token',
    'Access-Control-Allow-Credentials': 'true',
    'Vary': 'Origin'
  };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function json(req: Request, env: Env, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: buildCorsHeaders(req, env)
  });
}

async function readJson<T = Record<string, any>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

async function getSessionSecret(env: Env): Promise<string> {
  if (env.ADMIN_SESSION_SECRET && env.ADMIN_SESSION_SECRET.length >= 16) {
    return env.ADMIN_SESSION_SECRET;
  }
  const stored = await kvGet<string>(env, 'meta:session_secret', '');
  if (stored && stored.length >= 16) return stored;
  if (!fallbackSessionSecret) {
    const rnd = new Uint8Array(32);
    crypto.getRandomValues(rnd);
    fallbackSessionSecret = toBase64Url(rnd);
    await kvSet(env, 'meta:session_secret', fallbackSessionSecret);
  }
  return fallbackSessionSecret;
}

async function hmacSign(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
  return toBase64Url(sig);
}

async function sha256Hex(input: string): Promise<string> {
  const buf = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(input)));
  return Array.from(buf).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function issueAdminToken(env: Env): Promise<{ token: string; expiresAt: number }> {
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const payload = toBase64Url(enc.encode(JSON.stringify({ role: 'master_developer', exp: expiresAt })));
  const secret = await getSessionSecret(env);
  const sig = await hmacSign(payload, secret);
  return { token: `${payload}.${sig}`, expiresAt };
}

function extractToken(req: Request): string {
  const auth = req.headers.get('Authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  const xTok = req.headers.get('X-Admin-Token') || '';
  if (xTok) return xTok.trim();
  const cookie = req.headers.get('Cookie') || '';
  const match = cookie.match(/(?:^|;\s*)br_admin_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function isAdminAuthorized(req: Request, env: Env): Promise<boolean> {
  const token = extractToken(req);
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const secret = await getSessionSecret(env);
  const expected = await hmacSign(payload, secret);
  if (!safeEqual(sig, expected)) return false;
  try {
    const parsed = JSON.parse(dec.decode(fromBase64Url(payload)));
    return parsed?.role === 'master_developer' && Number(parsed?.exp || 0) > Date.now();
  } catch {
    return false;
  }
}

async function getStoredPasscodeHash(env: Env): Promise<string> {
  return await kvGet<string>(env, 'meta:admin_passcode_hash', '');
}

async function isPasscodeConfigured(env: Env): Promise<boolean> {
  if ((env.ADMIN_PASSCODE || '').trim().length >= 6) return true;
  const h = await getStoredPasscodeHash(env);
  return Boolean(h);
}

async function verifyPasscode(env: Env, pin: string): Promise<boolean> {
  const envPin = (env.ADMIN_PASSCODE || '').trim();
  if (envPin.length >= 6 && safeEqual(pin, envPin)) return true;
  const storedHash = await getStoredPasscodeHash(env);
  if (!storedHash) return false;
  const candidateHash = await sha256Hex(`baserocky:${pin}`);
  return safeEqual(candidateHash, storedHash);
}

function unauthorized(req: Request, env: Env): Response {
  return json(req, env, { success: false, message: 'Akses ditolak. Silakan login admin terlebih dahulu.' }, 401);
}

async function loadGlobalConfig(env: Env): Promise<Record<string, any>> {
  const cfg = await kvGet<Record<string, any>>(env, 'state:config', {});
  return {
    tokenCreationFees: DEFAULT_TOKEN_CREATION_FEES,
    launchpadFees: DEFAULT_LAUNCHPAD_FEES,
    updatedAt: 0,
    ...cfg
  };
}

async function saveGlobalConfigPatch(env: Env, patch: Record<string, any>): Promise<Record<string, any>> {
  const current = await loadGlobalConfig(env);
  const nowTs = Date.now();
  const next = {
    ...current,
    ...patch,
    updatedAt: nowTs
  };
  await kvSet(env, 'state:config', next);
  return next;
}

function isP2POrderVisibleToAddress(order: any, addrLower: string): boolean {
  if (!order || !addrLower) return false;
  return (
    String(order.buyerAddress || '').toLowerCase() === addrLower ||
    String(order.sellerAddress || '').toLowerCase() === addrLower ||
    String(order.creatorAddress || '').toLowerCase() === addrLower
  );
}

async function getKvWalletBalancesMap(env: Env): Promise<Record<string, Record<string, Record<string, number>>>> {
  return kvGet<Record<string, Record<string, Record<string, number>>>>(env, 'state:account_balances', {});
}

function readWalletBalanceFromMap(
  map: Record<string, Record<string, Record<string, number>>>,
  address: string,
  networkId: string,
  symbol: string
): number {
  const a = address.trim().toLowerCase();
  const n = networkId.trim().toLowerCase();
  const s = symbol.trim().toUpperCase();
  const val = Number(map?.[a]?.[n]?.[s] ?? 0);
  return Number.isFinite(val) ? val : 0;
}

async function adjustKvWalletBalance(
  env: Env,
  address: string,
  networkId: string,
  symbol: string,
  delta: number
): Promise<{ address: string; networkId: string; symbol: string; balance: number }> {
  const a = address.trim().toLowerCase();
  const n = networkId.trim().toLowerCase();
  const s = symbol.trim().toUpperCase();
  const map = await getKvWalletBalancesMap(env);
  if (!map[a]) map[a] = {};
  if (!map[a][n]) map[a][n] = {};
  const prev = Number(map[a][n][s] ?? 0);
  const next = Math.max(0, Math.round((prev + delta) * 1e6) / 1e6);
  map[a][n][s] = next;
  await kvSet(env, 'state:account_balances', map);
  return { address: a, networkId: n, symbol: s, balance: next };
}

function getSystemFeaturesFromConfig(cfg: Record<string, any>): Record<string, any> {
  return cfg.systemFeatures && typeof cfg.systemFeatures === 'object' ? cfg.systemFeatures : {};
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildCorsHeaders(req, env) });
    }

    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method.toUpperCase();

    try {
      // 1. Health check
      if (path === '/api/health' && method === 'GET') {
        return json(req, env, {
          status: 'ok',
          runtime: 'cloudflare-worker',
          kvBound: Boolean(env.BASEROCKY_KV),
          storageReady: true,
          timestamp: new Date().toISOString()
        });
      }

      // 2. Admin Auth
      if (path === '/api/admin/auth/status' && method === 'GET') {
        const authenticated = await isAdminAuthorized(req, env);
        return json(req, env, {
          success: true,
          configured: await isPasscodeConfigured(env),
          authenticated,
          role: authenticated ? 'master_developer' : undefined,
          viaEnv: Boolean((env.ADMIN_PASSCODE || '').trim().length >= 6)
        });
      }

      if (path === '/api/admin/auth/setup' && method === 'POST') {
        if (await isPasscodeConfigured(env)) {
          return json(req, env, { success: false, message: 'Kunci sandi admin sudah dikonfigurasi.' }, 403);
        }
        const body = await readJson(req);
        const pin = String(body?.pin || '').trim();
        if (pin.length < 6 || pin.length > 64) {
          return json(req, env, { success: false, message: 'Kunci sandi admin minimal 6 karakter.' }, 400);
        }
        await kvSet(env, 'meta:admin_passcode_hash', await sha256Hex(`baserocky:${pin}`));
        const issued = await issueAdminToken(env);
        return json(req, env, { success: true, role: 'master_developer', token: issued.token, expiresAt: issued.expiresAt });
      }

      if (path === '/api/admin/auth' && method === 'POST') {
        if (!(await isPasscodeConfigured(env))) {
          return json(req, env, { success: false, needsSetup: true, message: 'ADMIN_PASSCODE belum diset di environment Worker.' }, 409);
        }
        const body = await readJson(req);
        const pin = String(body?.pin || '').trim();
        if (!(await verifyPasscode(env, pin))) {
          return json(req, env, { success: false, message: 'Kunci sandi pengembang salah.' }, 401);
        }
        const issued = await issueAdminToken(env);
        return json(req, env, {
          success: true,
          message: 'Developer authenticated successfully',
          role: 'master_developer',
          token: issued.token,
          expiresAt: issued.expiresAt
        });
      }

      if (path === '/api/admin/auth/logout' && method === 'POST') {
        return json(req, env, { success: true });
      }

      if (path === '/api/admin/auth/change-pin' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        const newPin = String(body?.newPin || '').trim();
        if (newPin.length < 6) return json(req, env, { success: false, message: 'PIN baru minimal 6 karakter.' }, 400);
        await kvSet(env, 'meta:admin_passcode_hash', await sha256Hex(`baserocky:${newPin}`));
        return json(req, env, { success: true, message: 'Kunci sandi admin berhasil diperbarui.' });
      }

      // 3. Global Config & Developer Control
      if ((path === '/api/config' || path === '/api/config.json' || path === '/api/config.php') && method === 'GET') {
        const cfg = await loadGlobalConfig(env);
        return json(req, env, { success: true, ...cfg, config: cfg });
      }

      if ((path === '/api/config' || path === '/api/config.json' || path === '/api/config.php' || path === '/api/admin/config') && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        const next = await saveGlobalConfigPatch(env, body?.config && typeof body.config === 'object' ? { ...body, ...body.config } : body);
        return json(req, env, { success: true, ...next, config: next });
      }

      if (path === '/api/prices/overrides' && method === 'GET') {
        const overrides = await kvGet<Record<string, any>>(env, 'state:price_overrides', {});
        return json(req, env, { success: true, overrides, priceOverrides: overrides });
      }

      if (path === '/api/prices/overrides' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        const current = await kvGet<Record<string, any>>(env, 'state:price_overrides', {});
        const next = { ...current, ...(body?.overrides || body?.priceOverrides || body) };
        await kvSet(env, 'state:price_overrides', next);
        return json(req, env, { success: true, overrides: next, priceOverrides: next });
      }

      if (path === '/api/token-creation-fees' && method === 'GET') {
        const fees = await kvGet(env, 'state:token_creation_fees', DEFAULT_TOKEN_CREATION_FEES);
        return json(req, env, { success: true, tokenCreationFees: fees });
      }

      if (path === '/api/admin/token-creation-fees' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        const fees = { ...DEFAULT_TOKEN_CREATION_FEES, ...(body?.tokenCreationFees || body?.fees || {}) };
        await kvSet(env, 'state:token_creation_fees', fees);
        await saveGlobalConfigPatch(env, { tokenCreationFees: fees });
        return json(req, env, { success: true, tokenCreationFees: fees });
      }

      if (path === '/api/launchpad/fees' && method === 'GET') {
        const fees = await kvGet(env, 'state:launchpad_fees', DEFAULT_LAUNCHPAD_FEES);
        return json(req, env, { success: true, fees });
      }

      if (path === '/api/admin/launchpad/fees' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        const fees = { ...DEFAULT_LAUNCHPAD_FEES, ...(body?.fees || {}) };
        await kvSet(env, 'state:launchpad_fees', fees);
        return json(req, env, { success: true, fees });
      }

      if (path === '/api/admin/earn/config' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        await saveGlobalConfigPatch(env, { earnConfig: body?.earnConfig || body });
        return json(req, env, { success: true, earnConfig: body?.earnConfig || body });
      }

      if (path === '/api/admin/loan/config' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        await saveGlobalConfigPatch(env, { loanConfig: body?.loanConfig || body });
        return json(req, env, { success: true, loanConfig: body?.loanConfig || body });
      }

      if (path === '/api/admin/futures/config' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        await saveGlobalConfigPatch(env, { futuresConfig: body?.futuresConfig || body });
        return json(req, env, { success: true, futuresConfig: body?.futuresConfig || body });
      }

      if (path === '/api/futures/config' && method === 'GET') {
        const cfg = await loadGlobalConfig(env);
        return json(req, env, { success: true, config: cfg.futuresConfig || {} });
      }

      // 4. Presale Campaigns & Creator Launchpad Submission
      if (path === '/api/presale/campaigns' && method === 'GET') {
        const campaigns = await kvGet<any[]>(env, 'state:campaigns', []);
        const activeCampaignId = await kvGet<string>(env, 'state:active_campaign_id', campaigns[0]?.id || '');
        return json(req, env, { success: true, campaigns, activeCampaignId, updatedAt: Date.now() });
      }

      if (path === '/api/presale/submit' && method === 'POST') {
        const b = await readJson(req);
        const tokenSymbol = String(b.tokenSymbol || '').trim().toUpperCase();
        const tokenContractAddress = String(b.tokenContractAddress || '').trim();
        const submitterAddress = String(b.submitterAddress || '').trim();
        const networkId = String(b.networkId || 'base-mainnet').trim();
        const fees = await kvGet(env, 'state:launchpad_fees', DEFAULT_LAUNCHPAD_FEES);
        const reqFee = fees[networkId]?.isEnabled !== false ? (fees[networkId]?.presaleListingFee || 0) : 0;
        const devFeeTxHash = String(b.devFeeTxHash || '').trim();
        if (!tokenSymbol || !tokenContractAddress || !submitterAddress) {
          return json(req, env, { success: false, message: 'Simbol, alamat kontrak, dan wallet pengaju wajib diisi.' }, 400);
        }
        if (reqFee > 0 && devFeeTxHash.length < 20) {
          return json(req, env, { success: false, message: 'Bukti transaksi fee presale on-chain wajib disertakan.' }, 400);
        }
        const nowTs = Date.now();
        const durationDays = Math.max(1, Math.min(90, Number(b.durationDays) || 7));
        const campaign = {
          id: `campaign_user_${tokenSymbol.toLowerCase()}_${nowTs}`,
          tokenName: String(b.tokenName || tokenSymbol),
          tokenSymbol,
          tokenContractAddress,
          presaleContractAddress: String(b.treasuryRecipientAddress || submitterAddress),
          treasuryRecipientAddress: String(b.treasuryRecipientAddress || submitterAddress),
          submitterAddress,
          networkId,
          tokenDecimals: Number(b.tokenDecimals) || 18,
          totalSupply: String(b.totalSupply || '1,000,000,000'),
          presalePriceUsd: Number(b.presalePriceUsd) || 0.0001,
          listingPriceUsd: Number(b.listingPriceUsd) || 0.0002,
          softCapEth: Number(b.softCapEth) || 1,
          hardCapEth: Number(b.hardCapEth) || 10,
          totalRaisedEth: 0,
          minBuyEth: Number(b.minBuyEth) || 0.01,
          maxBuyEth: Number(b.maxBuyEth) || 5,
          startTime: nowTs,
          endTime: nowTs + durationDays * 86400000,
          status: 'pending_approval',
          approvalStatus: 'pending',
          isVerifiedOnChain: true,
          logoUrl: b.logoUrl || '/baserocky.png',
          description: String(b.description || '').slice(0, 600),
          website: b.website || '',
          telegram: b.telegram || '',
          twitter: b.twitter || '',
          devFeePaidAmount: Number(b.devFeePaidAmount) || reqFee,
          devFeePaidCurrency: String(b.devFeePaidCurrency || 'ETH'),
          devFeeTxHash,
          updatedAt: nowTs
        };
        const list = await kvGet<any[]>(env, 'state:campaigns', []);
        list.unshift(campaign);
        await kvSet(env, 'state:campaigns', list);
        return json(req, env, { success: true, campaign });
      }

      if (path === '/api/admin/presale/campaigns' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        const list = await kvGet<any[]>(env, 'state:campaigns', []);
        const camp = { ...body, id: body.id || `campaign_${Date.now()}`, updatedAt: Date.now() };
        const idx = list.findIndex(c => c.id === camp.id);
        if (idx >= 0) list[idx] = { ...list[idx], ...camp };
        else list.unshift(camp);
        await kvSet(env, 'state:campaigns', list);
        if (body.setAsActive) await kvSet(env, 'state:active_campaign_id', camp.id);
        return json(req, env, { success: true, campaign: camp, allCampaigns: list });
      }

      if (path === '/api/admin/presale/bulk' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        if (Array.isArray(body.campaigns)) await kvSet(env, 'state:campaigns', body.campaigns);
        if (typeof body.activeCampaignId === 'string') await kvSet(env, 'state:active_campaign_id', body.activeCampaignId);
        return json(req, env, { success: true, campaigns: body.campaigns || [], activeCampaignId: body.activeCampaignId || '' });
      }

      if (path === '/api/admin/presale/active' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        if (body.campaignId) await kvSet(env, 'state:active_campaign_id', String(body.campaignId));
        return json(req, env, { success: true, activeCampaignId: body.campaignId });
      }

      const presaleApproveMatch = path.match(/^\/api\/admin\/presale\/campaigns\/([^/]+)\/(approve|reject)$/);
      if (presaleApproveMatch && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const [, id, action] = presaleApproveMatch;
        const body = await readJson(req);
        const list = await kvGet<any[]>(env, 'state:campaigns', []);
        const idx = list.findIndex(c => c.id === id);
        if (idx < 0) return json(req, env, { success: false, message: 'Campaign not found' }, 404);
        list[idx] = {
          ...list[idx],
          status: action === 'approve' ? 'active' : 'rejected',
          approvalStatus: action === 'approve' ? 'approved' : 'rejected',
          rejectionReason: action === 'reject' ? (body.reason || 'Ditolak oleh Admin.') : undefined,
          updatedAt: Date.now()
        };
        await kvSet(env, 'state:campaigns', list);
        return json(req, env, { success: true, campaign: list[idx], allCampaigns: list });
      }

      const presaleDelMatch = path.match(/^\/api\/admin\/presale\/campaigns\/([^/]+)$/);
      if (presaleDelMatch && method === 'DELETE') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const list = (await kvGet<any[]>(env, 'state:campaigns', [])).filter(c => c.id !== presaleDelMatch[1]);
        await kvSet(env, 'state:campaigns', list);
        return json(req, env, { success: true, allCampaigns: list });
      }

      // 5. Futures Pairs, Listing Requests & Positions
      if (path === '/api/futures-pairs' && method === 'GET') {
        const pairs = await kvGet<any[]>(env, 'state:custom_futures_pairs', []);
        const deletedSymbols = await kvGet<string[]>(env, 'state:deleted_futures_pairs', []);
        return json(req, env, { success: true, pairs, deletedSymbols, updatedAt: Date.now() });
      }

      if (path === '/api/admin/futures-pairs/upsert' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        const pair = body.pair || body;
        const sym = String(pair.symbol || '').toUpperCase();
        const pairs = await kvGet<any[]>(env, 'state:custom_futures_pairs', []);
        const idx = pairs.findIndex(p => String(p.symbol || '').toUpperCase() === sym);
        if (idx >= 0) pairs[idx] = { ...pairs[idx], ...pair };
        else pairs.unshift({ ...pair, createdAt: Date.now() });
        await kvSet(env, 'state:custom_futures_pairs', pairs);
        return json(req, env, { success: true, pair, pairs });
      }

      if (path === '/api/admin/futures-pairs/bulk' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const body = await readJson(req);
        if (Array.isArray(body.pairs)) await kvSet(env, 'state:custom_futures_pairs', body.pairs);
        if (Array.isArray(body.deletedSymbols)) await kvSet(env, 'state:deleted_futures_pairs', body.deletedSymbols);
        return json(req, env, { success: true, pairs: body.pairs || [] });
      }

      if (path === '/api/futures/listing-requests' && method === 'GET') {
        const addr = (url.searchParams.get('creatorAddress') || '').trim().toLowerCase();
        const all = await kvGet<any[]>(env, 'state:futures_listing_requests', []);
        const requests = addr ? all.filter(r => String(r.creatorWalletAddress || '').toLowerCase() === addr) : all;
        return json(req, env, { success: true, requests });
      }

      if (path === '/api/admin/futures/listing-requests' && method === 'GET') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const requests = await kvGet<any[]>(env, 'state:futures_listing_requests', []);
        return json(req, env, { success: true, requests });
      }

      if (path === '/api/futures/listing-requests' && method === 'POST') {
        const b = await readJson(req);
        const baseSymbol = String(b.symbol || '').trim().toUpperCase().replace('/USDT', '');
        const contractAddress = String(b.contractAddress || '').trim();
        const creatorWalletAddress = String(b.creatorWalletAddress || '').trim();
        const networkId = String(b.networkId || 'base-mainnet');
        const fees = await kvGet(env, 'state:launchpad_fees', DEFAULT_LAUNCHPAD_FEES);
        const reqFee = fees[networkId]?.isEnabled !== false ? (fees[networkId]?.futuresListingFee || 0) : 0;
        if (!baseSymbol || !contractAddress || !creatorWalletAddress) {
          return json(req, env, { success: false, message: 'Data pengajuan futures tidak lengkap.' }, 400);
        }
        if (reqFee > 0 && String(b.feeTxHash || '').trim().length < 20) {
          return json(req, env, { success: false, message: 'Bukti fee listing Futures on-chain wajib disertakan.' }, 400);
        }
        const nowTs = Date.now();
        const rec = {
          id: `fut_req_${baseSymbol.toLowerCase()}_${nowTs}`,
          symbol: `${baseSymbol}/USDT`,
          baseSymbol,
          name: String(b.name || baseSymbol),
          networkId,
          contractAddress,
          initialPriceUsd: Number(b.initialPriceUsd) || 0.001,
          maxLeverage: Math.max(2, Math.min(50, Number(b.maxLeverage) || 20)),
          logoUrl: b.logoUrl || '/baserocky.png',
          description: String(b.description || '').slice(0, 400),
          creatorWalletAddress,
          creatorFeeSharePercent: Math.max(0, Math.min(50, Number(b.creatorFeeSharePercent) || 25)),
          feePaidAmount: Number(b.feePaidAmount) || reqFee,
          feePaidCurrency: String(b.feePaidCurrency || 'ETH'),
          feeTxHash: String(b.feeTxHash || ''),
          status: 'pending',
          createdAt: nowTs,
          updatedAt: nowTs
        };
        const all = await kvGet<any[]>(env, 'state:futures_listing_requests', []);
        all.unshift(rec);
        await kvSet(env, 'state:futures_listing_requests', all);
        return json(req, env, { success: true, request: rec });
      }

      const futReqMatch = path.match(/^\/api\/admin\/futures\/listing-requests\/([^/]+)\/(approve|reject)$/);
      if (futReqMatch && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const [, id, action] = futReqMatch;
        const body = await readJson(req);
        const all = await kvGet<any[]>(env, 'state:futures_listing_requests', []);
        const target = all.find(r => r.id === id);
        if (!target) return json(req, env, { success: false, message: 'Pengajuan tidak ditemukan.' }, 404);
        target.status = action === 'approve' ? 'approved' : 'rejected';
        target.updatedAt = Date.now();
        if (action === 'reject') target.rejectionReason = body.reason || 'Ditolak Admin.';
        await kvSet(env, 'state:futures_listing_requests', all);
        if (action === 'approve') {
          const pairs = await kvGet<any[]>(env, 'state:custom_futures_pairs', []);
          const newPair = {
            symbol: target.symbol,
            baseSymbol: target.baseSymbol,
            name: target.name,
            networkId: target.networkId,
            contractAddress: target.contractAddress,
            initialPriceUsd: target.initialPriceUsd,
            maxLeverage: target.maxLeverage,
            fundingRate: 0.0001,
            volume24hUsd: '$0',
            openInterestUsd: 0,
            logoUrl: target.logoUrl || '/baserocky.png',
            isCustom: true,
            isPriceLocked: true,
            priceMovementMode: 'organic',
            creatorWalletAddress: target.creatorWalletAddress,
            creatorFeeSharePercent: target.creatorFeeSharePercent,
            creatorEarningsUsd: 0,
            createdAt: Date.now()
          };
          const idx = pairs.findIndex(p => p.symbol === target.symbol);
          if (idx >= 0) pairs[idx] = newPair;
          else pairs.unshift(newPair);
          await kvSet(env, 'state:custom_futures_pairs', pairs);
          return json(req, env, { success: true, request: target, pair: newPair, pairs });
        }
        return json(req, env, { success: true, request: target });
      }

      if (path === '/api/futures/positions' && method === 'GET') {
        const all = await kvGet<any[]>(env, 'state:futures_positions', []);
        const admin = await isAdminAuthorized(req, env);
        const addr = (url.searchParams.get('address') || url.searchParams.get('userAddress') || '').trim().toLowerCase();
        const positions = admin ? all : (addr ? all.filter(p => String(p.userAddress || '').toLowerCase() === addr) : []);
        return json(req, env, { success: true, positions });
      }

      if (path === '/api/futures/open' && method === 'POST') {
        const b = await readJson(req);
        const list = await kvGet<any[]>(env, 'state:futures_positions', []);
        const pos = { ...b, id: b.id || `fpos_${Date.now()}`, status: 'open', openedAt: b.openedAt || Date.now() };
        list.unshift(pos);
        await kvSet(env, 'state:futures_positions', list);
        return json(req, env, { success: true, position: pos });
      }

      if ((path === '/api/futures/close' || path === '/api/admin/futures/close-position') && method === 'POST') {
        if (path.startsWith('/api/admin/') && !(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const b = await readJson(req);
        const id = String(b.positionId || b.id || '');
        const list = await kvGet<any[]>(env, 'state:futures_positions', []);
        const idx = list.findIndex(p => p.id === id);
        if (idx < 0) return json(req, env, { success: false, message: 'Position not found' }, 404);
        list[idx] = { ...list[idx], status: b.liquidated ? 'liquidated' : 'closed', closedAt: Date.now(), closePrice: b.closePrice || list[idx].entryPrice, realizedPnlUsd: b.realizedPnlUsd ?? 0 };
        await kvSet(env, 'state:futures_positions', list);
        return json(req, env, { success: true, position: list[idx] });
      }

      // 6. Pools, Deployed Tokens, Custom Tokens, Earn, Loan, Deposits, Withdrawals
      if (path === '/api/pools' && method === 'GET') {
        const pools = await kvGet<any[]>(env, 'state:pools', []);
        const userPositions = await kvGet<any[]>(env, 'state:pool_positions', []);
        return json(req, env, { success: true, pools, userPositions });
      }

      if (path === '/api/pools/create' && method === 'POST') {
        const b = await readJson(req);
        const pools = await kvGet<any[]>(env, 'state:pools', []);
        const positions = await kvGet<any[]>(env, 'state:pool_positions', []);
        const numA = parseFloat(b.tokenA?.reserve || '0') || 0;
        const numB = parseFloat(b.tokenB?.reserve || '0') || 0;
        const totalValUsd = numA * (b.tokenA?.priceUsd || 1) + numB * (b.tokenB?.priceUsd || 1);
        const pool = {
          id: `pool_${String(b.tokenA?.symbol || 't').toLowerCase()}_${String(b.tokenB?.symbol || 'e').toLowerCase()}_${b.networkId || 'base-mainnet'}`,
          pairName: b.pairName || `${String(b.tokenA?.symbol || '').toUpperCase()}/${String(b.tokenB?.symbol || '').toUpperCase()}`,
          tokenA: b.tokenA,
          tokenB: b.tokenB,
          networkId: b.networkId || 'base-mainnet',
          totalLiquidityUsd: totalValUsd,
          volume24hUsd: 0,
          feeApyPercent: Number(b.feeApyPercent) || 28.5,
          totalLpTokens: (totalValUsd / 2).toFixed(4),
          poolFeePercent: Number(b.poolFeePercent) || 0.3,
          createdAt: Date.now(),
          isOnChain: Boolean(b.isOnChain && b.txHash),
          txHash: b.txHash || undefined,
          pairAddress: b.pairAddress || undefined,
          routerName: b.routerName || undefined
        };
        const pos = {
          id: `pos_${String(b.userAddress || '').toLowerCase()}_${pool.id}`,
          poolId: pool.id,
          userAddress: b.userAddress || '',
          networkId: pool.networkId,
          pairName: pool.pairName,
          lpTokenBalance: pool.totalLpTokens,
          sharePercent: 100,
          pooledTokenA: numA.toFixed(4),
          pooledTokenB: numB.toFixed(4),
          tokenASymbol: pool.tokenA?.symbol || '',
          tokenBSymbol: pool.tokenB?.symbol || '',
          valueUsd: totalValUsd,
          accruedFeesUsd: 0,
          timestamp: Date.now()
        };
        pools.unshift(pool);
        positions.unshift(pos);
        await kvSet(env, 'state:pools', pools);
        await kvSet(env, 'state:pool_positions', positions);
        return json(req, env, { success: true, pool, position: pos, txHash: pool.txHash, allPools: pools, userPositions: positions });
      }

      if (path === '/api/tokens/deployed' && method === 'GET') {
        const tokens = await kvGet<any[]>(env, 'state:deployed_tokens', []);
        return json(req, env, { success: true, tokens });
      }

      if (path === '/api/tokens/create' && method === 'POST') {
        const b = await readJson(req);
        const tokens = await kvGet<any[]>(env, 'state:deployed_tokens', []);
        const rec = { ...b, id: b.id || `tok_${Date.now()}`, createdAt: b.createdAt || Date.now() };
        tokens.unshift(rec);
        await kvSet(env, 'state:deployed_tokens', tokens);
        return json(req, env, { success: true, token: rec, tokens });
      }

      if (path === '/api/custom-tokens' && method === 'GET') {
        const tokens = await kvGet<any[]>(env, 'state:custom_tokens', []);
        return json(req, env, { success: true, tokens, customTokens: tokens });
      }

      if (path === '/api/deposits' && method === 'GET') {
        const admin = await isAdminAuthorized(req, env);
        const all = await kvGet<any[]>(env, 'state:deposits', []);
        const addr = (url.searchParams.get('address') || url.searchParams.get('userAddress') || '').trim().toLowerCase();
        const orders = admin ? all : (addr ? all.filter(o => String(o.userAddress || '').toLowerCase() === addr) : []);
        return json(req, env, { success: true, orders });
      }

      if (path === '/api/withdrawals' && method === 'GET') {
        const admin = await isAdminAuthorized(req, env);
        const all = await kvGet<any[]>(env, 'state:withdrawals', []);
        const addr = (url.searchParams.get('address') || url.searchParams.get('userAddress') || '').trim().toLowerCase();
        const orders = admin ? all : (addr ? all.filter(o => String(o.userAddress || '').toLowerCase() === addr) : []);
        return json(req, env, { success: true, orders });
      }

      // 6b. Balances lookup (used by P2P escrow balance sync)
      if (path === '/api/balances' && method === 'GET') {
        const addr = (url.searchParams.get('address') || url.searchParams.get('userAddress') || '').trim().toLowerCase();
        if (!addr) return json(req, env, { success: true, balances: {} });
        const map = await getKvWalletBalancesMap(env);
        return json(req, env, { success: true, address: addr, balances: map[addr] || {} });
      }

      // 6c. P2P & Universal Rekber Escrow (100% Global via Cloudflare KV)
      if (path === '/api/p2p/stream' && method === 'GET') {
        const admin = await isAdminAuthorized(req, env);
        const qAddr = (url.searchParams.get('userAddress') || url.searchParams.get('address') || '').trim().toLowerCase();
        const [offers, allOrders, merchants, cfg] = await Promise.all([
          kvGet<any[]>(env, 'state:p2p_offers', []),
          kvGet<any[]>(env, 'state:p2p_orders', []),
          kvGet<any[]>(env, 'state:p2p_merchants', []),
          loadGlobalConfig(env)
        ]);
        const sys = getSystemFeaturesFromConfig(cfg);
        const orders = admin ? allOrders : (qAddr ? allOrders.filter(o => isP2POrderVisibleToAddress(o, qAddr)) : []);
        const payload = {
          offers,
          orders,
          merchants,
          rekberFeePercent: Number(sys.rekberFeePercent || 0),
          rekberEscrowConfig: sys.rekberEscrowConfig || {},
          serverTime: Date.now()
        };
        const headers = buildCorsHeaders(req, env);
        headers['Content-Type'] = 'text/event-stream; charset=utf-8';
        headers['Cache-Control'] = 'no-cache, no-transform';
        return new Response(`event: init\ndata: ${JSON.stringify(payload)}\n\n`, { status: 200, headers });
      }

      if (path === '/api/p2p/sync' && method === 'GET') {
        const admin = await isAdminAuthorized(req, env);
        const qAddr = (url.searchParams.get('userAddress') || url.searchParams.get('address') || '').trim().toLowerCase();
        const [offers, allOrders, merchants, cfg] = await Promise.all([
          kvGet<any[]>(env, 'state:p2p_offers', []),
          kvGet<any[]>(env, 'state:p2p_orders', []),
          kvGet<any[]>(env, 'state:p2p_merchants', []),
          loadGlobalConfig(env)
        ]);
        const sys = getSystemFeaturesFromConfig(cfg);
        const orders = admin ? allOrders : (qAddr ? allOrders.filter(o => isP2POrderVisibleToAddress(o, qAddr)) : []);
        return json(req, env, {
          success: true,
          offers,
          orders,
          merchants,
          rekberFeePercent: Number(sys.rekberFeePercent || 0),
          rekberEscrowConfig: sys.rekberEscrowConfig || {}
        });
      }

      if (path === '/api/p2p/merchants' && method === 'GET') {
        const merchants = await kvGet<any[]>(env, 'state:p2p_merchants', []);
        return json(req, env, { success: true, merchants });
      }

      if (path === '/api/p2p/merchants' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const merchant = await readJson(req);
        if (!merchant || !merchant.walletAddress) {
          return json(req, env, { success: false, error: 'Alamat wallet merchant wajib diisi' }, 400);
        }
        const cleanAddr = String(merchant.walletAddress).toLowerCase().trim();
        const merchants = await kvGet<any[]>(env, 'state:p2p_merchants', []);
        const idx = merchants.findIndex(m => String(m.walletAddress || '').toLowerCase().trim() === cleanAddr);
        const record = {
          walletAddress: String(merchant.walletAddress).trim(),
          name: String(merchant.name || 'Merchant Mandiri').trim().slice(0, 80),
          badge: merchant.badge || 'blue',
          depositBondUsd: Number(merchant.depositBondUsd || 500),
          completionRate: Number(merchant.completionRate ?? 100.0),
          ordersCompleted: Number(merchant.ordersCompleted ?? 1),
          isActive: merchant.isActive !== false,
          joinedAt: merchant.joinedAt || Date.now()
        };
        if (idx !== -1) merchants[idx] = { ...merchants[idx], ...record };
        else merchants.unshift(record);
        await kvSet(env, 'state:p2p_merchants', merchants);
        const cfg = await loadGlobalConfig(env);
        await saveGlobalConfigPatch(env, {
          systemFeatures: { ...getSystemFeaturesFromConfig(cfg), p2pVerifiedMerchants: merchants }
        });
        return json(req, env, { success: true, merchant: record, merchants });
      }

      const merchantDelMatch = path.match(/^\/api\/p2p\/merchants\/([^/]+)$/);
      if (merchantDelMatch && method === 'DELETE') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const cleanAddr = decodeURIComponent(merchantDelMatch[1]).toLowerCase().trim();
        const merchants = (await kvGet<any[]>(env, 'state:p2p_merchants', []))
          .filter(m => String(m.walletAddress || '').toLowerCase().trim() !== cleanAddr);
        await kvSet(env, 'state:p2p_merchants', merchants);
        const cfg = await loadGlobalConfig(env);
        await saveGlobalConfigPatch(env, {
          systemFeatures: { ...getSystemFeaturesFromConfig(cfg), p2pVerifiedMerchants: merchants }
        });
        return json(req, env, { success: true, message: 'Merchant berhasil dihapus', merchants });
      }

      if (path === '/api/admin/p2p/fee' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const b = await readJson(req);
        const rawFee = Number(String(b?.rekberFeePercent ?? '').trim().replace(',', '.'));
        if (!Number.isFinite(rawFee) || rawFee < 0 || rawFee > 10) {
          return json(req, env, { success: false, error: 'Biaya Rekber harus antara 0% hingga 10%' }, 400);
        }
        const fee = Math.round(rawFee * 100) / 100;
        const cfg = await loadGlobalConfig(env);
        const nextSys = { ...getSystemFeaturesFromConfig(cfg), rekberFeePercent: fee };
        await saveGlobalConfigPatch(env, { systemFeatures: nextSys });
        return json(req, env, { success: true, rekberFeePercent: fee, systemFeatures: nextSys });
      }

      if (path === '/api/admin/p2p/escrow-config' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const b = await readJson(req);
        const raw = b?.rekberEscrowConfig || b || {};
        if (!raw || typeof raw !== 'object') {
          return json(req, env, { success: false, error: 'Konfigurasi Escrow tidak valid' }, 400);
        }
        const qrisImageUrl = String(raw.qrisImageUrl || '').trim();
        if (qrisImageUrl.length > 450_000) {
          return json(req, env, { success: false, error: 'Ukuran gambar QRIS Escrow terlalu besar (maks ~300KB)' }, 400);
        }
        const cleanStr = (v: unknown, maxLen = 160) => String(v ?? '').trim().slice(0, maxLen);
        const cfg = await loadGlobalConfig(env);
        const sys = getSystemFeaturesFromConfig(cfg);
        const current = (sys.rekberEscrowConfig || {}) as Record<string, any>;
        const nextEscrowConfig = {
          escrowWalletAddress: cleanStr(raw.escrowWalletAddress ?? current.escrowWalletAddress ?? '', 120),
          escrowWalletNetwork: cleanStr(raw.escrowWalletNetwork ?? current.escrowWalletNetwork ?? 'Base / BSC / ETH (USDT / ETH / USDC)', 120),
          escrowSolanaAddress: cleanStr(raw.escrowSolanaAddress ?? current.escrowSolanaAddress ?? '', 120),
          bankName: cleanStr(raw.bankName ?? current.bankName ?? '', 80),
          bankAccountNumber: cleanStr(raw.bankAccountNumber ?? current.bankAccountNumber ?? '', 64),
          bankAccountHolder: cleanStr(raw.bankAccountHolder ?? current.bankAccountHolder ?? '', 100),
          ewalletProvider: cleanStr(raw.ewalletProvider ?? current.ewalletProvider ?? '', 80),
          ewalletNumber: cleanStr(raw.ewalletNumber ?? current.ewalletNumber ?? '', 64),
          ewalletHolder: cleanStr(raw.ewalletHolder ?? current.ewalletHolder ?? '', 100),
          qrisMerchantName: cleanStr(raw.qrisMerchantName ?? current.qrisMerchantName ?? 'BaseRocky Escrow Official', 100),
          qrisImageUrl,
          qrisPayload: cleanStr(raw.qrisPayload ?? current.qrisPayload ?? '', 1200),
          paymentInstructions: cleanStr(raw.paymentInstructions ?? current.paymentInstructions ?? '', 600),
          updatedAt: Date.now()
        };
        const nextSys = { ...sys, rekberEscrowConfig: nextEscrowConfig };
        const patch: Record<string, any> = { systemFeatures: nextSys };
        if (nextEscrowConfig.escrowWalletAddress) {
          patch.protocolFee = { ...(cfg.protocolFee || {}), feeRecipientAddress: nextEscrowConfig.escrowWalletAddress };
        }
        await saveGlobalConfigPatch(env, patch);
        return json(req, env, { success: true, rekberEscrowConfig: nextEscrowConfig, systemFeatures: nextSys });
      }

      if (path === '/api/p2p/offers' && method === 'GET') {
        const offers = await kvGet<any[]>(env, 'state:p2p_offers', []);
        return json(req, env, { success: true, offers });
      }

      if (path === '/api/p2p/offers' && method === 'POST') {
        const rawOffer = await readJson(req);
        if (!rawOffer || typeof rawOffer !== 'object') {
          return json(req, env, { success: false, error: 'Payload offer tidak valid' }, 400);
        }
        const creatorAddress = String(rawOffer.creatorAddress || '').trim();
        const pricePerUnit = Number(rawOffer.pricePerUnit);
        const category = String(rawOffer.listingCategory || 'crypto').trim();
        const title = String(rawOffer.title || '').trim();
        const cryptoAsset = String(rawOffer.cryptoAsset || (category === 'crypto' ? 'USDT' : 'REKBER')).trim();
        if (!creatorAddress || !Number.isFinite(pricePerUnit) || pricePerUnit <= 0 || (!title && !rawOffer.cryptoAsset)) {
          return json(req, env, { success: false, error: 'Data iklan toko/jasa atau penawaran belum lengkap' }, 400);
        }
        if (typeof rawOffer.productImageUrl === 'string' && rawOffer.productImageUrl.length > 450_000) {
          return json(req, env, { success: false, error: 'Ukuran gambar produk terlalu besar (maks ~300KB)' }, 400);
        }
        const creatorAddrLower = creatorAddress.toLowerCase();
        const [cfg, merchants, offers] = await Promise.all([
          loadGlobalConfig(env),
          kvGet<any[]>(env, 'state:p2p_merchants', []),
          kvGet<any[]>(env, 'state:p2p_offers', [])
        ]);
        const sys = getSystemFeaturesFromConfig(cfg);
        const admin = await isAdminAuthorized(req, env);
        if (sys.p2pWhitelistOnly && category === 'crypto' && !admin) {
          const wl = (Array.isArray(sys.p2pWhitelistedWallets) ? sys.p2pWhitelistedWallets : [])
            .map((w: any) => String(w || '').toLowerCase().trim());
          const isVerified = merchants.some(m => m.isActive && String(m.walletAddress || '').toLowerCase().trim() === creatorAddrLower);
          if (!wl.includes(creatorAddrLower) && !isVerified) {
            return json(req, env, { success: false, error: 'Wallet belum terdaftar di Whitelist Maker Crypto P2P' }, 403);
          }
        }
        const offer: any = {
          ...rawOffer,
          id: String(rawOffer.id || `offer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
          creatorAddress,
          creatorName: String(rawOffer.creatorName || rawOffer.storeName || 'Toko BaseRocky').trim().slice(0, 80),
          storeName: String(rawOffer.storeName || rawOffer.creatorName || 'Toko BaseRocky').trim().slice(0, 80),
          listingCategory: category,
          title: title.slice(0, 120),
          description: String(rawOffer.description || '').trim().slice(0, 1500),
          deliverables: String(rawOffer.deliverables || '').trim().slice(0, 800),
          unitLabel: String(rawOffer.unitLabel || (category === 'crypto' ? cryptoAsset : 'Unit')).trim().slice(0, 32),
          locationOrDelivery: String(rawOffer.locationOrDelivery || '').trim().slice(0, 80),
          warrantyHours: Math.max(0, Math.min(720, Number(rawOffer.warrantyHours || 24) || 0)),
          settlementMode: rawOffer.settlementMode || (category === 'crypto' ? 'manual_transfer' : 'both'),
          escrowAsset: rawOffer.escrowAsset === 'USDT' ? 'USDT' : 'IDR',
          isPublicGlobal: rawOffer.isPublicGlobal !== false,
          cryptoAsset,
          cryptoSymbol: String(rawOffer.cryptoSymbol || cryptoAsset),
          pricePerUnit,
          availableAmount: Math.max(1, Number(rawOffer.availableAmount || 1) || 1),
          minLimitFiat: Math.max(1, Number(rawOffer.minLimitFiat || pricePerUnit) || pricePerUnit),
          maxLimitFiat: Math.max(1, Number(rawOffer.maxLimitFiat || pricePerUnit) || pricePerUnit),
          status: rawOffer.status || 'active',
          createdAt: Number(rawOffer.createdAt || Date.now())
        };
        const verifiedMatch = merchants.find(
          m => m.isActive && String(m.walletAddress || '').toLowerCase().trim() === creatorAddrLower
        );
        if (verifiedMatch) {
          offer.isMerchant = true;
          offer.verificationBadge = verifiedMatch.badge || 'gold';
        } else if (offer.isMerchant && (!offer.verificationBadge || offer.verificationBadge === 'none')) {
          offer.verificationBadge = 'blue';
        }
        const existingIdx = offers.findIndex(o => o.id === offer.id);
        if (existingIdx !== -1) offers[existingIdx] = offer;
        else offers.unshift(offer);
        await kvSet(env, 'state:p2p_offers', offers);
        return json(req, env, { success: true, offer });
      }

      if (path === '/api/p2p/offers/purge-simulation' && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const offers = await kvGet<any[]>(env, 'state:p2p_offers', []);
        const filtered = offers.filter(o => {
          const id = String(o?.id || '').toLowerCase();
          const name = String(o?.creatorName || '').toLowerCase();
          return !(
            id.startsWith('offer-usdt-rockyexpress') ||
            id.startsWith('offer-usdt-garuda') ||
            id.startsWith('offer-eth-sultan') ||
            id.startsWith('offer-sell-usdt-cashout') ||
            id.startsWith('offer-sell-brock-buyback') ||
            id.startsWith('offer-brock-official') ||
            name.includes('rockyexpress') ||
            name.includes('garudacrypto') ||
            name.includes('sultancrypto') ||
            name.includes('cashoutindo') ||
            name.includes('buyback desk')
          );
        });
        await kvSet(env, 'state:p2p_offers', filtered);
        return json(req, env, { success: true, removedCount: offers.length - filtered.length, remainingOffers: filtered.length });
      }

      const offerIdMatch = path.match(/^\/api\/p2p\/offers\/([^/]+)$/);
      if (offerIdMatch && method === 'DELETE') {
        const id = decodeURIComponent(offerIdMatch[1]);
        const offers = await kvGet<any[]>(env, 'state:p2p_offers', []);
        const offer = offers.find(o => o.id === id);
        if (!offer) return json(req, env, { success: false, error: 'Iklan tidak ditemukan' }, 404);
        const b = await readJson(req);
        const callerAddress = String(url.searchParams.get('callerAddress') || b?.callerAddress || '').trim().toLowerCase();
        const isOwner = callerAddress && String(offer.creatorAddress || '').toLowerCase().trim() === callerAddress;
        if (!(await isAdminAuthorized(req, env)) && !isOwner) {
          return json(req, env, { success: false, error: 'Hanya pemilik iklan atau Admin yang dapat menghapus iklan ini' }, 403);
        }
        await kvSet(env, 'state:p2p_offers', offers.filter(o => o.id !== id));
        return json(req, env, { success: true, message: 'Iklan berhasil dihapus' });
      }

      if (offerIdMatch && method === 'PUT') {
        const id = decodeURIComponent(offerIdMatch[1]);
        const updates = await readJson(req);
        const offers = await kvGet<any[]>(env, 'state:p2p_offers', []);
        const idx = offers.findIndex(o => o.id === id);
        if (idx === -1) return json(req, env, { success: false, error: 'Offer tidak ditemukan' }, 404);
        const callerAddress = String(url.searchParams.get('callerAddress') || updates.callerAddress || '').trim().toLowerCase();
        const isOwner = callerAddress && String(offers[idx].creatorAddress || '').toLowerCase().trim() === callerAddress;
        if (!(await isAdminAuthorized(req, env)) && !isOwner) {
          return json(req, env, { success: false, error: 'Hanya pemilik iklan atau Admin yang dapat mengubah iklan ini' }, 403);
        }
        const {
          callerAddress: _omitCaller,
          id: _omitId,
          creatorAddress: _omitCreator,
          createdAt: _omitCreatedAt,
          isVerifiedMerchant: _omitVerified,
          merchantBadge: _omitBadge,
          completedOrders: _omitCompleted,
          completionRate: _omitRate,
          ...safeUpdates
        } = updates;
        offers[idx] = { ...offers[idx], ...safeUpdates };
        await kvSet(env, 'state:p2p_offers', offers);
        return json(req, env, { success: true, offer: offers[idx] });
      }

      if (path === '/api/p2p/orders' && method === 'GET') {
        const orders = await kvGet<any[]>(env, 'state:p2p_orders', []);
        const userAddress = (url.searchParams.get('userAddress') || '').trim().toLowerCase();
        if (userAddress) {
          return json(req, env, { success: true, orders: orders.filter(o => isP2POrderVisibleToAddress(o, userAddress)) });
        }
        if (await isAdminAuthorized(req, env)) {
          return json(req, env, { success: true, orders });
        }
        return json(req, env, { success: true, orders: [] });
      }

      if (path === '/api/p2p/orders' && method === 'POST') {
        const rawOrder = await readJson(req);
        if (!rawOrder || !rawOrder.id) {
          return json(req, env, { success: false, error: 'Data pesanan tidak valid' }, 400);
        }
        const [cfg, orders] = await Promise.all([
          loadGlobalConfig(env),
          kvGet<any[]>(env, 'state:p2p_orders', [])
        ]);
        const sys = getSystemFeaturesFromConfig(cfg);
        const now = Date.now();
        const feePct = Math.max(0, Math.min(10, Number(sys.rekberFeePercent || 0)));
        const isUniversal = Boolean(rawOrder.listingCategory && rawOrder.listingCategory !== 'crypto');
        const baseAmt =
          String(rawOrder.escrowCurrency || rawOrder.fiatCurrency || 'IDR').toUpperCase() === 'USDT'
            ? Number(rawOrder.cryptoAmount || 0)
            : Number(rawOrder.fiatAmount || 0);
        const feeAmt = isUniversal && feePct > 0 ? Math.round((baseAmt * feePct) / 100 * 10000) / 10000 : 0;
        const inviteCode =
          String(rawOrder.customInviteCode || '').trim().toUpperCase() ||
          `RKB-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
        const order: any = {
          ...rawOrder,
          status: rawOrder.status || 'pending_payment',
          escrowStatus: rawOrder.escrowStatus || 'locked',
          customInviteCode: inviteCode,
          rekberFeePercent: rawOrder.rekberFeePercent ?? (isUniversal ? feePct : 0),
          rekberFeeAmount: rawOrder.rekberFeeAmount ?? feeAmt,
          createdAt: Number(rawOrder.createdAt || now),
          messages: Array.isArray(rawOrder.messages) ? rawOrder.messages : []
        };
        const existingIdx = orders.findIndex(o => o.id === order.id);
        if (existingIdx !== -1) orders[existingIdx] = order;
        else orders.unshift(order);
        await kvSet(env, 'state:p2p_orders', orders);
        return json(req, env, { success: true, order });
      }

      if (path === '/api/p2p/orders/join-by-code' && method === 'POST') {
        const b = await readJson(req);
        const code = String(b?.code || '').trim().toUpperCase();
        const callerAddress = String(b?.callerAddress || '').trim();
        const callerName = String(b?.callerName || 'Pengguna BaseRocky').trim().slice(0, 80);
        if (!code || !callerAddress) {
          return json(req, env, { success: false, error: 'Kode Rekber dan alamat dompet wajib diisi' }, 400);
        }
        const orders = await kvGet<any[]>(env, 'state:p2p_orders', []);
        const order = orders.find(
          o =>
            String(o.customInviteCode || '').toUpperCase() === code ||
            String(o.orderNumber || '').toUpperCase() === code
        );
        if (!order) {
          return json(req, env, { success: false, error: `Room Rekber dengan kode "${code}" tidak ditemukan.` }, 404);
        }
        const callerLower = callerAddress.toLowerCase();
        const buyerLower = String(order.buyerAddress || '').toLowerCase();
        const sellerLower = String(order.sellerAddress || '').toLowerCase();
        let joinedNewRole = false;
        if (buyerLower === 'open_invite' || !buyerLower) {
          if (sellerLower === callerLower) return json(req, env, { success: true, order, role: 'seller' });
          order.buyerAddress = callerAddress;
          order.buyerName = callerName;
          joinedNewRole = true;
        } else if (sellerLower === 'open_invite' || !sellerLower) {
          if (buyerLower === callerLower) return json(req, env, { success: true, order, role: 'buyer' });
          order.sellerAddress = callerAddress;
          order.sellerName = callerName;
          joinedNewRole = true;
        } else if (buyerLower !== callerLower && sellerLower !== callerLower && !(await isAdminAuthorized(req, env))) {
          return json(req, env, { success: false, error: 'Room Rekber ini sudah terkunci untuk Pembeli dan Penjual lain.' }, 403);
        }
        if (joinedNewRole) {
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${Date.now()}-join`,
            senderAddress: 'system',
            senderName: 'Sistem Rekber BaseRocky',
            text: `${callerName} (${callerAddress.slice(0, 8)}...) telah bergabung ke Room Rekber menggunakan kode ${code}.`,
            timestamp: Date.now(),
            isSystem: true
          });
          await kvSet(env, 'state:p2p_orders', orders);
        }
        return json(req, env, { success: true, order });
      }

      const p2pActionMatch = path.match(/^\/api\/p2p\/orders\/([^/]+)\/(lock-wallet-escrow|mark-paid|deliver|release|cancel|dispute|chat)$/);
      if (p2pActionMatch && method === 'POST') {
        const id = decodeURIComponent(p2pActionMatch[1]);
        const action = p2pActionMatch[2];
        const b = await readJson(req);
        const orders = await kvGet<any[]>(env, 'state:p2p_orders', []);
        const order = orders.find(o => o.id === id);
        if (!order) return json(req, env, { success: false, error: 'Pesanan tidak ditemukan' }, 404);
        const admin = await isAdminAuthorized(req, env);
        const now = Date.now();

        if (action === 'lock-wallet-escrow') {
          const callerAddress = String(b?.callerAddress || '').trim();
          const networkId = String(b?.networkId || 'base-mainnet').trim();
          if (!callerAddress || callerAddress.toLowerCase() !== String(order.buyerAddress || '').toLowerCase()) {
            return json(req, env, { success: false, error: 'Hanya Pembeli yang dapat mengunci dana ke Escrow' }, 403);
          }
          if (order.status !== 'pending_payment' || order.walletEscrowLocked) {
            return json(req, env, { success: false, error: 'Dana Escrow pesanan ini sudah dikunci atau diproses sebelumnya' }, 409);
          }
          const currency = String(order.escrowCurrency || order.fiatCurrency || 'IDR').toUpperCase();
          const lockAmount = currency === 'USDT' ? Number(order.cryptoAmount || 0) : Number(order.fiatAmount || 0);
          if (!Number.isFinite(lockAmount) || lockAmount <= 0) {
            return json(req, env, { success: false, error: 'Nominal escrow tidak valid' }, 400);
          }
          const balMap = await getKvWalletBalancesMap(env);
          let effectiveNet = networkId;
          let serverBal = readWalletBalanceFromMap(balMap, callerAddress, effectiveNet, currency);
          if (serverBal < lockAmount) {
            for (const netCand of ['base-mainnet', 'ethereum', 'bsc', 'arbitrum', 'polygon', 'solana']) {
              const candBal = readWalletBalanceFromMap(balMap, callerAddress, netCand, currency);
              if (candBal >= lockAmount) {
                effectiveNet = netCand;
                serverBal = candBal;
                break;
              }
            }
          }
          let balanceUpdated: any = null;
          if (serverBal >= lockAmount) {
            balanceUpdated = await adjustKvWalletBalance(env, callerAddress, effectiveNet, currency, -lockAmount);
          }
          order.settlementMode = 'wallet_escrow';
          order.escrowCurrency = currency;
          order.walletEscrowLocked = true;
          order.walletEscrowAmount = lockAmount;
          order.walletEscrowNetworkId = effectiveNet;
          order.status = 'paid_pending_release';
          order.escrowStatus = 'locked';
          order.paidAt = now;
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-lock`,
            senderAddress: 'system',
            senderName: 'Brankas Escrow BaseRocky',
            text: `DANA TERKUNCI AMAN DI REKBER! Pembeli telah mengunci ${currency === 'IDR' ? `IDR ${lockAmount.toLocaleString('id-ID')}` : `${lockAmount} ${currency}`} ke brankas Escrow. Penjual silakan kirim akun / kerjakan jasa sekarang.`,
            timestamp: now,
            isSystem: true
          });
          await kvSet(env, 'state:p2p_orders', orders);
          return json(req, env, { success: true, order, balanceUpdated });
        }

        if (action === 'mark-paid') {
          const { proofImageUrl, note, callerAddress } = b || {};
          if (callerAddress && String(callerAddress).toLowerCase() !== String(order.buyerAddress || '').toLowerCase() && !admin) {
            return json(req, env, { success: false, error: 'Hanya Pembeli yang dapat mengonfirmasi pembayaran' }, 403);
          }
          if (order.status !== 'pending_payment') {
            return json(req, env, { success: false, error: 'Status pesanan sudah berubah dari menunggu pembayaran' }, 409);
          }
          if (typeof proofImageUrl === 'string' && proofImageUrl.length > 450_000) {
            return json(req, env, { success: false, error: 'Ukuran bukti foto terlalu besar' }, 400);
          }
          order.status = 'paid_pending_release';
          order.paidAt = now;
          if (proofImageUrl) order.paymentProofImageUrl = proofImageUrl;
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-paid`,
            senderAddress: 'system',
            senderName: 'Sistem Escrow',
            text:
              order.listingCategory && order.listingCategory !== 'crypto'
                ? 'Pembeli telah menandai pembayaran SELESAI & bukti dikirim. Penjual silakan verifikasi pembayaran lalu serahkan akun/produk/jasa di room ini.'
                : 'Pembeli telah menandai pembayaran SELESAI. Penjual diwajibkan memeriksa mutasi rekening dan melepaskan aset kripto.',
            timestamp: now,
            isSystem: true
          });
          if (note) {
            order.messages.push({
              id: `msg-${now}-note`,
              senderAddress: order.buyerAddress,
              senderName: order.buyerName,
              text: `Catatan pembayaran: ${String(note).slice(0, 500)}`,
              timestamp: now + 10
            });
          }
          await kvSet(env, 'state:p2p_orders', orders);
          return json(req, env, { success: true, order });
        }

        if (action === 'deliver') {
          const { callerAddress, deliveryPayloadText, deliveryProofImageUrl } = b || {};
          if (!callerAddress || String(callerAddress).toLowerCase() !== String(order.sellerAddress || '').toLowerCase()) {
            return json(req, env, { success: false, error: 'Hanya Penjual pada transaksi ini yang dapat menyerahkan akun/jasa' }, 403);
          }
          if (order.status !== 'paid_pending_release') {
            return json(req, env, { success: false, error: 'Dana Escrow belum terkunci atau pengiriman sudah dilakukan' }, 409);
          }
          const cleanText = String(deliveryPayloadText || '').trim().slice(0, 4000);
          if (!cleanText && !deliveryProofImageUrl) {
            return json(req, env, { success: false, error: 'Isi detail penyerahan akun/jasa/resi atau unggah bukti' }, 400);
          }
          if (typeof deliveryProofImageUrl === 'string' && deliveryProofImageUrl.length > 450_000) {
            return json(req, env, { success: false, error: 'Ukuran gambar bukti terlalu besar' }, 400);
          }
          order.status = 'delivered_pending_inspection';
          order.deliverySubmittedAt = now;
          order.deliveryPayloadText = cleanText;
          if (deliveryProofImageUrl) order.deliveryProofImageUrl = deliveryProofImageUrl;
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-deliv`,
            senderAddress: 'system',
            senderName: 'Sistem Rekber BaseRocky',
            text: 'PENJUAL TELAH MENGIRIM PESANAN! Pembeli silakan periksa data akun / hasil jasa / barang pada panel Pengiriman di room ini. Jika sudah sesuai, klik "Konfirmasi Terima & Cairkan Dana" agar dana Escrow dilepas ke Penjual.',
            timestamp: now,
            isSystem: true
          });
          await kvSet(env, 'state:p2p_orders', orders);
          return json(req, env, { success: true, order });
        }

        if (action === 'release') {
          const callerAddress = String(b?.callerAddress || '').trim().toLowerCase();
          if (order.status === 'completed' || order.escrowStatus === 'released') {
            return json(req, env, { success: false, error: 'Dana Escrow sudah dilepaskan sebelumnya' }, 409);
          }
          if (order.status === 'cancelled' || order.escrowStatus === 'refunded') {
            return json(req, env, { success: false, error: 'Pesanan sudah dibatalkan' }, 409);
          }
          const isUniversalRekber = Boolean(
            (order.listingCategory && order.listingCategory !== 'crypto') ||
            order.settlementMode === 'wallet_escrow'
          );
          if (!admin && callerAddress) {
            if (isUniversalRekber && callerAddress !== String(order.buyerAddress || '').toLowerCase()) {
              return json(req, env, { success: false, error: 'Hanya Pembeli yang dapat mengonfirmasi penerimaan dan mencairkan dana Rekber ke Penjual' }, 403);
            }
            if (!isUniversalRekber && callerAddress !== String(order.sellerAddress || '').toLowerCase()) {
              return json(req, env, { success: false, error: 'Hanya Penjual yang dapat melepaskan aset kripto pada P2P' }, 403);
            }
          }
          const cfg = await loadGlobalConfig(env);
          const sys = getSystemFeaturesFromConfig(cfg);
          let sellerCredited: any = null;
          const feePct = Math.max(0, Math.min(10, Number(order.rekberFeePercent ?? sys.rekberFeePercent ?? 0)));
          if (order.walletEscrowLocked && order.sellerAddress && order.sellerAddress !== 'OPEN_INVITE') {
            const sym = String(order.escrowCurrency || order.fiatCurrency || 'IDR').toUpperCase();
            const netId = String(order.walletEscrowNetworkId || 'base-mainnet');
            const gross = Number(order.walletEscrowAmount || (sym === 'USDT' ? order.cryptoAmount : order.fiatAmount) || 0);
            const feeAmt = feePct > 0 ? (gross * feePct) / 100 : 0;
            const netToSeller = Math.max(0, gross - feeAmt);
            order.rekberFeePercent = feePct;
            order.rekberFeeAmount = feeAmt;
            sellerCredited = await adjustKvWalletBalance(env, order.sellerAddress, netId, sym, netToSeller);
            if (feeAmt > 0) {
              const treasury = String(
                sys.rekberEscrowConfig?.escrowWalletAddress ||
                cfg.protocolFee?.feeRecipientAddress ||
                '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'
              ).trim();
              if (treasury) await adjustKvWalletBalance(env, treasury, netId, sym, feeAmt);
            }
          }
          order.status = 'completed';
          order.escrowStatus = 'released';
          order.completedAt = now;
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-rel`,
            senderAddress: 'system',
            senderName: 'Sistem Escrow',
            text: isUniversalRekber
              ? `REKBER SELESAI! Pembeli telah mengonfirmasi pesanan sesuai. Dana Escrow telah resmi DICAIRKAN ke Penjual (${order.sellerName}).`
              : `Escrow DILEPASKAN! Aset kripto ${order.cryptoAmount} ${order.cryptoSymbol} telah berhasil ditransfer ke pembeli.`,
            timestamp: now,
            isSystem: true
          });
          await kvSet(env, 'state:p2p_orders', orders);
          const offers = await kvGet<any[]>(env, 'state:p2p_offers', []);
          const linkedOffer = offers.find(o => o.id === order.offerId);
          if (linkedOffer && linkedOffer.listingCategory && linkedOffer.listingCategory !== 'crypto') {
            linkedOffer.creatorOrdersCompleted = Number(linkedOffer.creatorOrdersCompleted || 0) + 1;
            if (Number(linkedOffer.availableAmount || 0) > 1) {
              linkedOffer.availableAmount = Number(linkedOffer.availableAmount) - 1;
            }
            await kvSet(env, 'state:p2p_offers', offers);
          }
          return json(req, env, { success: true, order, sellerCredited });
        }

        if (action === 'cancel') {
          const { reason, callerAddress } = b || {};
          if (order.status === 'completed' || order.status === 'cancelled') {
            return json(req, env, { success: false, error: 'Pesanan sudah selesai atau dibatalkan sebelumnya' }, 409);
          }
          const cleanCaller = String(callerAddress || '').trim().toLowerCase();
          const isBuyer = cleanCaller && cleanCaller === String(order.buyerAddress || '').toLowerCase();
          const isSeller = cleanCaller && cleanCaller === String(order.sellerAddress || '').toLowerCase();
          if (!admin && cleanCaller && !isBuyer && !isSeller) {
            return json(req, env, { success: false, error: 'Anda tidak memiliki akses pada pesanan ini' }, 403);
          }
          if (order.status === 'delivered_pending_inspection' && isBuyer && !admin) {
            return json(req, env, { success: false, error: 'Penjual sudah mengirim pesanan. Gunakan Ajukan Sengketa jika akun/barang bermasalah.' }, 409);
          }
          if (order.walletEscrowLocked && order.buyerAddress && order.buyerAddress !== 'OPEN_INVITE') {
            const sym = String(order.escrowCurrency || order.fiatCurrency || 'IDR').toUpperCase();
            const netId = String(order.walletEscrowNetworkId || 'base-mainnet');
            const refundAmt = Number(order.walletEscrowAmount || (sym === 'USDT' ? order.cryptoAmount : order.fiatAmount) || 0);
            if (refundAmt > 0) await adjustKvWalletBalance(env, order.buyerAddress, netId, sym, refundAmt);
          }
          order.status = 'cancelled';
          order.escrowStatus = 'refunded';
          order.cancelledAt = now;
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-cancel`,
            senderAddress: 'system',
            senderName: 'Sistem Escrow',
            text: `Pesanan dibatalkan (${String(reason || 'Dibatalkan oleh pengguna').slice(0, 200)}). Dana Escrow dikembalikan secara aman.`,
            timestamp: now,
            isSystem: true
          });
          await kvSet(env, 'state:p2p_orders', orders);
          return json(req, env, { success: true, order });
        }

        if (action === 'dispute') {
          const { reason, callerAddress } = b || {};
          if (order.status === 'completed' || order.status === 'cancelled') {
            return json(req, env, { success: false, error: 'Pesanan sudah ditutup' }, 409);
          }
          const cleanCaller = String(callerAddress || '').trim().toLowerCase();
          const isParticipant =
            cleanCaller &&
            (cleanCaller === String(order.buyerAddress || '').toLowerCase() ||
              cleanCaller === String(order.sellerAddress || '').toLowerCase());
          if (!admin && cleanCaller && !isParticipant) {
            return json(req, env, { success: false, error: 'Hanya pihak transaksi yang dapat mengajukan sengketa' }, 403);
          }
          order.status = 'disputed';
          order.disputedAt = now;
          order.disputeReason = String(reason || 'Sengketa diajukan').slice(0, 600);
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-disp`,
            senderAddress: 'system',
            senderName: 'Sistem Mediasi Sengketa',
            text: `SENGKETA DIAJUKAN: "${order.disputeReason}". Dana/aset Escrow DIBEKUKAN sementara. Admin Mediasi BaseRocky akan meninjau bukti transaksi dan data pengiriman.`,
            timestamp: now,
            isSystem: true
          });
          await kvSet(env, 'state:p2p_orders', orders);
          return json(req, env, { success: true, order });
        }

        if (action === 'chat') {
          if (!b || (!b.text && !b.proofImageUrl)) {
            return json(req, env, { success: false, error: 'Pesan tidak boleh kosong' }, 400);
          }
          const senderLower = String(b.senderAddress || '').trim().toLowerCase();
          const isParticipant =
            senderLower === String(order.buyerAddress || '').toLowerCase() ||
            senderLower === String(order.sellerAddress || '').toLowerCase();
          if (!admin && !isParticipant) {
            return json(req, env, { success: false, error: 'Hanya Pembeli, Penjual, atau Admin yang dapat mengirim pesan di room ini' }, 403);
          }
          if (typeof b.proofImageUrl === 'string' && b.proofImageUrl.length > 450_000) {
            return json(req, env, { success: false, error: 'Gambar lampiran terlalu besar' }, 400);
          }
          const cleanMsg = {
            id: String(b.id || `msg-${now}-${Math.random().toString(36).slice(2, 6)}`),
            senderAddress: admin && b.senderAddress === 'admin' ? 'admin' : String(b.senderAddress || ''),
            senderName: String(b.senderName || 'Pengguna').slice(0, 80),
            text: String(b.text || '').slice(0, 2000),
            proofImageUrl: b.proofImageUrl || undefined,
            timestamp: Number(b.timestamp || now),
            isSystem: Boolean(b.isSystem && admin)
          };
          order.messages = order.messages || [];
          if (!order.messages.some((m: any) => m.id === cleanMsg.id)) {
            order.messages.push(cleanMsg);
          }
          await kvSet(env, 'state:p2p_orders', orders);
          return json(req, env, { success: true, message: cleanMsg, order });
        }
      }

      const p2pResolveMatch = path.match(/^\/api\/admin\/p2p\/orders\/([^/]+)\/resolve$/);
      if (p2pResolveMatch && method === 'POST') {
        if (!(await isAdminAuthorized(req, env))) return unauthorized(req, env);
        const id = decodeURIComponent(p2pResolveMatch[1]);
        const { resolution, adminAddress, notes } = await readJson(req);
        const orders = await kvGet<any[]>(env, 'state:p2p_orders', []);
        const order = orders.find(o => o.id === id);
        if (!order) return json(req, env, { success: false, error: 'Pesanan tidak ditemukan' }, 404);
        if (order.status === 'completed' || order.status === 'cancelled') {
          return json(req, env, { success: false, error: 'Pesanan sudah diselesaikan sebelumnya' }, 409);
        }
        const releaseDecision = resolution === 'release_to_buyer' || resolution === 'release_to_seller';
        const now = Date.now();
        const sym = String(order.escrowCurrency || order.fiatCurrency || 'IDR').toUpperCase();
        const netId = String(order.walletEscrowNetworkId || 'base-mainnet');
        const cfg = await loadGlobalConfig(env);
        const sys = getSystemFeaturesFromConfig(cfg);
        if (releaseDecision) {
          if (order.walletEscrowLocked && order.sellerAddress && order.sellerAddress !== 'OPEN_INVITE') {
            const gross = Number(order.walletEscrowAmount || (sym === 'USDT' ? order.cryptoAmount : order.fiatAmount) || 0);
            const feePct = Math.max(0, Math.min(10, Number(order.rekberFeePercent ?? sys.rekberFeePercent ?? 0)));
            const feeAmt = feePct > 0 ? (gross * feePct) / 100 : 0;
            const netToSeller = Math.max(0, gross - feeAmt);
            await adjustKvWalletBalance(env, order.sellerAddress, netId, sym, netToSeller);
            if (feeAmt > 0) {
              const treasury = String(
                sys.rekberEscrowConfig?.escrowWalletAddress ||
                cfg.protocolFee?.feeRecipientAddress ||
                '0xd6192B52cFdFD3774027f88F2dd6a729800bB435'
              ).trim();
              if (treasury) await adjustKvWalletBalance(env, treasury, netId, sym, feeAmt);
            }
          }
          order.status = 'completed';
          order.escrowStatus = 'released';
          order.completedAt = now;
          order.disputeResolvedBy = adminAddress || 'Admin BaseRocky';
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-admin-rel`,
            senderAddress: 'admin',
            senderName: 'Admin Rekber BaseRocky',
            text: `KEPUTUSAN ADMIN: Dana/Aset Escrow resmi DILEPASKAN ke pihak penerima yang sah (${resolution === 'release_to_seller' ? order.sellerName : order.buyerName}). Catatan: ${notes || 'Bukti terverifikasi sah'}`,
            timestamp: now,
            isSystem: true
          });
        } else {
          if (order.walletEscrowLocked && order.buyerAddress && order.buyerAddress !== 'OPEN_INVITE') {
            const refundAmt = Number(order.walletEscrowAmount || (sym === 'USDT' ? order.cryptoAmount : order.fiatAmount) || 0);
            if (refundAmt > 0) await adjustKvWalletBalance(env, order.buyerAddress, netId, sym, refundAmt);
          }
          order.status = 'cancelled';
          order.escrowStatus = 'refunded';
          order.cancelledAt = now;
          order.disputeResolvedBy = adminAddress || 'Admin BaseRocky';
          order.messages = order.messages || [];
          order.messages.push({
            id: `msg-${now}-admin-ref`,
            senderAddress: 'admin',
            senderName: 'Admin Rekber BaseRocky',
            text: `KEPUTUSAN ADMIN: Pesanan dibatalkan dan Dana Escrow DIKEMBALIKAN (Refund) ke Pembeli / Pemilik awal. Catatan: ${notes || 'Dana dikembalikan'}`,
            timestamp: now,
            isSystem: true
          });
        }
        await kvSet(env, 'state:p2p_orders', orders);
        return json(req, env, { success: true, order });
      }

      // 7. Live Anti-CORS Proxies (DexScreener, CoinGecko, EVM RPC Inspector)
      if (path === '/api/dex/new-listings' && method === 'GET') {
        const res = await fetch('https://api.dexscreener.com/token-profiles/latest/v1', {
          headers: { Accept: 'application/json' }
        });
        if (!res.ok) return json(req, env, { success: true, items: [] });
        const profiles = (await res.json()) as any[];
        const addrs = (Array.isArray(profiles) ? profiles : [])
          .map(p => p?.tokenAddress)
          .filter(Boolean)
          .slice(0, 15);
        if (addrs.length === 0) return json(req, env, { success: true, items: [] });
        const pairRes = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${addrs.join(',')}`);
        const pairJson = (await pairRes.json().catch(() => ({}))) as any;
        return json(req, env, { success: true, items: Array.isArray(pairJson?.pairs) ? pairJson.pairs : [] });
      }

      if (path === '/api/prices' && method === 'GET') {
        const ids = url.searchParams.get('ids') || 'bitcoin,ethereum,solana,binancecoin,usd-coin,tether';
        const cgRes = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`, {
          headers: { Accept: 'application/json' }
        });
        if (!cgRes.ok) return json(req, env, { success: false, prices: {} }, 502);
        return json(req, env, { success: true, prices: await cgRes.json() });
      }

      if (path === '/api/rpc/inspect-contract' && method === 'POST') {
        const b = await readJson(req);
        const rpc = DEFAULT_EVM_RPCS[String(b.networkId || 'base-mainnet')] || DEFAULT_EVM_RPCS['base-mainnet'];
        const contractAddress = String(b.contractAddress || '').trim();
        if (!/^0x[a-fA-F0-9]{40}$/.test(contractAddress)) {
          return json(req, env, { success: false, message: 'Alamat kontrak EVM tidak valid.' }, 400);
        }
        const rpcRes = await fetch(rpc, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getCode', params: [contractAddress, 'latest'] })
        });
        const rpcJson = (await rpcRes.json().catch(() => ({}))) as any;
        const code = String(rpcJson?.result || '0x');
        return json(req, env, {
          success: true,
          isContract: code !== '0x' && code.length > 2,
          bytecodeLength: code.length
        });
      }

      // Honest JSON fallback for any endpoint not yet ported to Worker
      if (path.startsWith('/api/')) {
        return json(req, env, {
          success: false,
          message: `Endpoint ${path} belum diaktifkan di Cloudflare Worker gratis.`,
          runtime: 'cloudflare-worker'
        }, 501);
      }

      return json(req, env, { ok: true, service: 'BaseRocky Wallet Cloudflare Worker API', health: '/api/health' });
    } catch (err: any) {
      return json(req, env, { success: false, message: err?.message || 'Internal Worker Error' }, 500);
    }
  }
};
