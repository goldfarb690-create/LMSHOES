import { Download, Printer, X } from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import { useShopSettings } from '../context/ShopSettingsContext';
import { downloadMemoPdf } from '../lib/memoPdf';
import type { InvoiceMemo } from '../types';
import { InvoicePaperRenderer } from './InvoicePaperRenderer';

interface MemoModalProps {
  memo: InvoiceMemo | null;
  onClose: () => void;
}

export function MemoModal({ memo, onClose }: MemoModalProps) {
  const { tr } = usePreferences();
  const { shopSettings } = useShopSettings();
  if (!memo) return null;
  const s = memo.snapshotJson;
  const heading =
    shopSettings.invoiceConfig?.invoiceHeading ||
    tr('অফিসিয়াল ক্যাশ মেমো', 'OFFICIAL CASH MEMO');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="memo-paper bg-white w-full max-w-2xl rounded-xl border border-zinc-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-50">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-zinc-500">{heading}</p>
              <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 tabular-nums">
                {s.memoNumber}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('বন্ধ করুন', 'Close memo')}
              className="sm:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-500 hover:text-zinc-900 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              {tr('প্রিন্ট', 'Print')}
            </button>
            <button
              type="button"
              onClick={() => downloadMemoPdf(s, shopSettings)}
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#C8102E] hover:bg-[#a50d25] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {tr('PDF ডাউনলোড', 'Download PDF')}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('বন্ধ করুন', 'Close memo')}
              className="hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center text-zinc-500 hover:text-zinc-900 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-6 overflow-y-auto bg-zinc-50/40">
          <InvoicePaperRenderer snapshot={s} shopSettings={shopSettings} />
        </div>
      </div>
    </div>
  );
}
