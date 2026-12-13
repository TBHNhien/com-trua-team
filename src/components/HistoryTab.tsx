import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, RefreshCw, Store, Wallet } from 'lucide-react';
import { api } from '../api';
import type { HistoryPayload } from '../types';
import { formatDateVi, formatTimeVn, formatVnd } from '../utils';

export function HistoryTab() {
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [month, setMonth] = useState('');
  const [paidFilter, setPaidFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMyHistory(month || undefined, paidFilter);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [month, paidFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-col gap-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900">Lịch sử đặt món của tôi</h2>
          <p className="text-xs text-stone-500">
            Theo dõi toàn bộ các bữa cơm bạn đã đặt, tổng chi tiêu và trạng thái thanh toán.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 outline-none focus:border-orange-500"
          />
          <select
            value={paidFilter}
            onChange={(e) => setPaidFilter(e.target.value as 'all' | 'paid' | 'unpaid')}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 outline-none focus:border-orange-500"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="unpaid">Chưa thanh toán</option>
            <option value="paid">Đã thanh toán</option>
          </select>
          <button
            type="button"
            onClick={load}
            className="rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
            title="Làm mới"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-orange-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Personal Stats */}
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-stone-500">Tổng số phần</p>
            <p className="mt-1 text-2xl font-extrabold text-stone-900">{data.stats.total_portions}</p>
          </div>
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-stone-500">Tổng chi tiêu</p>
            <p className="mt-1 text-2xl font-extrabold text-orange-600">
              {formatVnd(data.stats.total_amount)}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-stone-500">Đã thanh toán</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">
              {formatVnd(data.stats.paid_amount)}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-stone-500">Chưa thanh toán</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-600">
              {formatVnd(data.stats.unpaid_amount)}
            </p>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      ) : !data || data.orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-2xl">
            <Wallet className="h-6 w-6 text-orange-500" />
          </div>
          <h3 className="mt-3 text-base font-bold text-stone-800">Chưa có lịch sử đặt món</h3>
          <p className="mt-1 text-sm text-stone-500">
            Các bữa cơm bạn đặt sẽ tự động được lưu lại tại đây.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-stone-100 rounded-3xl border border-stone-200 bg-white shadow-xs">
          {data.orders.map((ord) => (
            <div key={ord.id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-2xl">
                  {ord.item_emoji}
                </span>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    {ord.quantity}x {ord.item_name}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                      <Calendar className="h-3 w-3 text-orange-500" />
                      {formatDateVi(ord.session_date)}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Store className="h-3 w-3" />
                      {ord.shop_name}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatTimeVn(ord.created_at)}
                    </span>
                  </div>
                  {ord.note && (
                    <p className="mt-1 text-xs font-medium text-amber-700">📝 Ghi chú: {ord.note}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                <p className="text-base font-extrabold text-stone-900">
                  {formatVnd(ord.item_price * ord.quantity)}
                </p>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    ord.paid
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {ord.paid ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> Đã thanh toán
                    </>
                  ) : (
                    'Chưa thanh toán'
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
