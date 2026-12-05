import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { formatINR, translations } from '../i18n/translations';
import { exportToCsv, exportToExcelXls } from '../lib/exportUtils';
import { adminAddExpense, adminDeleteExpense, adminSaveInventoryLedger } from '../lib/firestoreService';
import {
  ExpenseCategory,
  ExpenseEntry,
  InventoryLedgerEntry,
  Lang,
  Order,
  Product,
} from '../types/store';

interface AdminAccountingProps {
  lang: Lang;
  products: Product[];
  orders: Order[];
  ledger: InventoryLedgerEntry[];
  expenses: ExpenseEntry[];
  mode: 'accounting' | 'reports';
}

type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

function parseOrderDate(createdAt: unknown): Date {
  if (createdAt && typeof (createdAt as { toDate?: () => Date }).toDate === 'function') {
    return (createdAt as { toDate: () => Date }).toDate();
  }
  if (typeof createdAt === 'string' || typeof createdAt === 'number') {
    const d = new Date(createdAt);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

export const AdminAccountingAndReports: React.FC<AdminAccountingProps> = ({
  lang,
  products,
  orders,
  ledger,
  expenses,
  mode,
}) => {
  const t = translations[lang];
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [editingInv, setEditingInv] = useState<InventoryLedgerEntry | null>(null);

  const [expForm, setExpForm] = useState<{
    category: ExpenseCategory;
    description: string;
    amount: string;
    date: string;
    reference: string;
  }>({
    category: 'shipping',
    description: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    reference: '',
  });

  const mergedLedger = useMemo(() => {
    return products.map((p) => {
      const existing = ledger.find((l) => l.productId === p.id);
      return (
        existing || {
          id: `inv-${p.id}`,
          productId: p.id,
          sku: p.sku,
          productName: p.nameEn,
          openingStock: p.stockQuantity + p.soldStock,
          purchasedStock: 0,
          soldStock: p.soldStock,
          remainingStock: p.stockQuantity,
          purchasePrice: Math.round((p.discountPrice ?? p.price) * 0.55),
          sellingPrice: p.discountPrice ?? p.price,
          notes: '',
        }
      );
    });
  }, [products, ledger]);

  const financials = useMemo(() => {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfDay);
    startOfWeek.setDate(startOfDay.getDate() - 7);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const periodStart =
      period === 'daily'
        ? startOfDay
        : period === 'weekly'
        ? startOfWeek
        : period === 'monthly'
        ? startOfMonth
        : startOfYear;

    const validOrders = orders.filter(
      (o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Returned / Refunded'
    );

    const periodOrders = validOrders.filter((o) => parseOrderDate(o.createdAt) >= periodStart);

    const salesRevenue = periodOrders.reduce((s, o) => s + o.finalTotal, 0);
    const discounts = periodOrders.reduce((s, o) => s + o.discountAmount, 0);
    const shippingCollected = periodOrders.reduce((s, o) => s + o.deliveryCharge, 0);

    let estimatedCogs = 0;
    const productSalesMap = new Map<
      string,
      { sku: string; name: string; qty: number; revenue: number; cost: number }
    >();

    for (const o of periodOrders) {
      for (const it of o.items) {
        const inv = mergedLedger.find((l) => l.productId === it.productId);
        const unitCost = inv ? inv.purchasePrice : 0;
        const lineCost = unitCost * it.quantity;
        estimatedCogs += lineCost;

        const prev = productSalesMap.get(it.productId) || {
          sku: it.sku,
          name: it.nameEn,
          qty: 0,
          revenue: 0,
          cost: 0,
        };
        prev.qty += it.quantity;
        prev.revenue += it.lineTotal;
        prev.cost += lineCost;
        productSalesMap.set(it.productId, prev);
      }
    }

    const periodExpenses = expenses.filter((e) => new Date(e.date) >= periodStart);
    const shippingExpenses = periodExpenses
      .filter((e) => e.category === 'shipping')
      .reduce((s, e) => s + e.amount, 0);
    const otherExpenses = periodExpenses
      .filter((e) => e.category !== 'shipping' && e.category !== 'stock_purchase')
      .reduce((s, e) => s + e.amount, 0);

    const estimatedGrossProfit = salesRevenue - shippingCollected - estimatedCogs;
    const netProfit = estimatedGrossProfit + shippingCollected - shippingExpenses - otherExpenses;

    const inventoryCostValue = mergedLedger.reduce(
      (s, l) => s + l.remainingStock * l.purchasePrice,
      0
    );
    const inventoryRetailValue = mergedLedger.reduce(
      (s, l) => s + l.remainingStock * l.sellingPrice,
      0
    );

    return {
      orderCount: periodOrders.length,
      salesRevenue,
      discounts,
      estimatedCogs,
      shippingExpenses,
      otherExpenses,
      estimatedGrossProfit,
      netProfit,
      hasExpensesRecorded: periodExpenses.length > 0,
      inventoryCostValue,
      inventoryRetailValue,
      productWise: Array.from(productSalesMap.values()),
    };
  }, [orders, mergedLedger, expenses, period]);

  const handleSaveInv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInv) return;
    await adminSaveInventoryLedger(editingInv);
    setEditingInv(null);
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expForm.amount);
    if (!expForm.description.trim() || !Number.isFinite(amt) || amt < 0) return;
    await adminAddExpense({
      id: `exp_${Date.now()}`,
      category: expForm.category,
      description: expForm.description.trim(),
      amount: amt,
      date: expForm.date,
      ...(expForm.reference.trim() ? { reference: expForm.reference.trim() } : {}),
    });
    setExpForm({
      category: 'shipping',
      description: '',
      amount: '',
      date: new Date().toISOString().slice(0, 10),
      reference: '',
    });
  };

  const handleExportStock = (type: 'csv' | 'xls') => {
    const headers = [
      'SKU',
      'Product',
      'Opening Stock',
      'Purchased Stock',
      'Sold Stock',
      'Remaining Stock',
      'Purchase Price (INR)',
      'Selling Price (INR)',
      'Stock Cost Value (INR)',
    ];
    const rows = mergedLedger.map((l) => [
      l.sku,
      l.productName,
      l.openingStock,
      l.purchasedStock,
      l.soldStock,
      l.remainingStock,
      l.purchasePrice,
      l.sellingPrice,
      l.remainingStock * l.purchasePrice,
    ]);
    if (type === 'csv') exportToCsv('bluemoon-stock-report.csv', headers, rows);
    else exportToExcelXls('bluemoon-stock-report.xls', 'Stock Report', headers, rows);
  };

  const handleExportSales = (type: 'csv' | 'xls') => {
    const headers = [
      'Order Number',
      'Customer',
      'Phone',
      'PIN',
      'Subtotal',
      'Discount',
      'Delivery',
      'Final Total',
      'Payment Method',
      'Payment Status',
      'Order Status',
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      o.customerName,
      o.customerPhone,
      o.shippingAddress.pinCode,
      o.subtotal,
      o.discountAmount,
      o.deliveryCharge,
      o.finalTotal,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
    ]);
    if (type === 'csv') exportToCsv('bluemoon-sales-report.csv', headers, rows);
    else exportToExcelXls('bluemoon-sales-report.xls', 'Sales Report', headers, rows);
  };

  const handleExportExpenses = (type: 'csv' | 'xls') => {
    const headers = ['Date', 'Category', 'Description', 'Amount (INR)', 'Reference'];
    const rows = expenses.map((e) => [
      e.date,
      e.category,
      e.description,
      e.amount,
      e.reference || '',
    ]);
    if (type === 'csv') exportToCsv('bluemoon-expenses-report.csv', headers, rows);
    else exportToExcelXls('bluemoon-expenses-report.xls', 'Expenses', headers, rows);
  };

  return (
    <div className="space-y-8">
      {/* Period Selector & Financial Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-lg bg-[#EEF3FA] border border-[#DCE4F0]">
          {(['daily', 'weekly', 'monthly', 'yearly'] as ReportPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium capitalize ${
                period === p ? 'bg-[#0B1936] text-white' : 'text-[#0B1936]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExportSales('csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sales {t.admin.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportSales('xls')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sales {t.admin.exportExcel}</span>
          </button>
        </div>
      </div>

      {/* Accounting KPIs — Revenue strictly separated from Cost & Profit */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-4">
          <div className="text-xs text-slate-500">Sales Revenue ({period})</div>
          <div className="mt-1 text-xl font-mono-num font-semibold text-[#0B1936]">
            {formatINR(financials.salesRevenue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Discounts: {formatINR(financials.discounts)} · {financials.orderCount} orders
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-4">
          <div className="text-xs text-slate-500">Product Cost (COGS)</div>
          <div className="mt-1 text-xl font-mono-num font-semibold text-[#0B1936]">
            {formatINR(financials.estimatedCogs)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Est. Gross Profit: {formatINR(financials.estimatedGrossProfit)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-4">
          <div className="text-xs text-slate-500">Shipping &amp; Other Expenses</div>
          <div className="mt-1 text-xl font-mono-num font-semibold text-[#0B1936]">
            {formatINR(financials.shippingExpenses + financials.otherExpenses)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Ship: {formatINR(financials.shippingExpenses)} · Ops: {formatINR(financials.otherExpenses)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE4F0] p-4">
          <div className="text-xs text-slate-500">
            {financials.hasExpensesRecorded ? 'Recorded Net Profit' : 'Est. Profit (Before Expenses)'}
          </div>
          <div className="mt-1 text-xl font-mono-num font-semibold text-[#0B1936]">
            {formatINR(financials.netProfit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Stock Cost Value: {formatINR(financials.inventoryCostValue)}
          </div>
        </div>
      </div>

      {mode === 'accounting' && (
        <>
          {/* Inventory & Purchase Cost Ledger */}
          <div className="bg-white rounded-xl border border-[#DCE4F0] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE4F0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0B1936]">
                  Inventory &amp; Unit Cost Ledger
                </h3>
                <p className="text-xs text-slate-500">
                  Retail Inventory Value: {formatINR(financials.inventoryRetailValue)} · Cost Value:{' '}
                  {formatINR(financials.inventoryCostValue)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleExportStock('csv')}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-1.5 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
                >
                  Stock CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportStock('xls')}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-1.5 text-xs font-medium text-[#0B1936] hover:bg-[#EEF3FA]"
                >
                  Stock Excel
                </button>
              </div>
            </div>

            {editingInv && (
              <form
                onSubmit={handleSaveInv}
                className="p-4 bg-[#EEF3FA] border-b border-[#DCE4F0] grid grid-cols-2 sm:grid-cols-6 gap-3 items-end"
              >
                <div className="col-span-2 sm:col-span-2">
                  <div className="text-xs font-semibold text-[#0B1936]">{editingInv.productName}</div>
                  <div className="text-[11px] text-slate-500 font-mono-num">{editingInv.sku}</div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Opening</label>
                  <input
                    type="number"
                    min={0}
                    value={editingInv.openingStock}
                    onChange={(e) =>
                      setEditingInv({ ...editingInv, openingStock: Number(e.target.value) })
                    }
                    className="w-full rounded border border-[#DCE4F0] bg-white px-2 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Purchased</label>
                  <input
                    type="number"
                    min={0}
                    value={editingInv.purchasedStock}
                    onChange={(e) =>
                      setEditingInv({ ...editingInv, purchasedStock: Number(e.target.value) })
                    }
                    className="w-full rounded border border-[#DCE4F0] bg-white px-2 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Purchase ₹</label>
                  <input
                    type="number"
                    min={0}
                    value={editingInv.purchasePrice}
                    onChange={(e) =>
                      setEditingInv({ ...editingInv, purchasePrice: Number(e.target.value) })
                    }
                    className="w-full rounded border border-[#DCE4F0] bg-white px-2 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded bg-[#0B1936] px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingInv(null)}
                    className="rounded border border-[#DCE4F0] bg-white px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F7F9FC] text-slate-600 border-b border-[#DCE4F0]">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium">SKU</th>
                    <th className="text-left px-4 py-3 font-medium">Product</th>
                    <th className="text-right px-4 py-3 font-medium">Opening</th>
                    <th className="text-right px-4 py-3 font-medium">Purchased</th>
                    <th className="text-right px-4 py-3 font-medium">Sold</th>
                    <th className="text-right px-4 py-3 font-medium">Remaining</th>
                    <th className="text-right px-4 py-3 font-medium">Cost ₹</th>
                    <th className="text-right px-4 py-3 font-medium">Sell ₹</th>
                    <th className="text-right px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4F0]">
                  {mergedLedger.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F7F9FC]">
                      <td className="px-4 py-2.5 font-mono-num text-slate-500">{row.sku}</td>
                      <td className="px-4 py-2.5 font-medium text-[#0B1936]">{row.productName}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num">{row.openingStock}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num">{row.purchasedStock}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num">{row.soldStock}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-semibold">
                        {row.remainingStock}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">
                        {formatINR(row.purchasePrice)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">
                        {formatINR(row.sellingPrice)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setEditingInv(row)}
                          className="text-[#0B1936] hover:underline font-medium"
                        >
                          Edit Cost
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Expense Tracker */}
          <div className="bg-white rounded-xl border border-[#DCE4F0] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#0B1936]">Business Expense Ledger</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleExportExpenses('csv')}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-1.5 text-xs font-medium text-[#0B1936]"
                >
                  Expenses CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportExpenses('xls')}
                  className="rounded-lg border border-[#DCE4F0] px-3 py-1.5 text-xs font-medium text-[#0B1936]"
                >
                  Expenses Excel
                </button>
              </div>
            </div>

            <form
              onSubmit={handleAddExpense}
              className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <select
                value={expForm.category}
                onChange={(e) =>
                  setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })
                }
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
              >
                <option value="shipping">Shipping</option>
                <option value="packaging">Packaging</option>
                <option value="stock_purchase">Stock Purchase</option>
                <option value="marketing">Marketing</option>
                <option value="operations">Operations</option>
                <option value="other">Other</option>
              </select>
              <input
                type="text"
                required
                placeholder="Expense description"
                value={expForm.description}
                onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
                className="sm:col-span-2 rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs"
              />
              <input
                type="number"
                required
                min={0}
                placeholder="Amount ₹"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
              />
              <input
                type="date"
                required
                value={expForm.date}
                onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                className="rounded-lg border border-[#DCE4F0] px-3 py-2 text-xs font-mono-num"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0B1936] px-3 py-2 text-xs font-medium text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Expense</span>
              </button>
            </form>

            <div className="divide-y divide-[#DCE4F0] text-xs">
              {expenses.map((exp) => (
                <div key={exp.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <span className="font-mono-num text-slate-500 mr-2">{exp.date}</span>
                    <span className="font-medium text-[#0B1936] mr-2">[{exp.category}]</span>
                    <span className="text-slate-700">{exp.description}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-num font-semibold text-[#0B1936]">
                      {formatINR(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => adminDeleteExpense(exp.id)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {mode === 'reports' && (
        <div className="bg-white rounded-xl border border-[#DCE4F0] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE4F0] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0B1936]">
              Product-Wise Sales Report ({period})
            </h3>
            <button
              type="button"
              onClick={() => {
                const headers = ['SKU', 'Product', 'Units Sold', 'Sales Revenue', 'Est. COGS', 'Est. Margin'];
                const rows = financials.productWise.map((p) => [
                  p.sku,
                  p.name,
                  p.qty,
                  p.revenue,
                  p.cost,
                  p.revenue - p.cost,
                ]);
                exportToCsv('bluemoon-product-sales.csv', headers, rows);
              }}
              className="rounded-lg border border-[#DCE4F0] px-3 py-1.5 text-xs font-medium text-[#0B1936]"
            >
              Export Product CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F7F9FC] text-slate-600 border-b border-[#DCE4F0]">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">SKU</th>
                  <th className="text-left px-4 py-3 font-medium">Product</th>
                  <th className="text-right px-4 py-3 font-medium">Units Sold</th>
                  <th className="text-right px-4 py-3 font-medium">Sales Revenue</th>
                  <th className="text-right px-4 py-3 font-medium">Product Cost</th>
                  <th className="text-right px-4 py-3 font-medium">Est. Gross Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4F0]">
                {financials.productWise.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No completed sales recorded in this period.
                    </td>
                  </tr>
                ) : (
                  financials.productWise.map((row) => (
                    <tr key={row.sku}>
                      <td className="px-4 py-2.5 font-mono-num text-slate-500">{row.sku}</td>
                      <td className="px-4 py-2.5 font-medium text-[#0B1936]">{row.name}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num">{row.qty}</td>
                      <td className="px-4 py-2.5 text-right font-mono-num">
                        {formatINR(row.revenue)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num">
                        {formatINR(row.cost)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-num font-semibold text-emerald-700">
                        {formatINR(row.revenue - row.cost)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
