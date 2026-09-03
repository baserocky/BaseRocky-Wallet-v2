import React, { useState } from 'react';
import { ChevronDown, HelpCircle, Download, Smartphone } from 'lucide-react';
import { NativeBridge } from '../../services/nativeBridge';
import { useLandingLanguage } from '../../context/LandingLanguageContext';

interface FaqSectionProps {
  onOpenDownloadModal: () => void;
}

export const FaqSection: React.FC<FaqSectionProps> = ({
  onOpenDownloadModal
}) => {
  const { t } = useLandingLanguage();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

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
            <span>{t.faq.badge}</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-white font-sans">
            {t.faq.title}
          </h2>
          <p className="text-sm text-slate-400">
            {t.faq.subtitle}
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {t.faq.items.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-[#101520] border border-[#1d2737] rounded-2xl overflow-hidden transition-all hover:border-[#00f0ff]/30"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full py-4.5 px-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-white hover:text-[#00f0ff] transition-colors cursor-pointer"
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
                    <p>{faq.answer}</p>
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
              <span className="font-bold text-white block text-sm">
                {t.banner.title} &bull; Base Mainnet
              </span>
              <span className="text-xs text-slate-400">
                {t.banner.subtitle}
              </span>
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
            <span>{t.nav.downloadApk}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
