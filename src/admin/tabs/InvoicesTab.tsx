import React, { useEffect, useMemo, useState } from 'react';
import { FilePlus2, FileText, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { Invoice, Order } from '../../lib/types';
import { adminFetch, dateShort, money } from '../adminApi';
import { Modal, inputCls, labelCls } from '../components/Modal';
import { InvoiceModal } from '../components/InvoiceModal';

export const InvoicesTab: React.FC = () => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<'order' | 'custom'>('order');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [customForm, setCustomForm] = useState({ customerName: '', customerEmail: '', customerPhone: '', deliveryAddress: '', shippingNgn: '0', note: '' });
  const [lines, setLines] = useState([{ name: '', size: '50ml', quantity: '1', unitPriceNgn: '' }]);
  const [saving, setSaving] = useState(false);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setErr('');
    try {
      const [inv, ord] = await Promise.all([
        adminFetch<{ invoices: Invoice[] }>('/api/admin/invoices'),
        adminFetch<{ orders: Order[] }>('/api/admin/orders'),
      ]);
      setInvoices(inv.invoices || []);
      setOrders(ord.orders || []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load invoices.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const customTotal = useMemo(() => {
    const sub = lines.reduce((s, l) => s + Math.max(0, Number(l.quantity || 0)) * Math.max(0, Number(l.unitPriceNgn || 0)), 0);
    return sub + Math.max(0, Number(customForm.shippingNgn || 0));
  }, [lines, customForm.shippingNgn]);

  const createInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      let res: { invoice: Invoice };
      if (createMode === 'order') {
        if (!selectedOrderId) { setErr('Please choose an order to create an invoice from.'); setSaving(false); return; }
        res = await adminFetch<{ invoice: Invoice }>('/api/admin/invoices', { method: 'POST', body: { orderId: selectedOrderId } });
      } else {
        res = await adminFetch<{ invoice: Invoice }>('/api/admin/invoices', {
          method: 'POST',
          body: {
            ...customForm,
            shippingNgn: Number(customForm.shippingNgn || 0),
            notes: customForm.note,
            items: lines.filter((l) => l.name.trim()).map((l) => ({
              name: l.name,
              size: l.size,
              quantity: Math.max(1, Number(l.quantity) || 1),
              unitPriceNgn: Math.max(0, Number(l.unitPriceNgn) || 0),
            })),
          },
        });
      }
      setCreateOpen(false);
      await load();
      setInvoiceId(res.invoice.id);
      setNotice(`Invoice ${res.invoice.invoiceNumber} created.`);
      setTimeout(() => setNotice(''), 4000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create invoice.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-3xl font-bold text-ink">Invoices</h2>
          <p className="text-xs text-stone-500">Generate professional invoices for orders or custom clients — print, save as PDF, or email (when Resend is configured).</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} className="inline-flex items-center gap-2 border border-[#ddd2be] bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:border-gold">
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" onClick={() => { setCreateOpen(true); setErr(''); }} className="inline-flex items-center gap-2 bg-obsidian px-5 py-2.5 text-xs font-bold text-amber">
            <FilePlus2 size={14} /> Create Invoice
          </button>
        </div>
      </div>

      {notice && <div className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">{notice}</div>}
      {err && !createOpen && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}

      <div className="border border-sand bg-white">
        {loading ? (
          <p className="p-12 text-center text-xs text-stone-500">Loading invoices…</p>
        ) : invoices.length === 0 ? (
          <div className="p-14 text-center">
            <FileText size={32} className="mx-auto text-gold" />
            <p className="mt-3 font-editorial text-2xl font-bold text-ink">No invoices yet</p>
            <p className="mt-1 text-xs text-stone-500">Click "Create Invoice" to generate one from any order or create a custom invoice.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cream text-[11px] uppercase tracking-wider text-stone-500">
                <tr><th className="px-5 py-3">Invoice No.</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-cream/40">
                    <td className="px-5 py-3.5 font-mono font-bold text-ink">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-ink">{inv.customerName || inv.snapshot?.customerName || 'Customer'}</p>
                      <p className="text-[11px] text-stone-500">{inv.customerEmail || inv.snapshot?.customerEmail || ''}</p>
                    </td>
                    <td className="px-4 py-3.5 text-stone-600">{dateShort(inv.createdAt)}</td>
                    <td className="px-4 py-3.5 font-bold text-ink">{money(inv.total)}</td>
                    <td className="px-4 py-3.5 text-right">
                      <button type="button" onClick={() => setInvoiceId(inv.id)} className="inline-flex items-center gap-1.5 bg-obsidian px-3.5 py-2 text-xs font-bold text-amber hover:bg-[#2a231d]">
                        View / Print / Email
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={() => !saving && setCreateOpen(false)}
        title="Create an Invoice"
        maxWidth="max-w-3xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-bold text-ink">Total: {createMode === 'custom' ? money(customTotal) : 'From order'}</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="border border-sand bg-white px-4 py-2.5 text-xs font-semibold">Cancel</button>
              <button type="submit" form="create-invoice-form" disabled={saving} className="btn-gold px-5 py-2.5 text-xs font-bold">{saving ? 'Creating…' : 'Create Invoice'}</button>
            </div>
          </div>
        }
      >
        <form id="create-invoice-form" onSubmit={createInvoice} className="space-y-5">
          {err && <div className="border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{err}</div>}
          <div className="flex gap-2">
            <button type="button" onClick={() => setCreateMode('order')} className={`px-4 py-2 text-xs font-bold ${createMode === 'order' ? 'bg-obsidian text-amber' : 'bg-cream text-stone-700'}`}>From Existing Order</button>
            <button type="button" onClick={() => setCreateMode('custom')} className={`px-4 py-2 text-xs font-bold ${createMode === 'custom' ? 'bg-obsidian text-amber' : 'bg-cream text-stone-700'}`}>Custom Invoice</button>
          </div>

          {createMode === 'order' ? (
            <label className={labelCls}>
              Select Order *
              <select value={selectedOrderId} onChange={(e) => setSelectedOrderId(e.target.value)} className={inputCls}>
                <option value="">Choose an order…</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>{o.orderNumber} — {o.customerName} ({money(o.totalNgn)})</option>
                ))}
              </select>
            </label>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelCls}>Customer Name *<input required value={customForm.customerName} onChange={(e) => setCustomForm({ ...customForm, customerName: e.target.value })} className={inputCls} /></label>
                <label className={labelCls}>Customer Email<input type="email" value={customForm.customerEmail} onChange={(e) => setCustomForm({ ...customForm, customerEmail: e.target.value })} className={inputCls} /></label>
                <label className={labelCls}>Phone<input value={customForm.customerPhone} onChange={(e) => setCustomForm({ ...customForm, customerPhone: e.target.value })} className={inputCls} /></label>
                <label className={labelCls}>Shipping Fee (₦)<input type="number" min={0} value={customForm.shippingNgn} onChange={(e) => setCustomForm({ ...customForm, shippingNgn: e.target.value })} className={inputCls} /></label>
                <label className={`${labelCls} sm:col-span-2`}>Delivery Address<textarea rows={2} value={customForm.deliveryAddress} onChange={(e) => setCustomForm({ ...customForm, deliveryAddress: e.target.value })} className={inputCls} /></label>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-stone-700">Line Items</p>
                  <button type="button" onClick={() => setLines([...lines, { name: '', size: '50ml', quantity: '1', unitPriceNgn: '' }])} className="inline-flex items-center gap-1 text-xs font-bold text-gold"><Plus size={12} /> Add Item</button>
                </div>
                <div className="mt-2 space-y-2">
                  {lines.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-12 items-center gap-1.5">
                      <input
                        aria-label={`Item ${idx + 1} name`}
                        value={l.name}
                        onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))}
                        placeholder="Item name *"
                        className="col-span-12 w-full border border-[#dfd5c3] px-2.5 py-2 text-xs sm:col-span-5"
                      />
                      <input
                        aria-label={`Item ${idx + 1} size`}
                        value={l.size}
                        onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, size: e.target.value } : x))}
                        placeholder="Size"
                        className="col-span-4 w-full min-w-0 border border-[#dfd5c3] px-2 py-2 text-xs sm:col-span-2"
                      />
                      <input
                        aria-label={`Item ${idx + 1} quantity`}
                        type="number"
                        min={1}
                        title="Quantity"
                        value={l.quantity}
                        onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, quantity: e.target.value } : x))}
                        className="col-span-3 w-full min-w-0 border border-[#dfd5c3] px-1.5 py-2 text-xs sm:col-span-2"
                      />
                      <input
                        aria-label={`Item ${idx + 1} unit price`}
                        type="number"
                        min={0}
                        value={l.unitPriceNgn}
                        onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, unitPriceNgn: e.target.value } : x))}
                        placeholder="Price ₦"
                        className="col-span-4 w-full min-w-0 border border-[#dfd5c3] px-2 py-2 text-xs sm:col-span-2"
                      />
                      <div className="col-span-1 flex justify-end">
                        {lines.length > 1 && (
                          <button type="button" aria-label={`Remove line item ${idx + 1}`} onClick={() => setLines(lines.filter((_, i) => i !== idx))} className="p-1 text-red-500 hover:bg-red-50">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <label className={labelCls}>
                Invoice Note (optional — printed on the invoice)
                <textarea
                  aria-label="Invoice note"
                  rows={2}
                  value={customForm.note}
                  onChange={(e) => setCustomForm({ ...customForm, note: e.target.value })}
                  placeholder="e.g. Thank you for shopping with Ramat Essence Luxe! Delivery within 24–72 hours."
                  className={inputCls}
                />
              </label>
            </div>
          )}
        </form>
      </Modal>

      <InvoiceModal invoiceId={invoiceId} onClose={() => { setInvoiceId(null); load(); }} />
    </div>
  );
};
