/**
 * Developer Authorization & Wallet Whitelisting Service
 * 
 * Membatasi akses Developer Control dan Developer Portal HANYA kepada
 * alamat wallet pengembang resmi (Whitelisted Developer Wallets).
 * Pengguna global dengan dompet biasa tidak akan memiliki akses sama sekali
 * dan tidak akan diberikan celah/form autentikasi.
 */

// Alamat dompet Pengembang Utama / Treasury Protokol BaseRocky yang baru
export const MASTER_DEVELOPER_WALLET = '0xd6192B52cFdFD3774027f88F2dd6a729800bB435';
export const LEGACY_DEVELOPER_WALLET = '0x395b00F298F2fA982C944c688c2227d8961726aA';

const STORAGE_KEY_DEV_WHITELIST = 'baserocky_authorized_developer_wallets';

/**
 * Memvalidasi apakah string merupakan alamat Ethereum/EVM yang sah
 */
export function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim());
}

/**
 * Mengambil seluruh daftar alamat wallet pengembang yang diizinkan (Whitelist)
 */
export function getAuthorizedDeveloperWallets(configuredFeeRecipient?: string): string[] {
  const set = new Set<string>();
  
  // 1. Alamat Master Developer Utama
  set.add(MASTER_DEVELOPER_WALLET.toLowerCase());
  // Fallback legacy developer wallet
  set.add(LEGACY_DEVELOPER_WALLET.toLowerCase());

  // 2. Alamat Fee Recipient / Owner yang dikonfigurasi di Settings
  if (configuredFeeRecipient && isValidEvmAddress(configuredFeeRecipient)) {
    set.add(configuredFeeRecipient.trim().toLowerCase());
  }

  // 3. Alamat-alamat developer tambahan yang didaftarkan di whitelist
  try {
    const stored = localStorage.getItem(STORAGE_KEY_DEV_WHITELIST);
    if (stored) {
      const parsed: string[] = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        parsed.forEach((addr) => {
          if (typeof addr === 'string' && isValidEvmAddress(addr)) {
            set.add(addr.trim().toLowerCase());
          }
        });
      }
    }
  } catch (e) {
    console.warn('[developerAuth] Gagal membaca whitelist tersimpan:', e);
  }

  return Array.from(set);
}

/**
 * Memeriksa apakah alamat wallet yang diberikan termasuk dalam whitelist pengembang
 */
export function isAuthorizedDeveloperWallet(
  address?: string | null,
  configuredFeeRecipient?: string
): boolean {
  if (!address || typeof address !== 'string') return false;
  const normalized = address.trim().toLowerCase();
  if (!isValidEvmAddress(normalized)) return false;

  const authorizedList = getAuthorizedDeveloperWallets(configuredFeeRecipient);
  return authorizedList.includes(normalized);
}

/**
 * Memeriksa apakah alamat adalah Master Developer Wallet
 */
export function isMasterDeveloperWallet(address?: string | null): boolean {
  if (!address || typeof address !== 'string') return false;
  return address.trim().toLowerCase() === MASTER_DEVELOPER_WALLET.toLowerCase();
}

/**
 * Mengambil daftar alamat pengembang tambahan yang disimpan pengguna
 */
export function getCustomDeveloperWallets(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_DEV_WHITELIST);
    if (stored) {
      const parsed: string[] = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed.filter((addr) => typeof addr === 'string' && isValidEvmAddress(addr));
      }
    }
  } catch (e) {
    console.warn('[developerAuth] Gagal membaca custom whitelist:', e);
  }
  return [];
}

/**
 * Menambahkan alamat dompet baru ke Whitelist Pengembang
 */
export function addAuthorizedDeveloperWallet(newAddress: string): { success: boolean; message: string } {
  const cleanAddr = newAddress.trim();
  if (!isValidEvmAddress(cleanAddr)) {
    return { success: false, message: 'Format alamat wallet tidak valid (harus diawali 0x dan 40 karakter hex).' };
  }

  const normalized = cleanAddr.toLowerCase();
  if (normalized === MASTER_DEVELOPER_WALLET.toLowerCase()) {
    return { success: false, message: 'Alamat ini sudah merupakan Master Developer Wallet utama.' };
  }

  try {
    const current = getCustomDeveloperWallets();
    if (current.some((addr) => addr.toLowerCase() === normalized)) {
      return { success: false, message: 'Alamat dompet ini sudah ada di dalam whitelist pengembang.' };
    }

    const updated = [...current, cleanAddr];
    localStorage.setItem(STORAGE_KEY_DEV_WHITELIST, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('developer_whitelist_updated'));
    return { success: true, message: `Alamat ${cleanAddr.slice(0, 6)}...${cleanAddr.slice(-4)} berhasil didaftarkan!` };
  } catch (e) {
    return { success: false, message: 'Gagal menyimpan ke penyimpanan lokal.' };
  }
}

/**
 * Menghapus alamat dompet dari Whitelist Pengembang
 */
export function removeAuthorizedDeveloperWallet(addressToRemove: string): { success: boolean; message: string } {
  const normalized = addressToRemove.trim().toLowerCase();
  if (normalized === MASTER_DEVELOPER_WALLET.toLowerCase()) {
    return { success: false, message: 'Master Developer Wallet utama tidak dapat dihapus.' };
  }

  try {
    const current = getCustomDeveloperWallets();
    const updated = current.filter((addr) => addr.toLowerCase() !== normalized);
    localStorage.setItem(STORAGE_KEY_DEV_WHITELIST, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('developer_whitelist_updated'));
    return { success: true, message: 'Alamat berhasil dihapus dari whitelist.' };
  } catch (e) {
    return { success: false, message: 'Gagal memperbarui whitelist.' };
  }
}
