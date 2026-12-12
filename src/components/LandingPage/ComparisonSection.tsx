import React from 'react';
import { Check, X, Sparkles } from 'lucide-react';
import { BaseRockyLogo } from '../BaseRockyLogo';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

export const ComparisonSection: React.FC = () => {
  const { language } = useLandingLanguage();
  const isId = language === 'id';

  const features = [
    {
      title: isId
        ? 'Deposit QRIS Indonesia Instan (BCA, Mandiri, Dana, GoPay)'
        : 'Instant Indonesian QRIS Deposit (BCA, Mandiri, Dana, GoPay)',
      baserocky: true,
      standardWallet: false,
      cex: false
    },
    {
      title: isId
        ? 'Trading Perpetual Futures Terpadu (hingga 100x)'
        : 'Integrated Perpetual Futures Trading (up to 100x)',
      baserocky: true,
      standardWallet: false,
      cex: true
    },
    {
      title: isId
        ? 'Self-Custody (Anda memegang private key & seed phrase sendiri)'
        : 'Self-Custody (You own your private keys & seed phrase)',
      baserocky: true,
      standardWallet: true,
      cex: false
    },
    {
      title: isId
        ? 'Tanpa KYC / Tidak Memerlukan Dokumen Identitas'
        : 'Zero KYC / No Identity Document Required',
      baserocky: true,
      standardWallet: true,
      cex: false
    },
    {
      title: isId
        ? 'Backup Brankas Cloud Google Drive Terenkripsi Otomatis'
        : 'Automated Google Drive Encrypted Cloud Vault Backup',
      baserocky: true,
      standardWallet: false,
      cex: false
    },
    {
      title: isId
        ? 'Biaya Gas Ultra-Rendah di Base Mainnet (< $0.01 per transaksi)'
        : 'Ultra-low Gas Fees on Base Mainnet (< $0.01 per tx)',
      baserocky: true,
      standardWallet: true,
      cex: false
    },
    {
      title: isId
        ? 'Unduh APK Android & Progressive Web App Langsung'
        : 'Direct Android APK & Progressive Web App Download',
      baserocky: true,
      standardWallet: false,
      cex: true
    }
  ];

  return (
    <section className="py-20 bg-[#0c0e12] border-t border-[#18202c]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-bold text-emerald-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isId ? 'Mengapa Memilih BaseRocky' : 'Why Choose BaseRocky'}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white">
            {isId ? 'Dirancang untuk trader DeFi modern.' : 'Built for modern DeFi traders.'}
          </h2>
          <p className="text-sm text-slate-400">
            {isId
              ? 'Bandingkan BaseRocky Wallet dengan dompet lama dan bursa terpusat.'
              : 'Compare BaseRocky Wallet with legacy wallets and centralized exchanges.'}
          </p>
        </div>

        {/* Comparison Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#212b3c]">
                <th className="py-4 px-4 text-xs font-semibold text-slate-400 w-2/5">
                  {isId ? 'Kemampuan' : 'Capability'}
                </th>
                <th className="py-4 px-4 text-center bg-[#00f0ff]/10 rounded-t-2xl border-t border-x border-[#00f0ff]/30 w-1/5">
                  <div className="flex items-center justify-center gap-2">
                    <BaseRockyLogo size={22} showGlow={false} />
                    <span className="font-extrabold text-[#00f0ff] text-sm">BaseRocky</span>
                  </div>
                </th>
                <th className="py-4 px-4 text-center text-xs font-semibold text-slate-400 w-1/5">
                  {isId ? 'Dompet Standar' : 'Standard Wallets'}
                </th>
                <th className="py-4 px-4 text-center text-xs font-semibold text-slate-400 w-1/5">
                  {isId ? 'Bursa Terpusat (CEX)' : 'Centralized Exchanges (CEX)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1b2331] text-xs">
              {features.map((item, idx) => (
                <tr key={idx} className="hover:bg-[#121822]/50 transition-colors">
                  <td className="py-4 px-4 font-medium text-slate-300">
                    {item.title}
                  </td>
                  <td className="py-4 px-4 text-center bg-[#00f0ff]/5 border-x border-[#00f0ff]/20">
                    {item.baserocky ? (
                      <span className="inline-flex w-7 h-7 rounded-full bg-[#00f0ff]/20 text-[#00f0ff] items-center justify-center">
                        <Check className="w-4 h-4 stroke-[3]" />
                      </span>
                    ) : (
                      <span className="inline-flex w-7 h-7 rounded-full bg-slate-800 text-slate-500 items-center justify-center">
                        <X className="w-4 h-4" />
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-4 text-center">
                    {item.standardWallet ? (
                      <span className="inline-flex w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-400 items-center justify-center">
                        <Check className="w-4 h-4" />
                      </span>
                    ) : (
                      <span className="inline-flex w-7 h-7 rounded-full bg-slate-800 text-slate-500 items-center justify-center">
                        <X className="w-4 h-4" />
                      </span>
                    )}
                  </td>
                  <td className="py-4 px-4 text-center">
                    {item.cex ? (
                      <span className="inline-flex w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-400 items-center justify-center">
                        <Check className="w-4 h-4" />
                      </span>
                    ) : (
                      <span className="inline-flex w-7 h-7 rounded-full bg-slate-800 text-slate-500 items-center justify-center">
                        <X className="w-4 h-4" />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
