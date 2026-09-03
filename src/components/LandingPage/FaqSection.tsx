import React, { useState } from 'react';
import { ChevronDown, HelpCircle, ShieldCheck, Download, Smartphone } from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';

interface FaqItem {
  question: string;
  answer: React.ReactNode;
}

interface FaqSectionProps {
  onOpenDownloadModal: () => void;
}

export const FaqSection: React.FC<FaqSectionProps> = ({
  onOpenDownloadModal
}) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs: FaqItem[] = [
    {
      question: 'What is BaseRocky Wallet and how is it different from traditional wallets?',
      answer: (
        <p>
          BaseRocky Wallet is a next-generation non-custodial Web3 crypto wallet purpose-built for high-frequency DeFi traders on <strong>Base Mainnet</strong>. Unlike conventional wallets, BaseRocky natively integrates <strong>Sub-Second Multi-DEX Smart Swaps</strong> with MEV protection, <strong>Perpetual Futures up to 100x leverage</strong>, automated encrypted <strong>Google Drive Cloud Vault</strong> backups, and frictionless fiat on-ramps (including instant QRIS & card top-ups).
        </p>
      )
    },
    {
      question: 'How do I download and install the Android APK directly on my phone?',
      answer: (
        <div className="space-y-2">
          <p>
            Simply click the <strong>"Download Android APK"</strong> button on this page to download the latest <code>BaseRocky-Wallet-v6.3.0.apk</code> package directly (~15.4MB).
          </p>
          <p>
            Once downloaded, tap the file in your notification bar or downloads folder. If your Android system prompts you with a security alert, allow <em>"Install unknown apps / Allow from this source"</em> in your browser settings to finish installation.
          </p>
        </div>
      )
    },
    {
      question: 'Is BaseRocky non-custodial? Who owns my private keys?',
      answer: (
        <p>
          <strong>You own 100% of your assets.</strong> BaseRocky operates on true non-custodial principles (<em>"Not Your Keys, Not Your Coins"</em>). Your private keys and 12/24-word recovery phrase are strictly encrypted on your local device hardware using military-grade <strong>AES-256 GCM</strong> encryption. No centralized database or third-party server ever has access to your private credentials.
        </p>
      )
    },
    {
      question: 'Can I import my existing seed phrase from MetaMask, Trust Wallet, or Phantom?',
      answer: (
        <p>
          Yes, completely seamlessly. BaseRocky supports standard BIP-39 and BIP-44 cryptographic standards. You can import your 12 or 24-word Secret Recovery Phrase or raw Private Key from MetaMask, Trust Wallet, Coinbase Wallet, or Phantom in seconds.
        </p>
      )
    },
    {
      question: 'How do 100x Perpetual Futures and Smart DEX Swaps work inside the wallet?',
      answer: (
        <p>
          BaseRocky includes an embedded high-performance derivatives and DEX engine. For swaps, our smart router automatically splits orders across Uniswap v3, Aerodrome, Curve, and 1inch to deliver the best price execution with zero slippage. For futures, traders can open isolated Long or Short positions with up to 100x leverage, real-time liquidation alerts, and instant profit settlement.
        </p>
      )
    },
    {
      question: 'How does the instant Fiat & QRIS on-ramp work?',
      answer: (
        <p>
          Users can purchase crypto directly within the wallet. Select your preferred currency, generate a secure dynamic payment invoice (supporting Indonesian QRIS via BCA, Mandiri, BRI, GoPay, Dana, as well as global debit cards), and receive decentralized USDT/Base assets directly on-chain within 15 seconds.
        </p>
      )
    },
    {
      question: 'Are there any KYC requirements or personal identity checks?',
      answer: (
        <p>
          No KYC is required to create a wallet, hold tokens, swap across blockchains, trade futures, or manage your decentralized assets. BaseRocky is built to preserve financial privacy and decentralization worldwide.
        </p>
      )
    }
  ];

  const toggleFaq = (idx: number) => {
    NativeBridge.hapticFeedback('light');
    setOpenIdx(openIdx === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-20 bg-[#080b11] border-t border-[#18202c]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[11px] font-bold text-[#00f0ff] uppercase tracking-wider font-mono">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Frequently Asked Questions</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white font-sans">
            Got Questions? We Have Answers.
          </h2>
          <p className="text-sm text-slate-400">
            Learn more about self-custody security, trading perks, and our multi-chain architecture.
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-[#101520] border border-[#1d2737] rounded-2xl overflow-hidden transition-all hover:border-[#00f0ff]/30"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full py-4.5 px-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-white hover:text-[#00f0ff] transition-colors"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#00f0ff]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-[#17202d] animate-fade-in">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Download Fast Banner */}
        <div className="p-6 rounded-2xl bg-gradient-to-r from-[#00f0ff]/10 via-[#0052ff]/10 to-[#a855f7]/10 border border-[#00f0ff]/30 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="w-10 h-10 rounded-xl bg-[#00f0ff]/20 text-[#00f0ff] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-white block text-sm">Ready to trade on Base Mainnet?</span>
              <span className="text-xs text-slate-400">Download the Android APK or launch the instant Web3 browser app.</span>
            </div>
          </div>
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('medium');
              onOpenDownloadModal();
            }}
            className="py-2.5 px-5 rounded-xl bg-[#00f0ff] hover:bg-[#00d8e6] text-black font-extrabold text-xs flex items-center gap-2 transition-all shrink-0 cursor-pointer shadow-md"
          >
            <Download className="w-4 h-4 stroke-[2.5]" />
            <span>Download APK</span>
          </button>
        </div>
      </div>
    </section>
  );
};
