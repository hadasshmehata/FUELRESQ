import { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, Loader2, RefreshCw, Receipt, Clock } from 'lucide-react';
import { ActionModal } from './ActionModal';
import { createSimulatedPaymentRpc, getRequestPaymentRpc } from '../../lib/db';
import { isSupabaseConfigured } from '../../lib/supabase';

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
  onSuccess: (txRef: string, status: string) => void;
}) {
  const [selectedMethod, setSelectedMethod] = useState<'upi' | 'card' | 'cash'>(method);
  const [phase, setPhase] = useState<'confirm' | 'processing' | 'pending' | 'succeeded' | 'failed'>('confirm');
  const [txRef, setTxRef] = useState('');
  const [persistedAt, setPersistedAt] = useState<string | null>(null);
  const [persistedAmount, setPersistedAmount] = useState<number>(amountInr);
  const [err, setErr] = useState('');

  useEffect(() => {
    setSelectedMethod(method);
  }, [method]);

  useEffect(() => {
    setPersistedAmount(amountInr);
  }, [amountInr]);

  useEffect(() => {
    if (!open || !isSupabaseConfigured || requestId.startsWith('FRQ-DEMO-')) return;
    let active = true;
    void getRequestPaymentRpc(requestId)
      .then((pay) => {
        if (!active || !pay) return;
        setSelectedMethod(pay.method);
        setTxRef(pay.tx_ref);
        setPersistedAmount(pay.amount_paise / 100);
        setPersistedAt(pay.confirmed_at || pay.created_at);
        if (pay.status === 'pending') setPhase('pending');
        else if (pay.status === 'succeeded' || pay.status === 'paid') setPhase('succeeded');
        else if (pay.status === 'failed') setPhase('failed');
      })
      .catch(() => {
        // leave confirm state if lookup fails
      });
    return () => {
      active = false;
    };
  }, [open, requestId]);

  const runPayment = async (simulateFail: boolean) => {
    setErr('');
    setPhase('processing');
    try {
      const res = await createSimulatedPaymentRpc(requestId, selectedMethod, simulateFail);
      setTxRef(res.txRef);
      if (res.status === 'failed') {
        setPhase('failed');
      } else if (res.status === 'pending') {
        setPhase('pending');
        onSuccess(res.txRef, 'pending');
      } else {
        setPhase('succeeded');
        onSuccess(res.txRef, 'succeeded');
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

        <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-400">Request ID</span>
            <span className="font-mono text-white">{requestId}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-400">Method</span>
            {phase === 'confirm' ? (
              <div className="flex gap-1.5">
                {(['upi', 'card', 'cash'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSelectedMethod(m)}
                    className={`px-2 py-0.5 rounded-md font-mono uppercase text-[11px] border ${
                      selectedMethod === m
                        ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-200'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {m === 'cash' ? 'COD' : m}
                  </button>
                ))}
              </div>
            ) : (
              <span className="font-mono text-cyan-300 uppercase">
                {selectedMethod === 'cash' ? 'COD (Cash on Delivery)' : `${selectedMethod} (Simulated)`}
              </span>
            )}
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Estimated Total</span>
            <span className="font-bold text-white">₹{persistedAmount.toFixed(2)}</span>
          </div>
          {persistedAt && (
            <div className="flex justify-between">
              <span className="text-slate-400">Timestamp</span>
              <span className="font-mono text-slate-300">{new Date(persistedAt).toLocaleString()}</span>
            </div>
          )}
        </div>

        {phase === 'confirm' && (
          <div className="flex gap-2">
            <button
              onClick={() => void runPayment(false)}
              className="flex-1 py-2.5 rounded-xl fr-cta-gradient font-semibold text-white"
            >
              {selectedMethod === 'cash' ? 'Confirm COD Selection' : 'Confirm Simulated Pay'}
            </button>
            {selectedMethod !== 'cash' && (
              <button
                onClick={() => void runPayment(true)}
                className="px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200"
              >
                Test Failure
              </button>
            )}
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

        {phase === 'pending' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <Clock className="w-4 h-4" />
                Cash on Delivery — Payment Pending
              </div>
              <p className="text-[11px] text-amber-100/90">
                Pay upon service completion. The assigned provider will confirm COD receipt after the job is completed.
              </p>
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
