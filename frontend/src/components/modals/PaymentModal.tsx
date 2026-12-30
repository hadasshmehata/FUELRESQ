import { useState } from 'react';
import { CheckCircle2, XCircle, Loader2, RefreshCw, Receipt } from 'lucide-react';
import { ActionModal } from './ActionModal';
import { createSimulatedPaymentRpc } from '../../lib/db';

export function PaymentModal({
  open,
  requestId,
  amountInr,
  method,
  onClose,
  onSuccess,
}: {
  open: boolean;
  requestId: string;
  amountInr: number;
  method: 'upi' | 'card' | 'cash';
  onClose: () => void;
  onSuccess: (txRef: string) => void;
}) {
  const [phase, setPhase] = useState<'confirm' | 'processing' | 'succeeded' | 'failed'>('confirm');
  const [txRef, setTxRef] = useState('');
  const [err, setErr] = useState('');

  const runPayment = async (simulateFail: boolean) => {
    setErr('');
    setPhase('processing');
    try {
      const res = await createSimulatedPaymentRpc(requestId, method, simulateFail);
      setTxRef(res.txRef);
      if (res.status === 'failed') {
        setPhase('failed');
      } else {
        setPhase('succeeded');
        onSuccess(res.txRef);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Payment simulation error');
      setPhase('failed');
    }
  };

  return (
    <ActionModal open={open} title="Simulated Payment Lifecycle" onClose={onClose}>
      <div className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-amber-200">
          Prototype only: <strong>No real money or PIN/OTP</strong> is collected.
        </div>

        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-400">Request ID</span>
            <span className="font-mono text-white">{requestId}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Method</span>
            <span className="font-mono text-cyan-300 uppercase">{method} (Simulated)</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Estimated Total</span>
            <span className="font-bold text-white">₹{amountInr.toFixed(2)}</span>
          </div>
        </div>

        {phase === 'confirm' && (
          <div className="flex gap-2">
            <button
              onClick={() => void runPayment(false)}
              className="flex-1 py-2.5 rounded-xl fr-cta-gradient font-semibold text-white"
            >
              Confirm Simulated Pay
            </button>
            <button
              onClick={() => void runPayment(true)}
              className="px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200"
            >
              Test Failure
            </button>
          </div>
        )}

        {phase === 'processing' && (
          <div className="py-4 flex items-center justify-center gap-2 text-cyan-300">
            <Loader2 className="w-4 h-4 animate-spin" />
            Processing simulated transaction...
          </div>
        )}

        {phase === 'failed' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{err || 'Simulated payment failed. You can retry safely.'}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => void runPayment(false)}
                className="flex-1 py-2.5 rounded-xl fr-cta-gradient font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Payment
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {phase === 'succeeded' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Simulated Payment Recorded
              </div>
              <p className="font-mono text-[11px] flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5" />
                Ref: {txRef}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 font-semibold text-white"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </ActionModal>
  );
}
