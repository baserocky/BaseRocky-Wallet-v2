import React, { useState } from 'react';
import { ChevronDown, HelpCircle, Code2 } from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';

interface FaqItem {
  question: string;
  answer: React.ReactNode;
}

interface FaqSectionProps {
  onOpenDeveloper: () => void;
  onOpenDownloadModal: () => void;
}

export const FaqSection: React.FC<FaqSectionProps> = ({
  onOpenDeveloper,
  onOpenDownloadModal
}) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const faqs: FaqItem[] = [
    {
      question: 'Apa itu BaseRocky Wallet dan mengapa saya harus menggunakannya?',
      answer: (
        <p>
          BaseRocky Wallet adalah dompet Web3 multi-chain non-kustodial yang dioptimalkan untuk jaringan <strong>Base Mainnet</strong>. Berbeda dengan dompet biasa, BaseRocky dilengkapi dengan fitur <strong>Deposit QRIS Rupiah instan</strong> (BCA, Mandiri, BRI, GoPay, Dana), <strong>Futures Trading hingga 100x leverage</strong>, swap multi-chain dengan gas fee sangat murah, dan sistem backup cloud terenkripsi Google Drive.
        </p>
      )
    },
    {
      question: 'Bagaimana cara mendownload dan menginstall file APK di Android?',
      answer: (
        <div className="space-y-2">
          <p>
            Cukup klik tombol <strong>"Download Android APK"</strong> di halaman ini. File installer <code>BaseRocky-Wallet-v6.3.0.apk</code> (~15.4MB) akan langsung terunduh ke HP Anda.
          </p>
          <p>
            Setelah download selesai, buka file tersebut dan jika diminta izin keamanan, aktifkan opsi <em>"Install unknown apps" / "Izinkan aplikasi dari sumber ini"</em> pada pengaturan browser Anda, lalu selesaikan instalasi.
          </p>
        </div>
      )
    },
    {
      question: 'Bagaimana sistem deposit QRIS Rupiah bekerja?',
      answer: (
        <p>
          Di dalam wallet, Anda cukup memilih menu <strong>Buy / QRIS</strong>, masukkan nominal dalam Rupiah (mulai Rp 20.000), lalu scan kode QRIS menggunakan aplikasi m-banking (BCA, Mandiri, BRI, BNI) atau dompet digital (GoPay, OVO, Dana, ShopeePay). Saldo koin USDT/Base Anda akan langsung masuk ke wallet secara otomatis dalam hitungan detik.
        </p>
      )
    },
    {
      question: 'Apakah BaseRocky benar-benar non-kustodial dan aman?',
      answer: (
        <p>
          <strong>100% Ya.</strong> BaseRocky Wallet tidak pernah menyimpan private key atau seed phrase Anda di server manapun. Seluruh data dienkripsi secara lokal di perangkat Anda menggunakan algoritma AES-256 dan PBKDF2. Anda memegang kendali penuh atas aset Anda sendiri (<em>"Your Keys, Your Crypto"</em>).
        </p>
      )
    },
    {
      question: 'Bisakah saya mengimpor wallet lama dari MetaMask atau Trust Wallet?',
      answer: (
        <p>
          Tentu saja. Anda bisa mengimpor 12 atau 24 kata Seed Phrase (Mnemonic) maupun Private Key dari dompet Web3 mana pun yang berstandar BIP-39 (seperti MetaMask, Coinbase Wallet, Trust Wallet, atau Phantom) ke dalam BaseRocky Wallet.
        </p>
      )
    },
    {
      question: 'Di mana saya bisa mengakses Developer Control Hub?',
      answer: (
        <div className="space-y-2">
          <p>
            Untuk menjaga keamanan dan kenyamanan pengguna umum, panel administrasi dan Developer Control dipisahkan ke URL khusus yaitu{' '}
            <code className="text-[#00f0ff] font-mono font-bold bg-[#141b25] px-2 py-0.5 rounded">baserocky.com/developer</code>.
          </p>
          <p>
            Developer Control dilindungi oleh Master Security PIN untuk mengelola merchant QRIS, fee treasury, pengaturan futures, dan override harga token.
          </p>
        </div>
      )
    }
  ];

  const toggleFaq = (idx: number) => {
    NativeBridge.hapticFeedback('light');
    setOpenIdx(openIdx === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-20 bg-[#0a0c10] border-t border-[#18202c]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[11px] font-bold text-[#00f0ff]">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Frequently Asked Questions</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white">
            Pertanyaan yang Sering Diajukan
          </h2>
          <p className="text-sm text-slate-400">
            Pelajari lebih lanjut mengenai fitur, keamanan, dan ekosistem BaseRocky Wallet.
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-[#111722] border border-[#1e2736] rounded-2xl overflow-hidden transition-all"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full py-4 px-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-white hover:text-[#00f0ff] transition-colors"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#00f0ff]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-[#1a2332] animate-fade-in">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Quick Developer Link Callout */}
        <div className="p-4 rounded-2xl bg-[#141b25] border border-[#232e40] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/10 text-amber-400 flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-white block">Mencari Developer & Admin Portal?</span>
              <span className="text-slate-400">Akses kontrol QRIS, Treasury Fee, dan Futures limits di <code>/developer</code></span>
            </div>
          </div>
          <button
            onClick={() => {
              NativeBridge.hapticFeedback('light');
              onOpenDeveloper();
            }}
            className="px-4 py-2 bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 font-bold rounded-xl transition-colors shrink-0"
          >
            Buka Developer Hub &rarr;
          </button>
        </div>
      </div>
    </section>
  );
};
