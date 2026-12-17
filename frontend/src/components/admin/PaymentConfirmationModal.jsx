import { useState, useEffect } from 'react';
import { X, CreditCard, Banknote, Smartphone, Calendar, CheckCircle2, AlertCircle } from 'lucide-react';
import apiClient, { extractErrorMessage } from '../../api/client';
import { formatCurrency, formatPeriod, getTodayISO } from '../../utils/formatters';

export default function PaymentConfirmationModal({ installment, isOpen, onClose, onSuccess }) {
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [upiReference, setUpiReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPaymentDate(getTodayISO());
      setPaymentMethod('CASH');
      setUpiReference('');
      setError('');
      setSubmitting(false);
    }
  }, [isOpen, installment?.id]);

  if (!isOpen || !installment) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await apiClient.post('/payments/record', {
        installmentId: installment.id,
        amount: installment.amount,
        paymentDate,
        paymentMethod,
        upiReference: paymentMethod === 'UPI' ? upiReference.trim() || null : null,
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to record payment. Please check details.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7D9A7] bg-[#FAF6EA] text-[#9E7B16]">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Confirm Full Payment</h3>
              <p className="text-[11px] text-gray-500">Record membership fee installment</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-200/70 hover:text-gray-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Installment Summary Card */}
        <div className="space-y-3 p-5">
          <div className="rounded-lg border border-[#E7D9A7] bg-[#FAF6EA] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#9E7B16]">
                  Member
                </p>
                <p className="mt-0.5 text-sm font-semibold text-gray-900">
                  {installment.memberNameSnapshot}
                </p>
                <span className="mt-1 inline-block rounded border border-[#E7D9A7] bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#7A5D0D]">
                  {installment.memberCodeSnapshot}
                </span>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#9E7B16]">
                  Exact Amount
                </p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-gray-900">
                  {formatCurrency(installment.amount)}
                </p>
                <p className="text-[10px] font-medium text-[#7A5D0D]">Full payment only</p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[#E7D9A7]/80 pt-2.5 text-xs">
              <span className="text-gray-600">Billing Period</span>
              <span className="font-medium text-gray-900">
                {formatPeriod(installment.periodStart, installment.periodEnd)}
              </span>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-gray-300 bg-gray-100 p-3 text-xs text-gray-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gray-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Payment Date */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-700">
                Payment Date
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 focus:border-[#B58F22] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25"
                />
              </div>
            </div>

            {/* Payment Method */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-700">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('CASH')}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                    paymentMethod === 'CASH'
                      ? 'border-[#B58F22] bg-[#FAF6EA] text-[#7A5D0D] ring-1 ring-[#D4AF37]/40'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Banknote className="h-4 w-4" />
                  <span>Cash</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('UPI')}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all ${
                    paymentMethod === 'UPI'
                      ? 'border-[#B58F22] bg-[#FAF6EA] text-[#7A5D0D] ring-1 ring-[#D4AF37]/40'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  <span>UPI</span>
                </button>
              </div>
            </div>

            {/* Optional UPI Reference */}
            {paymentMethod === 'UPI' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-700">
                  UPI Reference / Note <span className="text-gray-400">(Optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={upiReference}
                  onChange={(e) => setUpiReference(e.target.value)}
                  placeholder="e.g. GPay / PhonePe reference"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#B58F22] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25"
                />
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2.5 border-t border-gray-200 pt-3.5">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B58F22] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#9E7B16] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Processing...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
