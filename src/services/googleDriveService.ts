import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { getStoredAppLanguage } from './i18n';

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.addScope('https://www.googleapis.com/auth/drive.appdata');

let cachedAccessToken: string | null = null;
let isSigningIn = false;

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user && cachedAccessToken) {
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else {
      if (onAuthFailure && !isSigningIn) onAuthFailure();
    }
  });
};

export const signInWithGoogle = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      const isId = getStoredAppLanguage() === 'id';
      throw new Error(isId ? 'Gagal mendapatkan token akses Google Drive' : 'Failed to retrieve Google Drive access token');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGoogleAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const signOutGoogle = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  size?: string;
}

export const backupVaultToDrive = async (
  encryptedVaultData: string,
  walletName: string = 'BaseRocky Vault'
): Promise<string> => {
  const token = cachedAccessToken;
  if (!token) {
    const isId = getStoredAppLanguage() === 'id';
    throw new Error(isId ? 'Silakan Masuk dengan Google terlebih dahulu.' : 'Please sign in with Google first.');
  }

  const fileName = `baserocky_wallet_backup_${Date.now()}.json`;
  const metadata = {
    name: fileName,
    description: `BaseRocky Wallet encrypted backup for ${walletName}`,
    mimeType: 'application/json'
  };

  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    encryptedVaultData +
    closeDelimiter;

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartRequestBody
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Drive Upload Error: ${errText}`);
  }

  const resJson = await response.json();
  return resJson.id;
};

export const listVaultBackupsFromDrive = async (): Promise<DriveBackupFile[]> => {
  const token = cachedAccessToken;
  if (!token) {
    const isId = getStoredAppLanguage() === 'id';
    throw new Error(isId ? 'Silakan Masuk dengan Google terlebih dahulu.' : 'Please sign in with Google first.');
  }

  const query = encodeURIComponent("name contains 'baserocky_wallet_backup_' and trashed = false");
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,createdTime,size)&orderBy=createdTime desc`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Drive List Error: ${errText}`);
  }

  const data = await response.json();
  return (data.files || []).map((f: any) => ({
    id: f.id,
    name: f.name,
    createdTime: f.createdTime,
    size: f.size
  }));
};

export const downloadVaultBackupFromDrive = async (fileId: string): Promise<string> => {
  const token = cachedAccessToken;
  if (!token) {
    const isId = getStoredAppLanguage() === 'id';
    throw new Error(isId ? 'Silakan Masuk dengan Google terlebih dahulu.' : 'Please sign in with Google first.');
  }

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google Drive Download Error: ${errText}`);
  }

  return await response.text();
};
