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
