import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Receipt } from 'lucide-react';
import { invoicesApi, appointmentsApi } from '../api/client';
import { useUIStore } from '../store/uiStore';
import { useAuthStore } from '../store/authStore';

interface LineItem {
  description: string;
  quantity: number;
  unit_price: number;
}

function emptyLine(): LineItem {
  return { description: '', quantity: 1, unit_price: 0 };
}

const STATUS_ORDER = ['DRAFT', 'ISSUED', 'PAID', 'CANCELLED'] as const;
const STATUS_COLORS: Record<string, string> = {
  DRAFT:     'badge-gray',
  ISSUED:    'badge-blue',
  ISSUED_next: 'btn-primary btn-sm',
  PAID:      'badge-green',
  CANCELLED: 'badge-red',
};

export function InvoiceEditorPage() {
  const { invoiceId, appointmentId } = useParams<{ invoiceId?: string; appointmentId?: string }>();
  const navigate = useNavigate();
  const addToast = useUIStore((s) => s.addToast);
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.user?.role);

  const isNew = !invoiceId;
  const [lines, setLines] = useState<LineItem[]>([emptyLine()]);
  const [currency] = useState('PHP');

  const { data: invoiceRaw } = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: () => invoicesApi.get(invoiceId!),
    enabled: !!invoiceId,
  });
  // Treat invoice as loosely-typed for convenience
  const invoice = invoiceRaw as any;

  const { data: appointment } = useQuery({
    queryKey: ['appointment', appointmentId],
    queryFn: () => appointmentsApi.get(appointmentId!),
    enabled: !!appointmentId,
  });

  const createMutation = useMutation({
    mutationFn: () => invoicesApi.create(appointmentId!, { lineItems: lines, currency }),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Invoice created' });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      navigate(-1);
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { lineItems?: LineItem[]; status?: string }) =>
      invoicesApi.update(invoiceId!, data),
    onSuccess: () => {
      addToast({ type: 'success', title: 'Invoice updated' });
      queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] });
    },
    onError: (err: Error) => addToast({ type: 'error', title: err.message }),
  });

  const total = lines.reduce((sum, l) => sum + l.quantity * l.unit_price, 0);
  const isLocked = invoice?.status === 'PAID' || invoice?.status === 'CANCELLED';

  const updateLine = (i: number, field: keyof LineItem, value: string | number) => {
    setLines((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], [field]: value };
      return next;
    });
  };

  const nextStatus = (current: string): string | null => {
    const idx = STATUS_ORDER.indexOf(current as any);
    return idx >= 0 && idx < STATUS_ORDER.length - 2 ? STATUS_ORDER[idx + 1] : null;
  };

  const currentStatus = invoice?.status ?? 'DRAFT';
  const nextSt = nextStatus(currentStatus);

  return (
    <div className="max-w-3xl mx-auto animate-fade-in">
      <button onClick={() => navigate(-1)} className="btn-ghost btn-sm mb-6">
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="page-header mb-6">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Receipt className="w-6 h-6 text-brand-400" />
            {isNew ? 'New Invoice' : `Invoice #${invoiceId?.slice(-8).toUpperCase()}`}
          </h1>
          {invoice && <span className={`mt-1 ${STATUS_COLORS[invoice.status]}`}>{invoice.status}</span>}
          {appointment && (
            <p className="page-subtitle mt-1">
              {appointment.patient?.firstName} {appointment.patient?.lastName} · {appointment.appointmentType}
            </p>
          )}
        </div>

        {!isNew && nextSt && role === 'ADMIN' && (
          <button
            onClick={() => updateMutation.mutate({ status: nextSt })}
            disabled={updateMutation.isPending}
            className="btn-primary"
            id={`btn-status-${nextSt.toLowerCase()}`}
          >
            Mark as {nextSt}
          </button>
        )}
      </div>

      <div className="card">
        {/* Line items table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-border">
                <th className="text-left py-2 px-2 text-xs text-slate-400 font-semibold">Description</th>
                <th className="text-right py-2 px-2 text-xs text-slate-400 font-semibold w-20">Qty</th>
                <th className="text-right py-2 px-2 text-xs text-slate-400 font-semibold w-28">Unit Price</th>
                <th className="text-right py-2 px-2 text-xs text-slate-400 font-semibold w-28">Total</th>
                {!isLocked && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {lines.map((line, i) => (
                <tr key={i} className="border-b border-surface-border/30">
                  <td className="py-2 px-2">
                    {isLocked ? (
                      <span className="text-slate-200">{line.description}</span>
                    ) : (
                      <input
                        type="text"
                        className="input py-1.5"
                        value={line.description}
                        onChange={(e) => updateLine(i, 'description', e.target.value)}
                        placeholder="Service or item description"
                        id={`line-desc-${i}`}
                      />
                    )}
                  </td>
                  <td className="py-2 px-2">
                    {isLocked ? (
                      <span className="text-slate-200 text-right block">{line.quantity}</span>
                    ) : (
                      <input
                        type="number"
                        min={1}
                        className="input py-1.5 text-right"
                        value={line.quantity}
                        onChange={(e) => updateLine(i, 'quantity', Number(e.target.value))}
                        id={`line-qty-${i}`}
                      />
                    )}
                  </td>
                  <td className="py-2 px-2">
                    {isLocked ? (
                      <span className="text-slate-200 text-right block">₱{line.unit_price.toFixed(2)}</span>
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        className="input py-1.5 text-right"
                        value={line.unit_price}
                        onChange={(e) => updateLine(i, 'unit_price', Number(e.target.value))}
                        id={`line-price-${i}`}
                      />
                    )}
                  </td>
                  <td className="py-2 px-2 text-right font-medium text-slate-200">
                    ₱{(line.quantity * line.unit_price).toFixed(2)}
                  </td>
                  {!isLocked && (
                    <td className="py-2 px-2">
                      <button
                        onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                        className="btn-ghost btn-sm p-1 text-red-400 hover:text-red-300"
                        disabled={lines.length === 1}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add row */}
        {!isLocked && (
          <button
            onClick={() => setLines((prev) => [...prev, emptyLine()])}
            className="btn-ghost btn-sm mt-3"
            id="btn-add-line"
          >
            <Plus className="w-4 h-4" />
            Add Line Item
          </button>
        )}

        {/* Total */}
        <div className="flex items-center justify-end gap-4 mt-6 pt-4 border-t border-surface-border">
          <span className="text-slate-400">Total ({currency})</span>
          <span className="text-2xl font-bold text-slate-100">₱{total.toFixed(2)}</span>
        </div>

        {/* Save actions */}
        {!isLocked && (
          <div className="flex gap-3 mt-4">
            {isNew ? (
              <button
                id="btn-create-invoice"
                onClick={() => createMutation.mutate()}
                disabled={createMutation.isPending || lines.every((l) => !l.description)}
                className="btn-primary"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Invoice'}
              </button>
            ) : (
              <button
                id="btn-update-invoice"
                onClick={() => updateMutation.mutate({ lineItems: lines })}
                disabled={updateMutation.isPending}
                className="btn-primary"
              >
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </button>
            )}
            <button onClick={() => navigate(-1)} className="btn-ghost">Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}
