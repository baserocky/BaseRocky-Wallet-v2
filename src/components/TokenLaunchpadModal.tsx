import React, { useEffect, useState } from 'react';
import {
  X,
  Rocket,
  Droplets,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Lock,
  AlertTriangle,
  Wallet,
  Copy,
  Sparkles,
  Clock
} from 'lucide-react';
import { DeployedTokenRecord } from '../types';
import { useWallet } from '../context/WalletContext';
import { SUPPORTED_NETWORKS, getExplorerTokenUrl, getExplorerTxUrl } from '../services/networks';
import { MASTER_DEVELOPER_WALLET } from '../services/developerAuth';
import { NativeBridge } from '../services/nativeBridge';
import {
  EVM_V2_DEX_ROUTERS,
  addRealOnChainLiquidityV2,
  fetchRealTokenAndNativeBalances,
  getExternalDexLiquidityUrl,
  getNetworkLaunchpadFee,
  payLaunchpadFeeOnChain,
  submitFuturesListingRequestOnServer,
  submitTokenPresaleOnServer,
  syncLaunchpadFeesFromServer
} from '../services/tokenLaunchpadService';
import { createPoolOnServer } from '../services/liquidity';
import { saveCachedDexListings, getCachedDexListings, DexListedMemecoin } from '../services/smartDexListingService';
import confetti from 'canvas-confetti';

export type LaunchpadTab = 'presale' | 'dex' | 'futures';

interface TokenLaunchpadModalProps {
  token: DeployedTokenRecord;
  initialTab?: LaunchpadTab;
  onClose: () => void;
  onOpenPresaleView?: () => void;
  onOpenFuturesView?: () => void;
}

