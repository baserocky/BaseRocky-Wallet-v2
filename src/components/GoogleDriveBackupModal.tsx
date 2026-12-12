import React, { useState, useEffect } from 'react';
import {
  X,
  Cloud,
  CloudUpload,
  CloudDownload,
  CheckCircle2,
  AlertTriangle,
  Lock,
  LogOut,
  RefreshCw,
  FolderArchive,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { User } from 'firebase/auth';
import { useWallet } from '../context/WalletContext';
import {
  auth,
  signInWithGoogle,
  signOutGoogle,
  backupVaultToDrive,
  listVaultBackupsFromDrive,
  downloadVaultBackupFromDrive,
  DriveBackupFile
} from '../services/googleDriveService';

interface GoogleDriveBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GoogleDriveBackupModal: React.FC<GoogleDriveBackupModalProps> = ({
  isOpen,
  onClose
}) => {
  const { encryptedVault, unlock, language, settings } = useWallet();
  const isId = (language || settings?.language) === 'id';
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [backups, setBackups] = useState<DriveBackupFile[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);

  // Restore flow confirmation
  const [restoreConfirmFileId, setRestoreConfirmFileId] = useState<string | null>(null);
  const [pinForRestore, setPinForRestore] = useState('');

  useEffect(() => {
    if (currentUser) {
      loadBackupList();
    }
  }, [currentUser]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await signInWithGoogle();
      setCurrentUser(res.user);
      confetti({ particleCount: 40, spread: 50 });
    } catch (err: any) {
      setError(err.message || (isId ? 'Gagal masuk dengan Google' : 'Failed to sign in with Google'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogout = async () => {
    await signOutGoogle();
    setCurrentUser(null);
    setBackups([]);
    setSuccessMsg(null);
  };

  const loadBackupList = async () => {
    setLoadingBackups(true);
    setError(null);
    try {
      const files = await listVaultBackupsFromDrive();
      setBackups(files);
    } catch (err: any) {
      setError(err.message || (isId ? 'Gagal memuat daftar cadangan' : 'Failed to load backup list'));
    } finally {
      setLoadingBackups(false);
    }
  };

  const handleBackupNow = async () => {
    if (!encryptedVault) {
      setError(isId ? 'Tidak ada brankas dompet aktif untuk dicadangkan' : 'No active wallet vault found to back up');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const vaultDataString = JSON.stringify(encryptedVault);
      await backupVaultToDrive(vaultDataString, 'BaseRocky Wallet Main Vault');
      setSuccessMsg(
        isId
          ? 'Brankas berhasil dicadangkan ke Google Drive dengan enkripsi aman!'
          : 'Vault successfully backed up to Google Drive with secure encryption!'
      );
      confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      await loadBackupList();
    } catch (err: any) {
      setError(err.message || (isId ? 'Gagal mencadangkan brankas' : 'Failed to back up vault'));
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreBackup = async (fileId: string) => {
    if (!pinForRestore || pinForRestore.length < 6) {
      setError(isId ? 'Masukkan 6-digit PIN brankas yang dicadangkan' : 'Enter the 6-digit PIN for the backed up vault');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const backupJsonStr = await downloadVaultBackupFromDrive(fileId);
      const parsedVault = JSON.parse(backupJsonStr);
      if (!parsedVault.salt || !parsedVault.ciphertext) {
        throw new Error(isId ? 'Format file cadangan tidak valid' : 'Invalid backup file format');
      }

      // Save to localStorage
      localStorage.setItem('baserocky_vault_v2', JSON.stringify(parsedVault));

      // Attempt unlocking
      const unlocked = await unlock(pinForRestore);
      if (unlocked) {
        setSuccessMsg(isId ? 'Brankas berhasil dipulihkan dari Google Drive!' : 'Vault successfully restored from Google Drive!');
        confetti({ particleCount: 100, spread: 90 });
        setRestoreConfirmFileId(null);
        setPinForRestore('');
      } else {
        throw new Error(isId ? 'PIN tidak cocok untuk mendekripsi file cadangan ini' : 'Incorrect PIN to decrypt this backup file');
      }
    } catch (err: any) {
      setError(err.message || (isId ? 'Gagal memulihkan cadangan' : 'Failed to restore backup'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          className="relative w-full max-w-md rounded-3xl bg-[#0b0f19] border border-cyan-500/30 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="p-4 border-b border-gray-800/80 bg-gray-900/60 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-black font-black text-xs shadow-md">
                <Cloud className="w-4 h-4 text-black" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{isId ? 'Cadangan Google Drive' : 'Google Drive Backup'}</h3>
                <p className="text-[11px] text-gray-400">
                  {isId ? 'Cadangan & sinkronisasi brankas cloud terenkripsi' : 'Encrypted cloud vault backup & sync'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 flex-1 overflow-y-auto space-y-4">
            {/* Status & Auth Card */}
            {currentUser ? (
              <div className="p-4 rounded-2xl bg-gray-900/80 border border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {currentUser.photoURL ? (
                    <img
                      src={currentUser.photoURL}
                      alt={currentUser.displayName || 'User'}
                      className="w-10 h-10 rounded-full border border-cyan-500/50"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-cyan-500/20 text-cyan-400 font-bold flex items-center justify-center">
                      {currentUser.email?.[0]?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <div>
                    <div className="text-sm font-bold text-white">{currentUser.displayName || (isId ? 'Pengguna Google' : 'Google User')}</div>
                    <div className="text-xs text-gray-400 font-mono">{currentUser.email}</div>
                  </div>
                </div>
                <button
                  onClick={handleGoogleLogout}
                  className="p-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-red-400 transition-colors"
                  title={isId ? 'Keluar' : 'Sign out'}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-gradient-to-br from-cyan-950/40 via-gray-900 to-blue-950/30 border border-cyan-500/30 text-center">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center mx-auto mb-3">
                  <Cloud className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-white">{isId ? 'Hubungkan Google Drive' : 'Connect Google Drive'}</h4>
                <p className="text-xs text-gray-400 mt-1 mb-4">
                  {isId
                    ? 'Simpan file brankas terenkripsi AES-256 dengan aman di penyimpanan Google Drive pribadi Anda.'
                    : 'Safely store encrypted AES-256 vault files in your private Google Drive storage.'}
                </p>

                <button
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-gray-100 text-gray-900 font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-md disabled:opacity-50"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>{isId ? 'Masuk dengan Google' : 'Sign in with Google'}</span>
                </button>
              </div>
            )}

            {/* Error / Success feedback */}
            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Actions if logged in */}
            {currentUser && (
              <>
                <button
                  onClick={handleBackupNow}
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-black font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md shadow-cyan-500/20 disabled:opacity-50"
                >
                  <CloudUpload className="w-4 h-4 text-black" />
                  <span>
                    {loading
                      ? isId ? 'Mencadangkan...' : 'Backing up...'
                      : isId ? 'Cadangkan Dompet Sekarang ke Google Drive' : 'Backup Current Wallet to Google Drive'}
                  </span>
                </button>

                {/* Backup History List */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs text-gray-400">
                    <span className="font-semibold uppercase tracking-wider">
                      {isId ? 'Cadangan Cloud Tersimpan' : 'Saved Cloud Backups'}
                    </span>
                    <button
                      onClick={loadBackupList}
                      disabled={loadingBackups}
                      className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-medium"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingBackups ? 'animate-spin' : ''}`} />
                      <span>{isId ? 'Segarkan' : 'Refresh'}</span>
                    </button>
                  </div>

                  {backups.length === 0 ? (
                    <div className="p-4 rounded-xl bg-gray-900/40 border border-gray-800 text-center text-xs text-gray-500">
                      {isId ? 'Belum ada cadangan Google Drive untuk BaseRocky.' : 'No Google Drive backups found for BaseRocky yet.'}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-44 overflow-y-auto">
                      {backups.map(file => (
                        <div
                          key={file.id}
                          className="p-3 rounded-xl bg-gray-900/60 border border-gray-800 hover:border-gray-700 transition-colors flex items-center justify-between"
                        >
                          <div className="flex items-center gap-2.5">
                            <FolderArchive className="w-4 h-4 text-cyan-400 shrink-0" />
                            <div>
                              <div className="text-xs font-bold text-white truncate max-w-[160px]">
                                {file.name}
                              </div>
                              <div className="text-[10px] text-gray-400">
                                {new Date(file.createdTime).toLocaleString(isId ? 'id-ID' : 'en-US')}
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => setRestoreConfirmFileId(file.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-cyan-400 text-xs font-semibold flex items-center gap-1 transition-colors border border-gray-700"
                          >
                            <CloudDownload className="w-3.5 h-3.5" />
                            <span>{isId ? 'Pulihkan' : 'Restore'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Restore Confirmation Dialog */}
            {restoreConfirmFileId && (
              <div className="p-4 rounded-2xl bg-gray-900 border border-yellow-500/40 space-y-3">
                <div className="flex items-center gap-2 text-yellow-400 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isId ? 'Konfirmasi Pemulihan Brankas' : 'Confirm Vault Restore'}</span>
                </div>
                <p className="text-[11px] text-gray-300">
                  {isId
                    ? 'Masukkan 6-digit PIN Master yang terhubung dengan cadangan ini untuk mendekripsi dan memulihkannya.'
                    : 'Enter the 6-digit Master PIN associated with this backup to decrypt and restore it.'}
                </p>

                <input
                  type="password"
                  maxLength={6}
                  value={pinForRestore}
                  onChange={e => setPinForRestore(e.target.value.replace(/\D/g, ''))}
                  placeholder={isId ? 'Masukkan 6-digit PIN' : 'Enter 6-digit PIN'}
                  className="w-full px-3 py-2 rounded-xl bg-black border border-gray-700 text-white font-mono text-center tracking-widest text-sm focus:border-cyan-500 focus:outline-none"
                />

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setRestoreConfirmFileId(null);
                      setPinForRestore('');
                    }}
                    className="flex-1 py-2 rounded-xl bg-gray-800 text-gray-300 text-xs font-semibold hover:bg-gray-700"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    onClick={() => handleRestoreBackup(restoreConfirmFileId)}
                    disabled={loading || pinForRestore.length < 6}
                    className="flex-1 py-2 rounded-xl bg-cyan-500 text-black text-xs font-bold hover:bg-cyan-400 disabled:opacity-50"
                  >
                    {loading
                      ? isId ? 'Memulihkan...' : 'Restoring...'
                      : isId ? 'Konfirmasi Pulihkan' : 'Confirm Restore'}
                  </button>
                </div>
              </div>
            )}

            {/* Security Guarantee */}
            <div className="p-3 rounded-xl bg-gray-950/60 border border-gray-800 text-[11px] text-gray-400 flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                {isId
                  ? 'Seed phrase dan private key Anda dienkripsi secara lokal menggunakan AES-256-GCM sebelum diunggah. Google tidak dapat membaca kunci Anda.'
                  : 'Your seed phrase and private keys are encrypted locally using AES-256-GCM before uploading. Google cannot read your keys.'}
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
