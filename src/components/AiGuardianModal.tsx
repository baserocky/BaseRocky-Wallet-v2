import React, { useEffect, useMemo, useState } from 'react';
import { ethers } from 'ethers';
import { useWallet } from '../context/WalletContext';
import {
  AiGuardianActivityLog,
  AiGuardianApprovalItem,
  AiGuardianGlobalConfig,
  AiGuardianRiskAnalysis,
  AiGuardianThreatEntry,
  AiGuardianUserPolicy
} from '../types';
import {
  AI_GUARDIAN_UPDATED_EVENT,
  analyzeIntentWithGuardian,
  calculateSecurityHealthScore,
  getActiveRekberDiscountPercent,
  getActiveSwapDiscountPercent,
  getAiGuardianGlobalConfig,
  getAiGuardianUserPolicy,
  getGuardianActivityLogs,
  getThreatRegistry,
  recordGuardianLedgerEvent,
  reportThreatToServer,
  revokeErc20ApprovalOnChain,
  saveAiGuardianUserPolicy,
  scanOnChainApprovals,
  syncAiGuardianStateFromServer
} from '../services/aiGuardianService';
import { deriveSolanaAddress } from '../services/solana';
import { NativeBridge } from '../services/nativeBridge';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Lock,
  Unlock,
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  X,
  Plus,
  Trash2,
  RefreshCw,
  Award,
  Coins,
  ExternalLink,
  KeyRound,
  Zap,
  Globe,
  FileCode2,
  History,
  Flame
} from 'lucide-react';

interface AiGuardianModalProps {
  onClose: () => void;
  initialTab?: 'radar' | 'scanner' | 'approvals' | 'rewards';
}