export const TokenLaunchpadModal: React.FC<TokenLaunchpadModalProps> = ({
  token,
  initialTab = 'presale',
  onClose,
  onOpenPresaleView,
  onOpenFuturesView
}) => {
  const { activeAccount, exportPrivateKey, settings, showToast, fetchServerPresaleCampaigns } = useWallet();
  const [activeTab, setActiveTab] = useState<LaunchpadTab>(initialTab);
  const [pin, setPin] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const netDef = SUPPORTED_NETWORKS[token.networkId] || SUPPORTED_NETWORKS['base-mainnet'];
  const treasuryAddr = settings?.protocolFee?.feeRecipientAddress || MASTER_DEVELOPER_WALLET;
  const v2Router = EVM_V2_DEX_ROUTERS[token.networkId];
  const isEvm = token.networkId !== 'solana';
  const walletAddr = activeAccount?.address || '';

  const [feeCfg, setFeeCfg] = useState(() => getNetworkLaunchpadFee(token.networkId));
  const [realNativeBal, setRealNativeBal] = useState<number | null>(null);
  const [realTokenBal, setRealTokenBal] = useState<number | null>(null);
  const [tokenDecimals, setTokenDecimals] = useState<number>(token.decimals || 18);
  const [isLoadingBal, setIsLoadingBal] = useState(false);

  // Presale form
  const [presalePriceUsd, setPresalePriceUsd] = useState('0.0001');
  const [listingPriceUsd, setListingPriceUsd] = useState('0.0002');
  const [softCapEth, setSoftCapEth] = useState('1');
  const [hardCapEth, setHardCapEth] = useState('10');
  const [minBuyEth, setMinBuyEth] = useState('0.01');
  const [maxBuyEth, setMaxBuyEth] = useState('5');
  const [durationDays, setDurationDays] = useState('7');
  const [presaleReceiver, setPresaleReceiver] = useState(walletAddr || token.creatorAddress);
  const [presaleResult, setPresaleResult] = useState<{ feeTxHash: string; explorerUrl: string; campaignId?: string } | null>(null);

  // DEX real liquidity form
  const [lpTokenAmount, setLpTokenAmount] = useState('100000');
  const [lpNativeAmount, setLpNativeAmount] = useState('0.01');
  const [lpSlippage, setLpSlippage] = useState('2');
  const [dexResult, setDexResult] = useState<{
    txHash: string;
    approveTxHash?: string;
    feeTxHash?: string;
    pairAddress: string;
    routerName: string;
    explorerUrl: string;
    pairExplorerUrl?: string;
  } | null>(null);

  // Futures listing form
  const [futInitPrice, setFutInitPrice] = useState('0.0002');
  const [futMaxLev, setFutMaxLev] = useState('20');
  const [futCreatorShare, setFutCreatorShare] = useState('25');
  const [futResult, setFutResult] = useState<{ feeTxHash: string; explorerUrl: string; requestId?: string } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (walletAddr && !presaleReceiver) {
      setPresaleReceiver(walletAddr);
    }
  }, [walletAddr]);

  const loadBalancesAndFees = async () => {
    setIsLoadingBal(true);
    try {
      const feesMap = await syncLaunchpadFeesFromServer();
      if (feesMap[token.networkId]) {
        setFeeCfg(feesMap[token.networkId]);
      }
      if (isEvm && walletAddr) {
        const res = await fetchRealTokenAndNativeBalances({
          networkId: token.networkId,
          walletAddress: walletAddr,
          tokenAddress: token.contractAddress,
          fallbackDecimals: token.decimals || 18
        });
        setRealNativeBal(res.nativeBalance);
        setRealTokenBal(res.tokenBalance);
        setTokenDecimals(res.decimals);
      }
    } catch {
      // keep previous UI state
    } finally {
      setIsLoadingBal(false);
    }
  };

  useEffect(() => {
    loadBalancesAndFees();
  }, [token.contractAddress, token.networkId, walletAddr]);

  const resolvePrivateKey = async (): Promise<string> => {
    if (!activeAccount?.id) {
      throw new Error('Dompet tidak ditemukan. Pastikan dompet sudah aktif.');
    }
    if (!pin.trim()) {
      throw new Error('Masukkan PIN dompet Anda untuk menandatangani transaksi on-chain.');
    }
    try {
      return await exportPrivateKey(activeAccount.id, pin.trim());
    } catch {
      throw new Error('PIN dompet salah. Periksa kembali PIN Anda.');
    }
  };

  const presaleFee = feeCfg.isEnabled ? feeCfg.presaleListingFee : 0;
  const dexFee = feeCfg.isEnabled ? feeCfg.dexListingFee : 0;
  const futuresFee = feeCfg.isEnabled ? feeCfg.futuresListingFee : 0;

  const estTokenUsd = (() => {
    const tAmt = parseFloat(lpTokenAmount) || 0;
    const nAmt = parseFloat(lpNativeAmount) || 0;
    const nativeUsd = netDef.currencySymbol === 'BNB' ? 580 : netDef.currencySymbol === 'AVAX' ? 28 : netDef.currencySymbol === 'POL' ? 0.45 : 2650;
    if (tAmt <= 0 || nAmt <= 0) return 0;
    return (nAmt * nativeUsd) / tAmt;
  })();

  const handleLaunchPresale = async () => {
    setErrorMsg('');
    if (!isEvm) {
      setErrorMsg('Pembayaran fee launchpad presale otomatis saat ini khusus jaringan EVM (Base/ETH/BSC/Arbitrum/Polygon/Optimism/Avalanche).');
      return;
    }
    if (!presaleReceiver.trim().startsWith('0x') || presaleReceiver.trim().length !== 42) {
      setErrorMsg('Alamat dompet penerima dana presale tidak valid.');
      return;
    }
    setIsBusy(true);
    try {
      const pk = await resolvePrivateKey();
      setStatusMsg(presaleFee > 0 ? `Mengirim biaya launchpad presale (${presaleFee} ${netDef.currencySymbol}) on-chain...` : 'Menyiapkan pengajuan presale...');
      const feeRes = await payLaunchpadFeeOnChain({
        networkId: token.networkId,
        privateKey: pk,
        amount: presaleFee,
        recipient: treasuryAddr,
        label: 'biaya Launchpad Presale'
      });

      setStatusMsg('Mendaftarkan pengajuan presale ke server & antrian verifikasi admin...');
      const apiRes = await submitTokenPresaleOnServer({
        tokenName: token.name,
        tokenSymbol: token.symbol,
        tokenContractAddress: token.contractAddress,
        networkId: token.networkId,
        tokenDecimals,
        totalSupply: token.totalSupply,
        presalePriceUsd: parseFloat(presalePriceUsd) || 0.0001,
        listingPriceUsd: parseFloat(listingPriceUsd) || 0.0002,
        softCapEth: parseFloat(softCapEth) || 1,
        hardCapEth: parseFloat(hardCapEth) || 10,
        minBuyEth: parseFloat(minBuyEth) || 0.01,
        maxBuyEth: parseFloat(maxBuyEth) || 5,
        durationDays: parseInt(durationDays, 10) || 7,
        treasuryRecipientAddress: presaleReceiver.trim(),
        submitterAddress: walletAddr,
        logoUrl: token.logoUrl,
        description: token.description,
        website: token.website,
        telegram: token.telegram,
        twitter: token.twitter,
        devFeePaidAmount: feeRes.amount,
        devFeePaidCurrency: feeRes.currencySymbol,
        devFeeTxHash: feeRes.txHash
      });

      if (!apiRes?.success) {
        throw new Error(apiRes?.message || 'Gagal menyimpan pengajuan presale ke server.');
      }

      setPresaleResult({
        feeTxHash: feeRes.txHash,
        explorerUrl: feeRes.explorerUrl,
        campaignId: apiRes.campaign?.id
      });
      await fetchServerPresaleCampaigns?.().catch(() => {});
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.55 } });
      showToast({
        type: 'success',
        title: `Presale ${token.symbol} Diajukan!`,
        message: 'Fee on-chain terkonfirmasi. Menunggu persetujuan Admin agar tampil aktif ke semua user.'
      });
      loadBalancesAndFees().catch(() => {});
    } catch (e: any) {
      setErrorMsg(e?.shortMessage || e?.reason || e?.message || 'Gagal mengajukan presale.');
    } finally {
      setIsBusy(false);
      setStatusMsg('');
    }
  };

  const handleAddRealDexLiquidity = async () => {
    setErrorMsg('');
    if (!v2Router) {
      setErrorMsg(`Router likuiditas V2 otomatis belum tersedia untuk ${netDef.name}. Gunakan tombol Buka DEX Eksternal di bawah.`);
      return;
    }
    setIsBusy(true);
    try {
      const pk = await resolvePrivateKey();
      let feeTxHash = '';
      if (dexFee > 0) {
        setStatusMsg(`Membayar biaya listing DEX Aggregator (${dexFee} ${netDef.currencySymbol}) on-chain...`);
        const feeRes = await payLaunchpadFeeOnChain({
          networkId: token.networkId,
          privateKey: pk,
          amount: dexFee,
          recipient: treasuryAddr,
          label: 'biaya listing DEX Aggregator'
        });
        feeTxHash = feeRes.txHash;
      }

      const lpRes = await addRealOnChainLiquidityV2({
        networkId: token.networkId,
        privateKey: pk,
        tokenAddress: token.contractAddress,
        tokenDecimals,
        tokenAmount: lpTokenAmount,
        nativeAmount: lpNativeAmount,
        slippagePercent: parseFloat(lpSlippage) || 2,
        onProgress: (m) => setStatusMsg(m)
      });

      setStatusMsg('Mendaftarkan pool nyata ke DEX Aggregator Rocky Wallet...');
      const nativeUsd = netDef.currencySymbol === 'BNB' ? 580 : netDef.currencySymbol === 'AVAX' ? 28 : netDef.currencySymbol === 'POL' ? 0.45 : 2650;
      const calcPrice = lpRes.tokenAmount > 0 ? (lpRes.nativeAmount * nativeUsd) / lpRes.tokenAmount : 0.0001;

      await createPoolOnServer({
        pairName: `${token.symbol.toUpperCase()}/${lpRes.nativeSymbol}`,
        tokenA: {
          symbol: token.symbol.toUpperCase(),
          name: token.name,
          address: token.contractAddress,
          reserve: lpRes.tokenAmount.toString(),
          priceUsd: calcPrice
        },
        tokenB: {
          symbol: lpRes.nativeSymbol,
          name: netDef.name,
          address: v2Router.wrappedNativeAddress,
          reserve: lpRes.nativeAmount.toString(),
          priceUsd: nativeUsd
        },
        networkId: token.networkId,
        userAddress: walletAddr,
        poolFeePercent: 0.30,
        isOnChain: true,
        txHash: lpRes.txHash,
        pairAddress: lpRes.pairAddress,
        routerName: lpRes.routerName,
        feeTxHash
      } as any).catch(() => {});

      // Register in smart DEX radar cache immediately so it shows inside Aggregator listings
      const existing = getCachedDexListings();
      const liqUsd = lpRes.nativeAmount * nativeUsd * 2;
      const entry: DexListedMemecoin = {
        id: `${token.networkId}-${token.contractAddress.toLowerCase()}`,
        symbol: token.symbol.toUpperCase(),
        name: token.name,
        address: token.contractAddress,
        networkId: token.networkId,
        networkName: netDef.name,
        chainId: token.networkId === 'base-mainnet' ? 'base' : token.networkId,
        dexId: lpRes.routerName.toLowerCase().replace(/[^a-z0-9]/g, ''),
        dexName: lpRes.routerName,
        pairAddress: lpRes.pairAddress || undefined,
        priceUsd: calcPrice,
        priceIdr: Math.round(calcPrice * 16350 * 100) / 100,
        change5m: 0,
        change1h: 0,
        change24h: 0,
        volume24hUsd: 0,
        liquidityUsd: liqUsd,
        marketCapUsd: calcPrice * (parseFloat((token.totalSupply || '0').replace(/,/g, '')) || 0),
        listedAt: Date.now(),
        listedAgoFormatted: 'Baru saja',
        logoUrl: token.logoUrl || '/baserocky.png',
        dexScreenerUrl: `https://dexscreener.com/${token.networkId === 'base-mainnet' ? 'base' : token.networkId}/${lpRes.pairAddress || token.contractAddress}`,
        dexSwapUrl: getExternalDexLiquidityUrl(token.networkId, token.contractAddress),
        isRealOnChain: true,
        safetyScore: 95,
        safetyBadges: ['Real On-Chain LP', lpRes.routerName],
        description: token.description,
        isNew: true,
        isTrending: false
      };
      saveCachedDexListings([entry, ...existing.filter(x => x.address.toLowerCase() !== token.contractAddress.toLowerCase())]);

      setDexResult({
        txHash: lpRes.txHash,
        approveTxHash: lpRes.approveTxHash,
        feeTxHash: feeTxHash || undefined,
        pairAddress: lpRes.pairAddress,
        routerName: lpRes.routerName,
        explorerUrl: lpRes.explorerUrl,
        pairExplorerUrl: lpRes.pairExplorerUrl
      });

      confetti({ particleCount: 110, spread: 80, origin: { y: 0.55 } });
      showToast({
        type: 'success',
        title: `Likuiditas Nyata ${token.symbol}/${lpRes.nativeSymbol} Aktif!`,
        message: `LP telah masuk ke ${lpRes.routerName} & terdaftar di DEX Aggregator Rocky Wallet.`
      });
      loadBalancesAndFees().catch(() => {});
    } catch (e: any) {
      setErrorMsg(e?.shortMessage || e?.reason || e?.message || 'Gagal menambah likuiditas on-chain.');
    } finally {
      setIsBusy(false);
      setStatusMsg('');
    }
  };

  const handleSubmitFuturesListing = async () => {
    setErrorMsg('');
    if (!isEvm) {
      setErrorMsg('Pembayaran fee listing Market Futures otomatis saat ini khusus jaringan EVM.');
      return;
    }
    const initP = parseFloat(futInitPrice);
    if (isNaN(initP) || initP <= 0) {
      setErrorMsg('Harga awal Futures (USD) harus lebih besar dari 0.');
      return;
    }
    setIsBusy(true);
    try {
      const pk = await resolvePrivateKey();
      setStatusMsg(futuresFee > 0 ? `Mengirim biaya listing Market Futures (${futuresFee} ${netDef.currencySymbol}) on-chain...` : 'Mengirim pengajuan listing Futures...');
      const feeRes = await payLaunchpadFeeOnChain({
        networkId: token.networkId,
        privateKey: pk,
        amount: futuresFee,
        recipient: treasuryAddr,
        label: 'biaya listing Market Futures'
      });

      setStatusMsg('Menyimpan pengajuan ke antrian Approval Admin Market Futures...');
      const apiRes = await submitFuturesListingRequestOnServer({
        symbol: token.symbol,
        name: token.name,
        networkId: token.networkId,
        contractAddress: token.contractAddress,
        initialPriceUsd: initP,
        maxLeverage: parseInt(futMaxLev, 10) || 20,
        logoUrl: token.logoUrl,
        description: token.description,
        creatorWalletAddress: walletAddr,
        creatorFeeSharePercent: Math.max(0, Math.min(50, parseInt(futCreatorShare, 10) || 25)),
        feePaidAmount: feeRes.amount,
        feePaidCurrency: feeRes.currencySymbol,
        feeTxHash: feeRes.txHash
      });

      if (!apiRes?.success) {
        throw new Error(apiRes?.message || 'Gagal mengirim pengajuan listing Market Futures.');
      }

      setFutResult({
        feeTxHash: feeRes.txHash,
        explorerUrl: feeRes.explorerUrl,
        requestId: apiRes.request?.id
      });
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.55 } });
      showToast({
        type: 'success',
        title: `${token.symbol}/USDT Diajukan ke Futures!`,
        message: 'Biaya listing on-chain terkonfirmasi. Admin dapat langsung menyetujui agar pair aktif global.'
      });
      loadBalancesAndFees().catch(() => {});
    } catch (e: any) {
      setErrorMsg(e?.shortMessage || e?.reason || e?.message || 'Gagal mengajukan listing Market Futures.');
    } finally {
      setIsBusy(false);
      setStatusMsg('');
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-[#0d1117] border border-[#212835] rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-[#212835] flex items-center justify-between gap-2 bg-[#121923]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={token.logoUrl || '/baserocky.png'}
              alt={token.symbol}
              className="w-9 h-9 rounded-full object-cover border border-[#00f0ff]/40 shrink-0"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/baserocky.png'; }}
            />
            <div className="min-w-0">
              <div className="text-sm font-black text-white flex items-center gap-1.5 truncate">
                <span>Launchpad {token.symbol}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#00f0ff]/15 text-[#00f0ff] font-mono">
                  {netDef.shortName || netDef.name}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">
                {token.contractAddress}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-[#1a2230] hover:bg-[#243044] text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="grid grid-cols-3 gap-1.5 p-2.5 bg-[#0b1017] border-b border-[#212835]">
          <button
            type="button"
            onClick={() => { setActiveTab('presale'); setErrorMsg(''); }}
            className={`py-2 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
              activeTab === 'presale' ? 'bg-amber-400 text-black' : 'bg-[#161c24] text-slate-400 hover:text-white'
            }`}
          >
            <Rocket className="w-3.5 h-3.5 shrink-0" />
            <span>Presale</span>
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('dex'); setErrorMsg(''); }}
            className={`py-2 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
              activeTab === 'dex' ? 'bg-[#00f0ff] text-black' : 'bg-[#161c24] text-slate-400 hover:text-white'
            }`}
          >
            <Droplets className="w-3.5 h-3.5 shrink-0" />
            <span>DEX &amp; LP</span>
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('futures'); setErrorMsg(''); }}
            className={`py-2 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
              activeTab === 'futures' ? 'bg-emerald-400 text-black' : 'bg-[#161c24] text-slate-400 hover:text-white'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span>Futures</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1 text-xs">
          {/* Live on-chain wallet balances */}
          <div className="p-3 rounded-2xl bg-[#161c24] border border-[#212835] flex items-center justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Wallet className="w-3 h-3 text-[#00f0ff]" />
                <span>Saldo On-Chain Asli ({netDef.shortName || netDef.name})</span>
              </div>
              <div className="font-mono text-white font-bold flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                <span>{realNativeBal !== null ? `${realNativeBal.toFixed(5)} ${netDef.currencySymbol}` : (isEvm ? '...' : 'N/A')}</span>
                <span className="text-[#00f0ff]">
                  {realTokenBal !== null ? `${realTokenBal.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${token.symbol}` : (isEvm ? '...' : 'N/A')}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={loadBalancesAndFees}
              disabled={isLoadingBal}
              className="p-2 rounded-xl bg-[#0d1117] border border-[#212835] text-slate-300 hover:text-white"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingBal ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* TAB 1: PRESALE */}
          {activeTab === 'presale' && (
            presaleResult ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <div className="text-sm font-black text-white">Presale {token.symbol} Berhasil Diajukan!</div>
                <p className="text-[11px] text-slate-300">
                  Biaya launchpad telah terkonfirmasi on-chain. Pengajuan Anda sekarang masuk ke <strong>Antrian Approval Admin</strong> di Developer Control Hub.
                </p>
                {presaleResult.feeTxHash && (
                  <a
                    href={presaleResult.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#00f0ff] hover:underline"
                  >
                    <span>Bukti Fee On-Chain: {presaleResult.feeTxHash.slice(0, 10)}...{presaleResult.feeTxHash.slice(-6)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <div className="flex gap-2 pt-1">
                  {onOpenPresaleView && (
                    <button
                      type="button"
                      onClick={() => { onOpenPresaleView(); onClose(); }}
                      className="flex-1 py-2.5 rounded-xl bg-amber-400 text-black font-extrabold text-xs"
                    >
                      Lihat Halaman Presale
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-2.5 rounded-xl bg-[#161c24] border border-[#212835] text-white font-bold text-xs"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
                  <Clock className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>
                    Token buatan Anda langsung dapat membuka kampanye <strong>Presale</strong> dengan biaya tambahan{' '}
                    <strong className="font-mono text-white">{presaleFee} {netDef.currencySymbol}</strong> ke treasury developer. Setelah fee on-chain terkirim, admin menyetujui kampanye agar tampil live ke semua user.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-400 font-semibold">Harga Presale (USD)</span>
                    <input value={presalePriceUsd} onChange={e => setPresalePriceUsd(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none" />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-400 font-semibold">Harga Listing (USD)</span>
                    <input value={listingPriceUsd} onChange={e => setListingPriceUsd(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none" />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-400 font-semibold">Soft Cap ({netDef.currencySymbol})</span>
                    <input value={softCapEth} onChange={e => setSoftCapEth(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none" />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-400 font-semibold">Hard Cap ({netDef.currencySymbol})</span>
                    <input value={hardCapEth} onChange={e => setHardCapEth(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none" />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-400 font-semibold">Min Beli ({netDef.currencySymbol})</span>
                    <input value={minBuyEth} onChange={e => setMinBuyEth(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none" />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] text-slate-400 font-semibold">Durasi (Hari)</span>
                    <input value={durationDays} onChange={e => setDurationDays(e.target.value)} type="number" min={1} max={90} className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-amber-400 focus:outline-none" />
                  </label>
                </div>

                <label className="space-y-1 block">
                  <span className="text-[11px] text-slate-400 font-semibold">Dompet Penerima Dana Presale (Owner)</span>
                  <input value={presaleReceiver} onChange={e => setPresaleReceiver(e.target.value)} type="text" placeholder="0x..." className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-[11px] text-white focus:border-amber-400 focus:outline-none" />
                </label>

                <label className="space-y-1 block">
                  <span className="text-[11px] text-[#00f0ff] font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>PIN Dompet (Tanda Tangan Biaya On-Chain)</span>
                  </span>
                  <input value={pin} onChange={e => setPin(e.target.value)} type="password" inputMode="numeric" placeholder="Masukkan PIN dompet..." className="w-full bg-[#161c24] border border-[#00f0ff]/30 rounded-xl px-3 py-2 text-white focus:border-[#00f0ff] focus:outline-none" />
                </label>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleLaunchPresale}
                  className="w-full py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black font-extrabold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  {isBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                  <span>Ajukan Presale (Fee {presaleFee} {netDef.currencySymbol} + Gas)</span>
                </button>
              </div>
            )
          )}

          {/* TAB 2: DEX AGGREGATOR & REAL ON-CHAIN LIQUIDITY */}
          {activeTab === 'dex' && (
            dexResult ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2.5 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <div className="text-sm font-black text-white">Likuiditas On-Chain Berhasil Disetor!</div>
                <p className="text-[11px] text-slate-300">
                  Token <strong>{token.symbol}</strong> sudah memiliki likuiditas nyata di <strong>{dexResult.routerName}</strong> dan terdaftar di DEX Aggregator.
                </p>
                <div className="p-2.5 rounded-xl bg-[#0d1117] border border-[#212835] text-left space-y-1.5 text-[11px] font-mono">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Tx Likuiditas:</span>
                    <a href={dexResult.explorerUrl} target="_blank" rel="noopener noreferrer" className="text-[#00f0ff] hover:underline flex items-center gap-1">
                      <span>{dexResult.txHash.slice(0, 8)}...{dexResult.txHash.slice(-6)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  {dexResult.pairAddress && (
                    <div className="flex justify-between gap-2 items-center">
                      <span className="text-slate-400">LP Pair:</span>
                      <button
                        type="button"
                        onClick={() => { NativeBridge.copyToClipboard(dexResult.pairAddress); showToast({ type: 'info', title: 'Disalin', message: dexResult.pairAddress }); }}
                        className="text-emerald-400 flex items-center gap-1"
                      >
                        <span>{dexResult.pairAddress.slice(0, 8)}...{dexResult.pairAddress.slice(-6)}</span>
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {dexResult.feeTxHash && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Tx Fee Listing:</span>
                      <a href={getExplorerTxUrl(token.networkId, dexResult.feeTxHash)} target="_blank" rel="noopener noreferrer" className="text-amber-400 hover:underline flex items-center gap-1">
                        <span>{dexResult.feeTxHash.slice(0, 8)}...{dexResult.feeTxHash.slice(-6)}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
                <button type="button" onClick={onClose} className="w-full py-2.5 rounded-xl bg-[#00f0ff] text-black font-extrabold text-xs">
                  Selesai
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {v2Router ? (
                  <div className="p-3 rounded-2xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[11px] text-cyan-100 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-[#00f0ff]">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Real On-Chain Liquidity via {v2Router.dexName}</span>
                    </div>
                    <p className="text-slate-300">
                      Menjalankan <code>approve()</code> + <code>addLiquidityETH()</code> langsung ke smart contract router resmi. LP token asli dicetak ke dompet Anda. Biaya listing DEX Aggregator:{' '}
                      <strong className="font-mono text-white">{dexFee} {netDef.currencySymbol}</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 space-y-2">
                    <div>Router V2 otomatis belum tersedia untuk <strong>{netDef.name}</strong>. Tambahkan likuiditas nyata langsung melalui DEX resmi:</div>
                    <a
                      href={getExternalDexLiquidityUrl(token.networkId, token.contractAddress)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-black font-bold"
                    >
                      <span>Buka DEX Resmi</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {v2Router && (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="space-y-1 block">
                        <span className="text-[11px] text-slate-400 font-semibold">Jumlah {token.symbol}</span>
                        <input value={lpTokenAmount} onChange={e => setLpTokenAmount(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-[#00f0ff] focus:outline-none" />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-[11px] text-slate-400 font-semibold">Pasangan {v2Router.nativeSymbol}</span>
                        <input value={lpNativeAmount} onChange={e => setLpNativeAmount(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-3 py-2 font-mono text-white focus:border-[#00f0ff] focus:outline-none" />
                      </label>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#161c24] border border-[#212835] flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Estimasi Harga Awal:</span>
                      <span className="font-mono font-bold text-emerald-400">
                        ${estTokenUsd > 0 ? (estTokenUsd < 0.0001 ? estTokenUsd.toExponential(3) : estTokenUsd.toFixed(6)) : '0'} / {token.symbol}
                      </span>
                    </div>

                    <label className="space-y-1 block">
                      <span className="text-[11px] text-[#00f0ff] font-bold flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>PIN Dompet (Tanda Tangan Fee + Approve + Add Liquidity)</span>
                      </span>
                      <input value={pin} onChange={e => setPin(e.target.value)} type="password" inputMode="numeric" placeholder="Masukkan PIN dompet..." className="w-full bg-[#161c24] border border-[#00f0ff]/30 rounded-xl px-3 py-2 text-white focus:border-[#00f0ff] focus:outline-none" />
                    </label>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleAddRealDexLiquidity}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#00f0ff] to-[#00ffa3] disabled:opacity-50 text-black font-extrabold text-xs flex items-center justify-center gap-2 transition-all"
                    >
                      {isBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Droplets className="w-4 h-4" />}
                      <span>Setor Likuiditas Nyata (Fee {dexFee} {netDef.currencySymbol} + Gas)</span>
                    </button>

                    <a
                      href={getExternalDexLiquidityUrl(token.networkId, token.contractAddress)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 rounded-xl bg-[#161c24] border border-[#212835] text-slate-300 hover:text-white font-semibold text-[11px] flex items-center justify-center gap-1.5"
                    >
                      <span>Atau Buka Langsung di {v2Router.dexName}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>
            )
          )}

          {/* TAB 3: FUTURES MARKET LISTING */}
          {activeTab === 'futures' && (
            futResult ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <div className="text-sm font-black text-white">Pair {token.symbol}/USDT Diajukan!</div>
                <p className="text-[11px] text-slate-300">
                  Biaya listing Futures terkonfirmasi on-chain. Admin Rocky Wallet akan menyetujui dari menu <strong>Admin Futures Market</strong> agar pair aktif untuk seluruh user global dengan bagi hasil trading fee ke wallet Anda.
                </p>
                {futResult.feeTxHash && (
                  <a
                    href={futResult.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#00f0ff] hover:underline"
                  >
                    <span>Tx Fee: {futResult.feeTxHash.slice(0, 10)}...{futResult.feeTxHash.slice(-6)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <div className="flex gap-2 pt-1">
                  {onOpenFuturesView && (
                    <button
                      type="button"
                      onClick={() => { onOpenFuturesView(); onClose(); }}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-400 text-black font-extrabold text-xs"
                    >
                      Buka Market Futures
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-2.5 rounded-xl bg-[#161c24] border border-[#212835] text-white font-bold text-xs"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-100 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                  <span>
                    Daftarkan pair perpetual <strong>{token.symbol}/USDT</strong> langsung ke Market Futures Rocky Wallet. Biaya listing:{' '}
                    <strong className="font-mono text-white">{futuresFee} {netDef.currencySymbol}</strong>. Anda juga bisa menentukan porsi bagi hasil trading fee kreator.
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1 block col-span-1">
                    <span className="text-[11px] text-slate-400 font-semibold">Harga Awal ($)</span>
                    <input value={futInitPrice} onChange={e => setFutInitPrice(e.target.value)} type="number" step="any" className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-2.5 py-2 font-mono text-white focus:border-emerald-400 focus:outline-none" />
                  </label>
                  <label className="space-y-1 block col-span-1">
                    <span className="text-[11px] text-slate-400 font-semibold">Max Leverage</span>
                    <select value={futMaxLev} onChange={e => setFutMaxLev(e.target.value)} className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-2 py-2 font-mono text-white focus:border-emerald-400 focus:outline-none">
                      <option value="5">5x</option>
                      <option value="10">10x</option>
                      <option value="20">20x</option>
                      <option value="25">25x</option>
                      <option value="50">50x</option>
                    </select>
                  </label>
                  <label className="space-y-1 block col-span-1">
                    <span className="text-[11px] text-slate-400 font-semibold">Share Fee (%)</span>
                    <input value={futCreatorShare} onChange={e => setFutCreatorShare(e.target.value)} type="number" min={0} max={50} className="w-full bg-[#161c24] border border-[#212835] rounded-xl px-2.5 py-2 font-mono text-white focus:border-emerald-400 focus:outline-none" />
                  </label>
                </div>

                <div className="p-2.5 rounded-xl bg-[#161c24] border border-[#212835] text-[11px] flex justify-between items-center text-slate-300">
                  <span>Wallet Penerima Bagi Hasil:</span>
                  <span className="font-mono text-emerald-400">{walletAddr ? `${walletAddr.slice(0, 8)}...${walletAddr.slice(-6)}` : '-'}</span>
                </div>

                <label className="space-y-1 block">
                  <span className="text-[11px] text-[#00f0ff] font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>PIN Dompet (Tanda Tangan Biaya Listing On-Chain)</span>
                  </span>
                  <input value={pin} onChange={e => setPin(e.target.value)} type="password" inputMode="numeric" placeholder="Masukkan PIN dompet..." className="w-full bg-[#161c24] border border-[#00f0ff]/30 rounded-xl px-3 py-2 text-white focus:border-[#00f0ff] focus:outline-none" />
                </label>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleSubmitFuturesListing}
                  className="w-full py-3.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-black font-extrabold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  {isBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
                  <span>Ajukan Listing Futures (Fee {futuresFee} {netDef.currencySymbol} + Gas)</span>
                </button>
              </div>
            )
          )}

          {/* Status & Error */}
          {isBusy && statusMsg && (
            <div className="p-3 rounded-xl bg-[#00f0ff]/10 border border-[#00f0ff]/30 text-[#00f0ff] text-[11px] flex items-center gap-2 animate-pulse">
              <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer Treasury info */}
          <div className="pt-1 text-[10px] text-slate-500 flex items-center justify-between font-mono border-t border-[#212835]">
            <span>Treasury Dev:</span>
            <a
              href={getExplorerTokenUrl(token.networkId, treasuryAddr).replace('/token/', '/address/')}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-300"
            >
              {treasuryAddr.slice(0, 8)}...{treasuryAddr.slice(-6)}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
