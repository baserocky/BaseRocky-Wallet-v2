import React, { useState } from 'react';
import { X, Camera, QrCode, AlertCircle, CheckCircle2 } from 'lucide-react';
import { isValidEVMAddress } from '../services/crypto';
import { useAppLanguage } from '../hooks/useAppLanguage';

interface QRScanModalProps {
  onScan: (address: string) => void;
  onClose: () => void;
}

export const QRScanModal: React.FC<QRScanModalProps> = ({ onScan, onClose }) => {
  const { isId } = useAppLanguage();
  const [manualInput, setManualInput] = useState('');
  const [error, setError] = useState('');

  const handleApply = (scannedVal: string) => {
    const clean = scannedVal.trim();
    // Support ethereum:0x... or plain address
    const parsed = clean.startsWith('ethereum:') ? clean.replace('ethereum:', '').split('?')[0] : clean;

    if (isValidEVMAddress(parsed)) {
      onScan(parsed);
      onClose();
    } else {
      setError(isId ? 'Alamat EVM yang dipindai tidak valid.' : 'Scanned EVM address is invalid.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4 text-center">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-blue-400" />
            <h3 className="text-sm font-bold text-white">{isId ? 'Pindai Kode QR' : 'Scan QR Code'}</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Viewfinder simulation */}
        <div className="relative w-48 h-48 mx-auto bg-slate-950 rounded-2xl border-2 border-dashed border-blue-500/50 flex flex-col items-center justify-center p-4 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-blue-500 animate-pulse" />
          <Camera className="w-10 h-10 text-slate-600 mb-2" />
          <span className="text-[10px] text-slate-500">
            {isId ? 'Arahkan kamera ke QR Code EVM' : 'Point camera at EVM QR Code'}
          </span>
        </div>

        {/* Manual Address fallback or Paste */}
        <div className="space-y-2 text-left">
          <label className="text-xs text-slate-400 font-medium block">
            {isId ? 'Atau masukkan / tempel hasil scan:' : 'Or enter / paste scanned address:'}
          </label>
          <input
            type="text"
            value={manualInput}
            onChange={e => {
              setManualInput(e.target.value);
              setError('');
            }}
            placeholder={isId ? 'ethereum:0x... atau 0x...' : 'ethereum:0x... or 0x...'}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-blue-500"
          />

          {error && (
            <div className="text-xs text-red-400 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={onClose}
            className="w-1/2 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>
          <button
            onClick={() => handleApply(manualInput)}
            className="w-1/2 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-md shadow-blue-600/20"
          >
            {isId ? 'Gunakan Alamat' : 'Use Address'}
          </button>
        </div>
      </div>
    </div>
  );
};