export const AiGuardianModal: React.FC<AiGuardianModalProps> = ({
  onClose,
  initialTab = 'radar'
}) => {
  const {
    activeAccount,
    activeAddress,
    activeNetworkId,
    tokens,
    livePrices,
    language,
    verifyWalletPin,
    exportPrivateKey,
    sendTransaction,
    processGuardianSettlement,
    showToast
  } = useWallet();

  const isId = language === 'id';
  const userAddress = activeAccount?.address || activeAddress || '';

  const [activeTab, setActiveTab] = useState<'radar' | 'scanner' | 'approvals' | 'rewards'>(initialTab);
  const [globalConfig, setGlobalConfig] = useState<AiGuardianGlobalConfig>(() => getAiGuardianGlobalConfig());
  const [policy, setPolicy] = useState<AiGuardianUserPolicy>(() => getAiGuardianUserPolicy(userAddress));
  const [threats, setThreats] = useState<AiGuardianThreatEntry[]>(() => getThreatRegistry());
  const [logs, setLogs] = useState<AiGuardianActivityLog[]>(() => getGuardianActivityLogs(userAddress));

  // Whitelist & Vault inputs
  const [whitelistInput, setWhitelistInput] = useState('');
  const [rescueVaultInput, setRescueVaultInput] = useState(() => getAiGuardianUserPolicy(userAddress).rescueVaultAddress || '');
  const [rescueTokenIdx, setRescueTokenIdx] = useState(0);
  const [rescueLoading, setRescueLoading] = useState(false);

  // PIN gate modal (for unlocking panic lock, upgrading, or revoking on-chain)
  const [pinPrompt, setPinPrompt] = useState<{
    mode: 'unlock_panic' | 'revoke' | 'upgrade_pro' | 'rescue';
    approval?: AiGuardianApprovalItem;
  } | null>(null);
  const [pinValue, setPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  // AI Deep Scanner state
  const [scanIntentType, setScanIntentType] = useState<'transaction' | 'signature' | 'dapp'>('transaction');
  const [scanTargetAddress, setScanTargetAddress] = useState('');
  const [scanPayload, setScanPayload] = useState('');
  const [scanUrl, setScanUrl] = useState('');
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<AiGuardianRiskAnalysis | null>(null);

  // Report Drainer state
  const [reportAddress, setReportAddress] = useState('');
  const [reportLabel, setReportLabel] = useState('');
  const [reportCategory, setReportCategory] = useState<AiGuardianThreatEntry['category']>('drainer');
  const [reportLoading, setReportLoading] = useState(false);

  // Approval Revoke state
  const [approvals, setApprovals] = useState<AiGuardianApprovalItem[]>([]);
  const [approvalsLoading, setApprovalsLoading] = useState(false);
  const [approvalsScanned, setApprovalsScanned] = useState(false);
  const [customSpender, setCustomSpender] = useState('');
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Health Bonus Claim
  const [claimingBonus, setClaimingBonus] = useState(false);
  const todayStr = new Date().toISOString().slice(0, 10);
  const healthBonusClaimKey = `baserocky_ag_health_bonus_${String(userAddress || 'default').toLowerCase()}_${todayStr}`;
  const [healthBonusClaimedToday, setHealthBonusClaimedToday] = useState<boolean>(() => {
    try {
      return localStorage.getItem(healthBonusClaimKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let mounted = true;
    const refreshLocal = () => {
      if (!mounted) return;
      setGlobalConfig(getAiGuardianGlobalConfig());
      const latestPolicy = getAiGuardianUserPolicy(userAddress);
      setPolicy(latestPolicy);
      setRescueVaultInput(latestPolicy.rescueVaultAddress || '');
      setThreats(getThreatRegistry());
      setLogs(getGuardianActivityLogs(userAddress));
    };

    refreshLocal();
    syncAiGuardianStateFromServer(userAddress).then(res => {
      if (!mounted) return;
      setGlobalConfig(res.config);
      setThreats(res.threats);
      setLogs(res.events);
    });

    window.addEventListener(AI_GUARDIAN_UPDATED_EVENT, refreshLocal);
    return () => {
      mounted = false;
      window.removeEventListener(AI_GUARDIAN_UPDATED_EVENT, refreshLocal);
    };
  }, [userAddress]);

  const unlimitedCount = useMemo(() => approvals.filter(a => a.isUnlimited).length, [approvals]);
  const healthScore = useMemo(() => calculateSecurityHealthScore(policy, unlimitedCount), [policy, unlimitedCount]);
  const swapDiscountPct = getActiveSwapDiscountPercent(userAddress);
  const rekberDiscountPct = getActiveRekberDiscountPercent(userAddress);

  const liquidTokens = useMemo(() => {
    return (tokens || []).filter(t => parseFloat(t.balance || '0') > 0);
  }, [tokens]);

  const handlePatchPolicy = (patch: Partial<AiGuardianUserPolicy>) => {
    NativeBridge.hapticFeedback('light');
    const updated = saveAiGuardianUserPolicy(userAddress, patch);
    setPolicy(updated);
  };

  const handleTogglePanicLock = () => {
    if (!policy.panicLock) {
      // Activating Panic Lock is instant for safety
      NativeBridge.hapticFeedback('warning');
      const updated = saveAiGuardianUserPolicy(userAddress, { panicLock: true });
      setPolicy(updated);
      recordGuardianLedgerEvent({
        userAddress,
        kind: 'blocked_tx',
        title: isId ? 'Panic Lock Diaktifkan' : 'Panic Lock Activated',
        detail: isId
          ? 'Semua transfer keluar, swap DEX, dan signature dibekukan sementara.'
          : 'All outgoing transfers, DEX swaps, and signatures are frozen.'
      });
      showToast({
        type: 'warning',
        title: isId ? 'Dompet Dikunci Darurat!' : 'Emergency Panic Lock Active!',
        message: isId
          ? 'Seluruh transaksi keluar diblokir otomatis hingga Anda membukanya dengan PIN.'
          : 'All outgoing transactions are blocked until unlocked with your PIN.'
      });
    } else {
      // Unlocking requires Owner PIN
      setPinValue('');
      setPinError('');
      setPinPrompt({ mode: 'unlock_panic' });
    }
  };

  const handleAddWhitelist = () => {
    const clean = whitelistInput.trim();
    if (!clean) return;
    if (!ethers.isAddress(clean) && clean.length < 26) {
      showToast({
        type: 'error',
        title: isId ? 'Alamat Tidak Valid' : 'Invalid Address',
        message: isId ? 'Masukkan alamat EVM (0x...) atau Solana yang valid.' : 'Enter a valid EVM (0x...) or Solana address.'
      });
      return;
    }
    const normalized = ethers.isAddress(clean) ? ethers.getAddress(clean) : clean;
    if (policy.whitelistedAddresses.some(w => w.toLowerCase() === normalized.toLowerCase())) {
      setWhitelistInput('');
      return;
    }
    handlePatchPolicy({ whitelistedAddresses: [...policy.whitelistedAddresses, normalized] });
    setWhitelistInput('');
    showToast({
      type: 'success',
      title: isId ? 'Whitelist Ditambahkan' : 'Whitelist Added',
      message: `${normalized.slice(0, 8)}...${normalized.slice(-6)}`
    });
  };

  const handleRemoveWhitelist = (addr: string) => {
    handlePatchPolicy({
      whitelistedAddresses: policy.whitelistedAddresses.filter(w => w.toLowerCase() !== addr.toLowerCase())
    });
  };

  const handleSaveRescueVault = () => {
    const clean = rescueVaultInput.trim();
    if (clean && !ethers.isAddress(clean) && clean.length < 26) {
      showToast({
        type: 'error',
        title: isId ? 'Alamat Vault Tidak Valid' : 'Invalid Vault Address',
        message: isId ? 'Gunakan alamat dompet dingin / cadangan yang valid.' : 'Enter a valid cold wallet or backup vault address.'
      });
      return;
    }
    handlePatchPolicy({ rescueVaultAddress: clean ? (ethers.isAddress(clean) ? ethers.getAddress(clean) : clean) : '' });
    showToast({
      type: 'success',
      title: isId ? 'Brankas Evakuasi Disimpan' : 'Rescue Vault Saved',
      message: clean ? `${clean.slice(0, 8)}...${clean.slice(-6)}` : (isId ? 'Alamat dikosongkan.' : 'Address cleared.')
    });
  };

  const handleRunAiScan = async () => {
    NativeBridge.hapticFeedback('medium');
    setScanLoading(true);
    setScanResult(null);

    try {
      const feeToCharge = policy.tier === 'pro' ? 0 : Number(globalConfig.deepAuditFeeUsd || 0);
      if (feeToCharge > 0) {
        await processGuardianSettlement({
          feeUsd: feeToCharge,
          feeRecipientAddress: globalConfig.feeRecipientAddress,
          reason: 'AI Security Guardian Deep Audit'
        });
      }

      const analysis = await analyzeIntentWithGuardian({
        intentType: scanIntentType === 'dapp' ? 'dapp' : scanIntentType === 'signature' ? 'signature' : 'contract_audit',
        userAddress,
        networkId: activeNetworkId === 'all' ? 'base-mainnet' : activeNetworkId,
        toAddress: scanTargetAddress.trim(),
        calldata: scanIntentType === 'transaction' ? scanPayload.trim() : '',
        messagePayload: scanIntentType === 'signature' ? scanPayload.trim() : '',
        dappUrl: scanIntentType === 'dapp' ? scanUrl.trim() : '',
        language: isId ? 'id' : 'en',
        useServerAi: true
      });

      setScanResult(analysis);

      const pts = Number(globalConfig.shieldPointsPerScan || 0);
      await recordGuardianLedgerEvent({
        userAddress,
        kind: 'audit',
        title: isId ? `AI Audit: ${analysis.verdict}` : `AI Audit: ${analysis.verdict}`,
        detail: `${scanTargetAddress || scanUrl || 'Payload'} • Skor Risiko ${analysis.riskScore}/100`,
        feeUsd: feeToCharge,
        shieldPoints: pts
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Audit Gagal' : 'Audit Failed',
        message: err?.message || (isId ? 'Saldo tidak mencukupi untuk biaya audit.' : 'Insufficient balance for audit fee.')
      });
    } finally {
      setScanLoading(false);
    }
  };

  const handleReportThreat = async () => {
    const cleanAddr = reportAddress.trim();
    const cleanLabel = reportLabel.trim();
    if (!cleanAddr || cleanAddr.length < 6 || !cleanLabel) {
      showToast({
        type: 'error',
        title: isId ? 'Data Belum Lengkap' : 'Incomplete Report',
        message: isId ? 'Masukkan alamat/domain drainer dan keterangannya.' : 'Enter the drainer address/domain and description.'
      });
      return;
    }

    setReportLoading(true);
    try {
      const res = await reportThreatToServer({
        address: cleanAddr,
        label: cleanLabel,
        category: reportCategory,
        severity: 'high',
        reportedBy: userAddress
      });
      if (!res.ok) {
        throw new Error(res.error || 'Failed to submit report');
      }
      setThreats(res.threats);
      const rewardBrock = Number(globalConfig.rewardBrockPerReport || 0);
      if (rewardBrock > 0) {
        await processGuardianSettlement({
          rewardBrock,
          reason: `AI Guardian Bounty: Lapor Ancaman (${cleanLabel})`
        });
      }
      await recordGuardianLedgerEvent({
        userAddress,
        kind: 'report_threat',
        title: isId ? 'Bounty Lapor Drainer Berhasil' : 'Drainer Report Bounty Credited',
        detail: `${cleanAddr.slice(0, 12)}... — ${cleanLabel}`,
        brockReward: rewardBrock,
        shieldPoints: 15
      });
      setReportAddress('');
      setReportLabel('');
      showToast({
        type: 'success',
        title: isId ? 'Laporan Diterima & Reward Cair!' : 'Report Verified & Reward Credited!',
        message: `+${rewardBrock} BROCK ${isId ? 'masuk ke dompet Anda.' : 'added to your wallet.'}`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Mengirim Laporan' : 'Failed to Submit Report',
        message: err?.message || 'Error'
      });
    } finally {
      setReportLoading(false);
    }
  };

  const handleScanApprovals = async () => {
    if (!userAddress) return;
    NativeBridge.hapticFeedback('medium');
    setApprovalsLoading(true);
    try {
      let solAddr = '';
      try {
        solAddr = deriveSolanaAddress(userAddress);
      } catch {}
      const list = await scanOnChainApprovals({
        ownerAddress: userAddress,
        solanaAddress: solAddr,
        tokens,
        customSpender: customSpender.trim() || undefined
      });
      setApprovals(list);
      setApprovalsScanned(true);
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Pemindaian Gagal' : 'Scan Failed',
        message: err?.message || 'RPC error'
      });
    } finally {
      setApprovalsLoading(false);
    }
  };

  const executeConfirmedPinAction = async () => {
    if (pinValue.length < 4) {
      setPinError(isId ? 'Masukkan PIN dompet Anda.' : 'Enter your wallet PIN.');
      return;
    }
    setPinBusy(true);
    setPinError('');
    try {
      const valid = await verifyWalletPin(pinValue);
      if (!valid) {
        setPinError(isId ? 'PIN salah. Silakan coba lagi.' : 'Incorrect PIN. Please try again.');
        setPinBusy(false);
        return;
      }

      if (pinPrompt?.mode === 'unlock_panic') {
        const updated = saveAiGuardianUserPolicy(userAddress, { panicLock: false });
        setPolicy(updated);
        await recordGuardianLedgerEvent({
          userAddress,
          kind: 'blocked_tx',
          title: isId ? 'Panic Lock Dibuka Pemilik' : 'Panic Lock Unlocked by Owner',
          detail: isId ? 'Verifikasi PIN berhasil, dompet kembali normal.' : 'PIN verified, wallet unlocked safely.'
        });
        showToast({
          type: 'success',
          title: isId ? 'Panic Lock Dinonaktifkan' : 'Panic Lock Disabled',
          message: isId ? 'Dompet Anda kembali dapat bertransaksi.' : 'Your wallet is ready for transactions.'
        });
        setPinPrompt(null);
      } else if (pinPrompt?.mode === 'upgrade_pro') {
        const feeUsd = Number(globalConfig.proUpgradeFeeUsd || 0);
        await processGuardianSettlement({
          feeUsd,
          feeRecipientAddress: globalConfig.feeRecipientAddress,
          reason: 'Upgrade AI Security Guardian PRO Shield'
        });
        const updated = saveAiGuardianUserPolicy(userAddress, { tier: 'pro' });
        setPolicy(updated);
        await recordGuardianLedgerEvent({
          userAddress,
          kind: 'pro_upgrade',
          title: isId ? 'Aktifkan AI Guardian PRO Shield' : 'Upgraded to AI Guardian PRO',
          detail: isId
            ? `Diskon Swap ${globalConfig.proSwapFeeDiscountPercent}% & AI Deep Audit Gratis aktif.`
            : `${globalConfig.proSwapFeeDiscountPercent}% Swap fee discount & Free Deep Audits active.`,
          feeUsd,
          shieldPoints: 50
        });
        showToast({
          type: 'success',
          title: isId ? 'Selamat Datang di PRO Shield!' : 'PRO Shield Activated!',
          message: isId
            ? `Diskon fee swap ${globalConfig.proSwapFeeDiscountPercent}% kini aktif.`
            : `${globalConfig.proSwapFeeDiscountPercent}% swap fee discount is now active.`
        });
        setPinPrompt(null);
      } else if (pinPrompt?.mode === 'revoke' && pinPrompt.approval) {
        const item = pinPrompt.approval;
        if (item.type === 'spl_delegate') {
          throw new Error(
            isId
              ? 'Pencabutan delegate SPL Solana memerlukan transaksi SPL native dari CLI/Solana Explorer.'
              : 'Solana SPL delegate revocation requires native SPL instruction.'
          );
        }
        if (!activeAccount) throw new Error('Account not found');
        setRevokingId(item.id);
        const pk = await exportPrivateKey(activeAccount.id, pinValue);
        const revokeFee = Number(globalConfig.revokeServiceFeeUsd || 0);
        if (revokeFee > 0) {
          await processGuardianSettlement({
            feeUsd: revokeFee,
            feeRecipientAddress: globalConfig.feeRecipientAddress,
            reason: `Revoke Approval ${item.tokenSymbol}`
          });
        }
        const txRes = await revokeErc20ApprovalOnChain({
          privateKey: pk,
          networkId: item.networkId,
          tokenAddress: item.tokenAddress,
          spenderAddress: item.spenderAddress
        });
        const rewardBrock = Number(globalConfig.rewardBrockPerRevoke || 0);
        if (rewardBrock > 0) {
          await processGuardianSettlement({
            rewardBrock,
            reason: `Reward Cabut Izin Token (${item.tokenSymbol})`
          });
        }
        await recordGuardianLedgerEvent({
          userAddress,
          kind: 'revoke',
          title: isId ? `Revoke Izin ${item.tokenSymbol}` : `Revoked ${item.tokenSymbol} Approval`,
          detail: `${item.spenderName} (${item.networkName})`,
          feeUsd: revokeFee,
          brockReward: rewardBrock,
          shieldPoints: 25,
          txHash: txRes.txHash
        });
        setApprovals(prev => prev.filter(a => a.id !== item.id));
        showToast({
          type: 'success',
          title: isId ? 'Izin Kontrak Berhasil Dicabut!' : 'Approval Revoked On-Chain!',
          message: rewardBrock > 0 ? `+${rewardBrock} BROCK reward dikreditkan.` : txRes.txHash.slice(0, 14),
          txHash: txRes.txHash,
          explorerUrl: txRes.explorerUrl
        });
        setPinPrompt(null);
      } else if (pinPrompt?.mode === 'rescue') {
        const targetToken = liquidTokens[rescueTokenIdx];
        const vaultAddr = policy.rescueVaultAddress.trim();
        if (!targetToken || !vaultAddr) {
          throw new Error(isId ? 'Pilih token dan atur alamat brankas aman dulu.' : 'Select a token and save a safe vault address first.');
        }
        setRescueLoading(true);
        const rawBal = parseFloat(targetToken.balance || '0');
        const tokenPrice = livePrices[targetToken.symbol]?.priceUsd || targetToken.priceUsd || 1;
        const usdTotal = rawBal * tokenPrice;
        const feePct = Number(globalConfig.rescueFeePercent || 0);
        const feeUsd = Number(((usdTotal * feePct) / 100).toFixed(4));
        const sendAmt = Math.max(0, rawBal * (1 - feePct / 100));
        if (sendAmt <= 0) throw new Error(isId ? 'Saldo token terlalu kecil.' : 'Token balance too small.');

        // Temporarily lift panicLock & whitelist check only for this verified rescue sweep to rescueVaultAddress
        const wasLocked = policy.panicLock;
        if (wasLocked) {
          saveAiGuardianUserPolicy(userAddress, { panicLock: false });
        }
        try {
          const tx = await sendTransaction(
            vaultAddr,
            sendAmt.toFixed(Math.min(8, targetToken.decimals || 8)).replace(/\.?0+$/, ''),
            targetToken,
            'fast'
          );
          if (feeUsd > 0) {
            await processGuardianSettlement({
              feeUsd,
              feeRecipientAddress: globalConfig.feeRecipientAddress,
              reason: `Rescue Sweep Fee (${feePct}%)`
            });
          }
          await recordGuardianLedgerEvent({
            userAddress,
            kind: 'rescue',
            title: isId ? `Evakuasi Darurat ${targetToken.symbol}` : `Emergency Rescue ${targetToken.symbol}`,
            detail: `Dikirim ke Brankas Aman ${vaultAddr.slice(0, 8)}...`,
            feeUsd,
            txHash: tx.hash
          });
          showToast({
            type: 'success',
            title: isId ? 'Evakuasi Aset Berhasil!' : 'Emergency Rescue Completed!',
            message: `${sendAmt.toFixed(4)} ${targetToken.symbol} -> ${vaultAddr.slice(0, 8)}...`
          });
        } finally {
          if (wasLocked) {
            saveAiGuardianUserPolicy(userAddress, { panicLock: true });
          }
          setRescueLoading(false);
        }
        setPinPrompt(null);
      }
    } catch (err: any) {
      setPinError(err?.message || (isId ? 'Gagal memproses aksi.' : 'Action failed.'));
    } finally {
      setPinBusy(false);
      setRevokingId(null);
    }
  };

  const handleClaimHealthBonus = async () => {
    if (healthScore < 100 || healthBonusClaimedToday) return;
    setClaimingBonus(true);
    try {
      const rewardBrock = Number(globalConfig.rewardBrockHealthBonus || 0);
      if (rewardBrock > 0) {
        await processGuardianSettlement({
          rewardBrock,
          reason: 'AI Guardian Bonus Skor Kesehatan Dompet 100%'
        });
      }
      await recordGuardianLedgerEvent({
        userAddress,
        kind: 'reward_claim',
        title: isId ? 'Bonus Skor Kesehatan 100%' : '100% Security Health Bonus',
        detail: isId ? 'Seluruh proteksi anti-drainer aktif optimal.' : 'All anti-drainer protections optimally configured.',
        brockReward: rewardBrock,
        shieldPoints: 20
      });
      try {
        localStorage.setItem(healthBonusClaimKey, '1');
      } catch {}
      setHealthBonusClaimedToday(true);
      showToast({
        type: 'success',
        title: isId ? 'Bonus Kesehatan Diklaim!' : 'Health Bonus Claimed!',
        message: `+${rewardBrock} BROCK ${isId ? 'masuk ke saldo dompet Anda.' : 'credited to your wallet.'}`
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        title: isId ? 'Gagal Klaim' : 'Claim Failed',
        message: err?.message || 'Error'
      });
    } finally {
      setClaimingBonus(false);
    }
  };

  const dailyPct = policy.dailyLimitUsd > 0 ? Math.min(100, Math.round((policy.dailySpentUsd / policy.dailyLimitUsd) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full sm:max-w-xl bg-[#0a0f18] border border-[#1d2737] rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#1d2737] flex items-center justify-between bg-[#0d131f]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center border shrink-0 ${
                policy.panicLock
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                  : 'bg-[#00f0ff]/12 border-[#00f0ff]/35 text-[#00f0ff]'
              }`}
            >
              {policy.panicLock ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-white tracking-tight truncate">
                  AI Security Guardian
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider border ${
                    policy.tier === 'pro'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {policy.tier === 'pro' ? 'PRO SHIELD' : 'ACTIVE'}
                </span>
                {policy.panicLock && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">
                    PANIC LOCK
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {isId
                  ? 'Firewall Anti-Drainer, Audit AI Real-Time & Reward BROCK'
                  : 'Anti-Drainer Firewall, Real-Time AI Audit & BROCK Rewards'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-white hover:bg-[#1a2332] flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-[#1d2737] bg-[#0a0f18] grid grid-cols-4 gap-1.5">
          {[
            { id: 'radar', label: isId ? 'Firewall' : 'Firewall', icon: Shield },
            { id: 'scanner', label: isId ? 'Audit AI' : 'AI Audit', icon: Search },
            { id: 'approvals', label: isId ? 'Revoke' : 'Revoke', icon: KeyRound },
            { id: 'rewards', label: isId ? 'Fee & Bonus' : 'Rewards', icon: Award }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  NativeBridge.hapticFeedback('light');
                  setActiveTab(tab.id as any);
                }}
                className={`min-h-[44px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'bg-[#00f0ff] text-slate-950 shadow-sm'
                    : 'bg-[#121924] text-slate-400 hover:text-white border border-[#1e2736]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!globalConfig.enabled && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isId
                  ? 'Layanan global AI Security Guardian sedang dijeda sementara oleh Pengelola.'
                  : 'Global AI Security Guardian is temporarily paused by Administrator.'}
              </span>
            </div>
          )}

          {/* TAB 1: FIREWALL & PANIC LOCK */}
          {activeTab === 'radar' && (
            <div className="space-y-4">
              {/* Security Health + User Benefits Summary */}
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isId ? 'Skor Kesehatan Keamanan' : 'Wallet Security Health'}
                    </span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span
                        className={`text-3xl font-black font-mono tabular-nums ${
                          healthScore >= 85
                            ? 'text-emerald-400'
                            : healthScore >= 60
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {healthScore}%
                      </span>
                      <span className="text-xs text-slate-400 font-medium">
                        {healthScore >= 90
                          ? isId ? 'Sangat Aman' : 'Fortified'
                          : healthScore >= 70
                          ? isId ? 'Cukup Aman' : 'Protected'
                          : isId ? 'Perlu Penguatan' : 'Needs Hardening'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePatchPolicy({ enabled: !policy.enabled })}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-extrabold border transition-all ${
                      policy.enabled
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {policy.enabled ? (isId ? 'Guardian AKTIF' : 'Guardian ON') : (isId ? 'Guardian NONAKTIF' : 'Guardian OFF')}
                  </button>
                </div>

                {/* Progress bar */}
                <div className="w-full h-2 rounded-full bg-[#0a0f18] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      healthScore >= 85 ? 'bg-emerald-400' : healthScore >= 60 ? 'bg-amber-400' : 'bg-rose-400'
                    }`}
                    style={{ width: `${healthScore}%` }}
                  />
                </div>

                {/* Active Benefits Row */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="p-2.5 rounded-xl bg-[#0d131f] border border-[#1d2737]">
                    <div className="text-[10px] text-slate-400">{isId ? 'Diskon Swap' : 'Swap Discount'}</div>
                    <div className="text-sm font-extrabold font-mono tabular-nums text-[#00f0ff]">-{swapDiscountPct}%</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0d131f] border border-[#1d2737]">
                    <div className="text-[10px] text-slate-400">{isId ? 'Diskon Rekber' : 'Escrow Disc.'}</div>
                    <div className="text-sm font-extrabold font-mono tabular-nums text-emerald-400">-{rekberDiscountPct}%</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0d131f] border border-[#1d2737]">
                    <div className="text-[10px] text-slate-400">{isId ? 'Reward BROCK' : 'BROCK Earned'}</div>
                    <div className="text-sm font-extrabold font-mono tabular-nums text-amber-300">
                      {policy.totalBrockEarned.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Emergency Panic Lock */}
              <div
                className={`p-4 rounded-2xl border transition-all ${
                  policy.panicLock
                    ? 'bg-rose-950/35 border-rose-500/50'
                    : 'bg-[#121924] border-[#202b3d]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {policy.panicLock ? (
                        <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : (
                        <Unlock className="w-4 h-4 text-[#00f0ff] shrink-0" />
                      )}
                      <h3 className="text-sm font-bold text-white">
                        {isId ? 'Kunci Darurat (Anti-Drain Panic Lock)' : 'Emergency Anti-Drain Panic Lock'}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {policy.panicLock
                        ? isId
                          ? 'Semua transfer, swap & signature keluar sedang DIBLOKIR total.'
                          : 'All outgoing transfers, swaps & signatures are currently FROZEN.'
                        : isId
                        ? 'Aktifkan 1-klik jika curiga dompet terpapar drainer/phishing.'
                        : '1-tap freeze if you suspect drainer or phishing exposure.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleTogglePanicLock}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-extrabold shrink-0 transition-all active:scale-95 ${
                      policy.panicLock
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {policy.panicLock ? (isId ? 'Buka Kunci (PIN)' : 'Unlock (PIN)') : (isId ? 'Kunci Darurat' : 'Freeze Wallet')}
                  </button>
                </div>
              </div>

              {/* Firewall Rules & Limits */}
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {isId ? 'Aturan Firewall & Batas Transfer' : 'Firewall Rules & Transfer Guards'}
                </h3>

                <label className="flex items-center justify-between gap-3 cursor-pointer py-1">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {isId ? 'Blokir Transfer Tanpa Persetujuan Pemilik' : 'Block Unauthorized Automatic Transfers'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {isId ? 'Wajib inspeksi AI & PIN untuk setiap pengiriman keluar' : 'Enforce AI inspection & owner gate on all sends'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={policy.blockSilentTransfers}
                    onChange={e => handlePatchPolicy({ blockSilentTransfers: e.target.checked })}
                    className="w-5 h-5 accent-[#00f0ff] rounded"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 cursor-pointer py-1 border-t border-[#1d2737] pt-3">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {isId ? 'Blokir Unlimited Token Approve & Permit2' : 'Block Unlimited Approvals & Permit2 Drainers'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {isId ? 'Tolak otomatis izin tak terbatas (MaxUint256 / setApprovalForAll)' : 'Auto-block MaxUint256 & setApprovalForAll signatures'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={policy.blockUnlimitedApprovals}
                    onChange={e => handlePatchPolicy({ blockUnlimitedApprovals: e.target.checked })}
                    className="w-5 h-5 accent-[#00f0ff] rounded"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#1d2737]">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">
                      {isId ? 'Maks / Transaksi (USD)' : 'Max Single Tx (USD)'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={policy.maxSingleTxUsd}
                      onChange={e => handlePatchPolicy({ maxSingleTxUsd: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-400">
                      {isId ? 'Batas Harian (USD)' : 'Daily Limit (USD)'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={policy.dailyLimitUsd}
                      onChange={e => handlePatchPolicy({ dailyLimitUsd: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                </div>

                {/* Daily spending progress */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">{isId ? 'Pemakaian Hari Ini' : 'Spent Today'}</span>
                    <span className="font-mono tabular-nums text-slate-200 font-semibold">
                      ${policy.dailySpentUsd.toFixed(2)} / ${policy.dailyLimitUsd.toLocaleString('en-US')} ({dailyPct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#0a0f18] overflow-hidden">
                    <div
                      className={`h-full ${dailyPct >= 90 ? 'bg-rose-400' : 'bg-[#00f0ff]'}`}
                      style={{ width: `${dailyPct}%` }}
                    />
                  </div>
                </div>

                {/* Whitelist Strict Mode */}
                <div className="pt-3 border-t border-[#1d2737] space-y-2.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <div className="text-xs font-bold text-white">
                        {isId ? 'Mode Whitelist Alamat Ketat' : 'Strict Whitelist-Only Mode'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {isId ? 'Hanya izinkan kirim ke alamat yang Anda simpan' : 'Only allow outgoing transfers to saved trusted addresses'}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={policy.requireWhitelistOnly}
                      onChange={e => handlePatchPolicy({ requireWhitelistOnly: e.target.checked })}
                      className="w-5 h-5 accent-[#00f0ff] rounded"
                    />
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={whitelistInput}
                      onChange={e => setWhitelistInput(e.target.value)}
                      placeholder={isId ? 'Tambah alamat tepercaya (0x... / SOL)' : 'Add trusted address (0x... / SOL)'}
                      className="flex-1 min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                    />
                    <button
                      type="button"
                      onClick={handleAddWhitelist}
                      className="min-h-[44px] px-3.5 bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/35 text-[#00f0ff] rounded-xl text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isId ? 'Simpan' : 'Add'}</span>
                    </button>
                  </div>

                  {policy.whitelistedAddresses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {policy.whitelistedAddresses.map(addr => (
                        <div
                          key={addr}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0a0f18] border border-[#243042] text-[11px] font-mono text-slate-200"
                        >
                          <span>{addr.slice(0, 7)}...{addr.slice(-5)}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveWhitelist(addr)}
                            className="text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Emergency Rescue Vault */}
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5" />
                    <span>{isId ? 'Brankas Evakuasi Darurat (Panic Rescue)' : 'Emergency Panic Rescue Vault'}</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isId
                      ? `Pindahkan aset ke dompet dingin seketika saat darurat (biaya layanan ${globalConfig.rescueFeePercent}%).`
                      : `Sweep liquid assets to your cold vault instantly during compromise (${globalConfig.rescueFeePercent}% service fee).`}
                  </p>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={rescueVaultInput}
                    onChange={e => setRescueVaultInput(e.target.value)}
                    placeholder={isId ? 'Alamat Brankas Aman (0x... / SOL)' : 'Safe Rescue Vault Address'}
                    className="flex-1 min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={handleSaveRescueVault}
                    className="min-h-[44px] px-3.5 bg-[#1b2434] hover:bg-[#232f44] border border-[#2d3c54] text-white rounded-xl text-xs font-bold"
                  >
                    {isId ? 'Simpan' : 'Save'}
                  </button>
                </div>

                {policy.rescueVaultAddress && liquidTokens.length > 0 && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <select
                      value={rescueTokenIdx}
                      onChange={e => setRescueTokenIdx(Number(e.target.value) || 0)}
                      className="flex-1 min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-semibold text-white"
                    >
                      {liquidTokens.map((t, idx) => (
                        <option key={`${t.symbol}_${t.networkId}_${idx}`} value={idx}>
                          {t.symbol} ({t.balance}) • {t.networkId || 'base-mainnet'}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={rescueLoading}
                      onClick={() => {
                        setPinValue('');
                        setPinError('');
                        setPinPrompt({ mode: 'rescue' });
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-4 h-4" />
                      <span>{isId ? 'Evakuasi Aset (PIN)' : 'Rescue Sweep (PIN)'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: AI DEEP SCANNER & BOUNTY REPORT */}
          {activeTab === 'scanner' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#00f0ff]" />
                      <span>{isId ? 'Pemindai Ancaman AI Real-Time' : 'Real-Time AI Threat Scanner'}</span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {isId
                        ? 'Periksa smart contract, calldata approval, signature EIP-712, atau situs dApp sebelum berinteraksi.'
                        : 'Inspect smart contracts, approval calldata, EIP-712 payloads, or dApp URLs before interacting.'}
                    </p>
                  </div>
                  <div className="px-2.5 py-1 rounded-lg bg-[#0d131f] border border-[#202b3d] text-[11px] font-mono text-emerald-300">
                    {policy.tier === 'pro' || globalConfig.deepAuditFeeUsd <= 0
                      ? isId ? 'Gratis (PRO) • +' + globalConfig.shieldPointsPerScan + ' Pts' : 'Free (PRO) • +' + globalConfig.shieldPointsPerScan + ' Pts'
                      : `$${globalConfig.deepAuditFeeUsd.toFixed(2)} • +${globalConfig.shieldPointsPerScan} Pts`}
                  </div>
                </div>

                {/* Type selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'transaction', label: isId ? 'Kontrak / Tx' : 'Contract / Tx', icon: FileCode2 },
                    { id: 'signature', label: isId ? 'Signature' : 'Signature', icon: KeyRound },
                    { id: 'dapp', label: 'URL dApp', icon: Globe }
                  ].map(item => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setScanIntentType(item.id as any)}
                        className={`min-h-[40px] px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border ${
                          scanIntentType === item.id
                            ? 'bg-[#00f0ff]/15 border-[#00f0ff]/45 text-[#00f0ff]'
                            : 'bg-[#0a0f18] border-[#1f293a] text-slate-400 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {scanIntentType !== 'dapp' && (
                  <input
                    type="text"
                    value={scanTargetAddress}
                    onChange={e => setScanTargetAddress(e.target.value)}
                    placeholder={isId ? 'Alamat kontrak atau tujuan (0x...)' : 'Contract or destination address (0x...)'}
                    className="w-full min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                  />
                )}

                {scanIntentType === 'dapp' ? (
                  <input
                    type="text"
                    value={scanUrl}
                    onChange={e => setScanUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff]"
                  />
                ) : (
                  <textarea
                    rows={3}
                    value={scanPayload}
                    onChange={e => setScanPayload(e.target.value)}
                    placeholder={
                      scanIntentType === 'signature'
                        ? isId ? 'Tempel pesan / EIP-712 JSON signature...' : 'Paste message / EIP-712 JSON...'
                        : isId ? 'Tempel calldata hex (opsional, misal 0x095ea7b3...)' : 'Paste hex calldata (optional, e.g. 0x095ea7b3...)'
                    }
                    className="w-full bg-[#0a0f18] border border-[#243042] rounded-xl p-3 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00f0ff] resize-none"
                  />
                )}

                {/* Quick presets for testing */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setScanIntentType('transaction');
                      setScanTargetAddress('0x000000003b367d4c05e8d95b5930e8a6b0360000');
                      setScanPayload('0x095ea7b3000000000000000000000000000000003b367d4c05e8d95b5930e8a6b0360000ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] font-semibold"
                  >
                    {isId ? 'Simulasi Unlimited Drainer' : 'Test Unlimited Drainer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScanIntentType('dapp');
                      setScanUrl('https://claim-airdrop-free-mint-wallet-rectify.xyz');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-semibold"
                  >
                    {isId ? 'Simulasi Web Phishing' : 'Test Phishing URL'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={scanLoading}
                  onClick={handleRunAiScan}
                  className="w-full min-h-[48px] bg-[#00f0ff] hover:bg-[#00d8e6] disabled:opacity-60 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
                >
                  {scanLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                  <span>
                    {scanLoading
                      ? isId ? 'AI Guardian Sedang Menganalisis...' : 'AI Guardian Analyzing...'
                      : isId ? 'Analisis Risiko Sekarang' : 'Run AI Risk Scan'}
                  </span>
                </button>
              </div>

              {/* Scan Result */}
              {scanResult && (
                <div
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    scanResult.riskLevel === 'critical' || scanResult.riskLevel === 'high'
                      ? 'bg-rose-950/35 border-rose-500/45'
                      : scanResult.riskLevel === 'caution'
                      ? 'bg-amber-950/30 border-amber-500/40'
                      : 'bg-emerald-950/30 border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {scanResult.riskLevel === 'safe' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="w-5 h-5 text-rose-400" />
                      )}
                      <span className="text-sm font-extrabold text-white">{scanResult.verdict}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-black/40 text-xs font-mono font-extrabold tabular-nums text-white">
                      {isId ? 'Risiko' : 'Risk'} {scanResult.riskScore}/100
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{scanResult.summary}</p>
                  {scanResult.threats.length > 0 && (
                    <ul className="space-y-1 pt-1">
                      {scanResult.threats.map((th, i) => (
                        <li key={i} className="text-[11px] text-rose-200 flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                          <span>{th}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="text-[10px] text-slate-400 pt-1 border-t border-white/10 flex items-center justify-between">
                    <span>
                      Engine: {scanResult.analyzedBy === 'gemini-ai' ? 'Gemini AI + Firewall' : 'Local Firewall Heuristic'}
                    </span>
                    {scanResult.aiError && <span className="text-amber-300 truncate max-w-[200px]">{scanResult.aiError}</span>}
                  </div>
                </div>
              )}

              {/* Community Drainer Bounty */}
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isId ? 'Lapor Drainer & Dapatkan BROCK' : 'Report Drainer & Earn BROCK'}</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      {isId
                        ? `Bantu blokir alamat penipu global, langsung dapat +${globalConfig.rewardBrockPerReport} BROCK.`
                        : `Submit verified drainer addresses to earn +${globalConfig.rewardBrockPerReport} BROCK.`}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={reportAddress}
                    onChange={e => setReportAddress(e.target.value)}
                    placeholder="0x... / domain-phishing.com"
                    className="min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono text-white placeholder:text-slate-500"
                  />
                  <select
                    value={reportCategory}
                    onChange={e => setReportCategory(e.target.value as any)}
                    className="min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs text-white"
                  >
                    <option value="drainer">Smart Contract Drainer</option>
                    <option value="phishing">Web Phishing / Fake Airdrop</option>
                    <option value="honeypot">Honeypot Token</option>
                    <option value="scam_address">Scam Wallet</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={reportLabel}
                  onChange={e => setReportLabel(e.target.value)}
                  placeholder={isId ? 'Keterangan singkat modus penipuan...' : 'Short threat description...'}
                  className="w-full min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  disabled={reportLoading}
                  onClick={handleReportThreat}
                  className="w-full min-h-[44px] rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-2"
                >
                  {reportLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>
                    {isId
                      ? `Kirim Laporan (+${globalConfig.rewardBrockPerReport} BROCK)`
                      : `Submit Threat Report (+${globalConfig.rewardBrockPerReport} BROCK)`}
                  </span>
                </button>

                {threats.length > 0 && (
                  <div className="pt-2 border-t border-[#1d2737] space-y-1.5 max-h-36 overflow-y-auto">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {isId ? `Blacklist Drainer Aktif (${threats.length})` : `Active Drainer Registry (${threats.length})`}
                    </div>
                    {threats.slice(0, 8).map(th => (
                      <div key={th.address} className="flex items-center justify-between text-[11px] bg-[#0a0f18] px-2.5 py-1.5 rounded-lg border border-[#1f293a]">
                        <span className="font-mono text-rose-300 truncate max-w-[140px]">{th.address}</span>
                        <span className="text-slate-400 truncate ml-2">{th.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: ON-CHAIN APPROVAL SCAN & REVOKE */}
          {activeTab === 'approvals' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {isId ? 'Pindai & Cabut Izin Token (Revoke)' : 'Scan & Revoke Token Approvals'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {isId
                        ? `Cek izin kontrak ERC-20 & delegate SPL Solana. Cabut izin berhadiah +${globalConfig.rewardBrockPerRevoke} BROCK.`
                        : `Check ERC-20 allowances & Solana delegates. Revoking earns +${globalConfig.rewardBrockPerRevoke} BROCK.`}
                    </p>
                  </div>
                </div>

                <input
                  type="text"
                  value={customSpender}
                  onChange={e => setCustomSpender(e.target.value)}
                  placeholder={isId ? 'Alamat Spender Khusus (opsional, 0x...)' : 'Custom spender address (optional, 0x...)'}
                  className="w-full min-h-[44px] bg-[#0a0f18] border border-[#243042] rounded-xl px-3 text-xs font-mono text-white placeholder:text-slate-500"
                />

                <button
                  type="button"
                  disabled={approvalsLoading}
                  onClick={handleScanApprovals}
                  className="w-full min-h-[48px] bg-[#00f0ff] hover:bg-[#00d8e6] disabled:opacity-60 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2"
                >
                  {approvalsLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>
                    {approvalsLoading
                      ? isId ? 'Memindai Allowance On-Chain...' : 'Scanning On-Chain Allowances...'
                      : isId ? 'Pindai Izin Kontrak Sekarang' : 'Scan On-Chain Approvals'}
                  </span>
                </button>
              </div>

              {approvalsScanned && approvals.length === 0 && (
                <div className="p-5 rounded-2xl bg-emerald-950/25 border border-emerald-500/35 text-center space-y-1.5">
                  <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                  <div className="text-sm font-bold text-white">
                    {isId ? 'Bersih! Tidak Ada Izin Berisiko Terdeteksi' : 'Clean! No Active Risky Approvals Found'}
                  </div>
                  <p className="text-xs text-slate-400">
                    {isId
                      ? 'Tidak ada allowance spender aktif di token utama maupun delegate SPL Anda.'
                      : 'No active router allowances or Solana delegates detected.'}
                  </p>
                </div>
              )}

              {approvals.length > 0 && (
                <div className="space-y-2.5">
                  {approvals.map(item => (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                        item.isUnlimited || item.riskLevel === 'critical'
                          ? 'bg-rose-950/25 border-rose-500/40'
                          : 'bg-[#121924] border-[#202b3d]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-extrabold text-white">{item.tokenSymbol}</span>
                          <span className="px-1.5 py-0.5 rounded bg-[#0a0f18] border border-[#243042] text-[10px] font-bold text-slate-300">
                            {item.networkName}
                          </span>
                          {item.isUnlimited && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-extrabold">
                              UNLIMITED
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-300 mt-1 truncate">
                          {item.spenderName} • <span className="font-mono text-slate-400">{item.spenderAddress.slice(0, 8)}...{item.spenderAddress.slice(-6)}</span>
                        </div>
                        <div className="text-[11px] font-mono text-amber-300 mt-0.5">{item.allowanceFormatted}</div>
                      </div>

                      <button
                        type="button"
                        disabled={revokingId === item.id}
                        onClick={() => {
                          setPinValue('');
                          setPinError('');
                          setPinPrompt({ mode: 'revoke', approval: item });
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold shrink-0"
                      >
                        {revokingId === item.id ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          isId ? 'Cabut (Revoke)' : 'Revoke'
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: REWARDS, FEE DISCOUNTS & PRO UPGRADE */}
          {activeTab === 'rewards' && (
            <div className="space-y-4">
              {/* Pro Shield Upgrade Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#141d2e] to-[#0f1622] border border-[#00f0ff]/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#00f0ff]">
                      {policy.tier === 'pro' ? 'PRO SHIELD AKTIF' : 'AI GUARDIAN PRO SHIELD'}
                    </div>
                    <h3 className="text-base font-extrabold text-white mt-0.5">
                      {isId ? 'Proteksi Maksimal + Diskon Fee Swap Terbesar' : 'Maximum Protection + Highest Swap Discount'}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-black font-mono tabular-nums text-white">
                      ${globalConfig.proUpgradeFeeUsd.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-slate-400">{isId ? 'Sekali Aktivasi' : 'One-Time'}</div>
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {isId
                        ? `Diskon Fee Swap naik menjadi ${globalConfig.proSwapFeeDiscountPercent}% (Basic: ${globalConfig.swapFeeDiscountPercent}%)`
                        : `Swap fee discount boosted to ${globalConfig.proSwapFeeDiscountPercent}% (Basic: ${globalConfig.swapFeeDiscountPercent}%)`}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {isId
                        ? `Diskon Biaya Rekber P2P ${globalConfig.rekberFeeDiscountPercent}% otomatis aktif`
                        : `Automatic ${globalConfig.rekberFeeDiscountPercent}% P2P Escrow fee discount`}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {isId
                        ? 'AI Deep Audit Kontrak & Phishing Unlimited Gratis'
                        : 'Unlimited Free AI Deep Contract & Phishing Audits'}
                    </span>
                  </li>
                </ul>

                {policy.tier !== 'pro' && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinValue('');
                      setPinError('');
                      setPinPrompt({ mode: 'upgrade_pro' });
                    }}
                    className="w-full min-h-[48px] rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isId
                        ? `Upgrade ke PRO Shield ($${globalConfig.proUpgradeFeeUsd.toFixed(2)})`
                        : `Upgrade to PRO Shield ($${globalConfig.proUpgradeFeeUsd.toFixed(2)})`}
                    </span>
                  </button>
                )}
              </div>

              {/* Health Bonus 100% Claim */}
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-300" />
                      <span>{isId ? 'Bonus Skor Kesehatan 100%' : '100% Health Score Daily Bonus'}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isId
                        ? `Aktifkan semua proteksi & Brankas Evakuasi hingga 100% untuk klaim +${globalConfig.rewardBrockHealthBonus} BROCK.`
                        : `Reach 100% security score (all shields + Rescue Vault) to claim +${globalConfig.rewardBrockHealthBonus} BROCK.`}
                    </p>
                  </div>
                  <div className="text-sm font-black font-mono tabular-nums text-amber-300 shrink-0">
                    +{globalConfig.rewardBrockHealthBonus} BROCK
                  </div>
                </div>

                <button
                  type="button"
                  disabled={healthScore < 100 || healthBonusClaimedToday || claimingBonus}
                  onClick={handleClaimHealthBonus}
                  className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-[#1a2232] disabled:text-slate-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2"
                >
                  {claimingBonus ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Coins className="w-4 h-4" />}
                  <span>
                    {healthBonusClaimedToday
                      ? isId ? 'Sudah Diklaim Hari Ini' : 'Claimed Today'
                      : healthScore < 100
                      ? isId ? `Skor Saat Ini ${healthScore}% (Butuh 100%)` : `Current Score ${healthScore}% (Need 100%)`
                      : isId ? `Klaim +${globalConfig.rewardBrockHealthBonus} BROCK Sekarang` : `Claim +${globalConfig.rewardBrockHealthBonus} BROCK`}
                  </span>
                </button>
              </div>

              {/* Activity & Fee/Reward Ledger */}
              <div className="p-4 rounded-2xl bg-[#121924] border border-[#202b3d] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#00f0ff]" />
                    <span>{isId ? 'Riwayat Proteksi, Fee & Reward' : 'Protection, Fee & Reward Log'}</span>
                  </h4>
                  <span className="text-[11px] font-mono tabular-nums text-[#00f0ff] font-bold">
                    {policy.shieldPoints} Shield Pts
                  </span>
                </div>

                {logs.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    {isId ? 'Belum ada aktivitas tercatat.' : 'No security logs recorded yet.'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {logs.map(log => (
                      <div key={log.id} className="p-2.5 rounded-xl bg-[#0a0f18] border border-[#1d2737] flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{log.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">{log.detail}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-2">
                            <span>{new Date(log.timestamp).toLocaleString()}</span>
                            {log.txHash && (
                              <span className="font-mono text-[#00f0ff] inline-flex items-center gap-0.5">
                                {log.txHash.slice(0, 8)}... <ExternalLink className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-0.5">
                          {log.brockReward > 0 && (
                            <div className="text-[11px] font-mono font-bold text-amber-300">+{log.brockReward} BROCK</div>
                          )}
                          {log.feeUsd > 0 && (
                            <div className="text-[11px] font-mono font-bold text-slate-300">Fee ${log.feeUsd.toFixed(2)}</div>
                          )}
                          {log.shieldPoints > 0 && (
                            <div className="text-[10px] font-mono text-emerald-400">+{log.shieldPoints} Pts</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Inline Owner PIN Confirmation Modal */}
      {pinPrompt && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#121924] border border-[#263449] rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#00f0ff]" />
                <span>{isId ? 'Verifikasi PIN Pemilik Asli' : 'Owner PIN Verification'}</span>
              </h4>
              <button
                type="button"
                onClick={() => setPinPrompt(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              {pinPrompt.mode === 'unlock_panic'
                ? isId ? 'Masukkan PIN dompet untuk menonaktifkan Panic Lock.' : 'Enter wallet PIN to unlock Panic Lock.'
                : pinPrompt.mode === 'upgrade_pro'
                ? isId ? `Konfirmasi pembayaran $${globalConfig.proUpgradeFeeUsd.toFixed(2)} untuk mengaktifkan PRO Shield.` : `Confirm $${globalConfig.proUpgradeFeeUsd.toFixed(2)} payment for PRO Shield.`
                : pinPrompt.mode === 'rescue'
                ? isId ? 'Masukkan PIN untuk mengeksekusi Evakuasi Darurat ke Brankas Aman.' : 'Enter PIN to execute Emergency Rescue Sweep.'
                : isId ? `Masukkan PIN untuk mencabut izin on-chain ${pinPrompt.approval?.tokenSymbol}.` : `Enter PIN to revoke on-chain ${pinPrompt.approval?.tokenSymbol} approval.`}
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinValue}
              onChange={e => setPinValue(e.target.value)}
              placeholder="PIN (6 digit)"
              className="w-full min-h-[48px] bg-[#0a0f18] border border-[#263449] rounded-xl px-4 text-center text-base font-mono tracking-widest text-white focus:outline-none focus:border-[#00f0ff]"
            />
            {pinError && <div className="text-xs text-rose-400 text-center">{pinError}</div>}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPinPrompt(null)}
                className="min-h-[44px] rounded-xl bg-[#1a2232] text-slate-300 text-xs font-bold"
              >
                {isId ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={pinBusy}
                onClick={executeConfirmedPinAction}
                className="min-h-[44px] rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                {pinBusy && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isId ? 'Konfirmasi' : 'Confirm'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
