import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Flame,
  ListChecks,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Store,
  Utensils,
} from 'lucide-react';
import { api } from './api';
import { AdminPanel } from './components/AdminPanel';
import { OrderModal } from './components/OrderModal';
import { SummaryBoard } from './components/SummaryBoard';
import type { MenuItem, TodayPayload } from './types';
import { formatDateVi, formatVnd } from './utils';

const NAME_STORAGE_KEY = 'com_trua_member_name';
const ADMIN_PIN_STORAGE_KEY = 'com_trua_admin_pin';

export default function App() {
  const [data, setData] = useState<TodayPayload | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState<'menu' | 'orders' | 'admin'>('menu');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Tất cả');
  const [orderingItem, setOrderingItem] = useState<MenuItem | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const [myName, setMyName] = useState(() => localStorage.getItem(NAME_STORAGE_KEY) || '');
  const [adminPin, setAdminPin] = useState<string | null>(() =>
    sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY)
  );
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const showToast = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3200);
  }, []);

  const fetchData = useCallback(async (date?: string, silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const payload = await api.getToday(date || undefined);
      setData(payload);
      if (!date) setSelectedDate(payload.session.date);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu thực đơn.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-refresh mỗi 30s để đồng bộ đơn của team realtime
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchData(selectedDate, true);
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [fetchData, selectedDate]);

  const categories = useMemo(() => {
    if (!data) return ['Tất cả'];
    const set = new Set(data.menu.map((m) => m.category));
    return ['Tất cả', ...Array.from(set)];
  }, [data]);

  const dishOrderCount = useMemo(() => {
    const map = new Map<number, number>();
    if (!data) return map;
    for (const d of data.summary.by_dish) {
      map.set(d.menu_item_id, d.total_quantity);
    }
    return map;
  }, [data]);

  const filteredMenu = useMemo(() => {
    if (!data) return [];
    return data.menu.filter((item) => {
      if (category !== 'Tất cả' && item.category !== category) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, category, search]);

  const myTodaySummary = useMemo(() => {
    if (!data || !myName.trim()) return null;
    return (
      data.summary.by_member.find(
        (m) => m.member_name.toLowerCase() === myName.trim().toLowerCase()
      ) || null
    );
  }, [data, myName]);

  const handleOrderSubmit = async (payload: {
    member_name: string;
    quantity: number;
    note: string;
  }) => {
    if (!data || !orderingItem) return;
    setSubmittingOrder(true);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, payload.member_name);
      setMyName(payload.member_name);
      const res = await api.createOrder({
        date: data.session.date,
        menu_item_id: orderingItem.id,
        ...payload,
      });
      setData(res.data);
      setOrderingItem(null);
      showToast(`Đã đặt ${payload.quantity}x ${orderingItem.name} cho ${payload.member_name}!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Đặt món thất bại', true);
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleDeleteOrder = async (id: number) => {
    try {
      const res = await api.deleteOrder(id, adminPin || undefined);
      setData(res.data);
      showToast('Đã hủy món thành công.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể hủy món', true);
    }
  };

  const handleTogglePaid = async (id: number, paid: boolean) => {
    if (!adminPin) return;
    try {
      const res = await api.togglePaid(id, paid, adminPin);
      setData(res.data);
      showToast(paid ? 'Đã đánh dấu đã chuyển khoản ✓' : 'Đã bỏ đánh dấu thanh toán');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật thanh toán', true);
    }
  };

  const handleUnlockAdmin = (pin: string) => {
    sessionStorage.setItem(ADMIN_PIN_STORAGE_KEY, pin);
    setAdminPin(pin);
  };

  const handleLockAdmin = () => {
    sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
    setAdminPin(null);
    showToast('Đã thoát chế độ Quản trị.');
  };

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    fetchData(date, true);
  };

  const isOpen = data?.session.status === 'open';

  return (
    <div className="min-h-screen pb-24">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-xl shadow-sm shadow-orange-500/25">
              🍱
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-stone-900 sm:text-lg">
                Cơm Trưa Team
              </h1>
              <p className="hidden text-[11px] font-medium text-stone-500 sm:block">
                Đặt nhanh 5 giây • Chạy trên Cloudflare Workers + D1
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {data && (
              <div className="relative hidden items-center sm:flex">
                <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-stone-400" />
                <input
                  type="date"
                  value={selectedDate || data.session.date}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="rounded-xl border border-stone-200 bg-stone-50 py-1.5 pl-8 pr-2.5 text-xs font-semibold text-stone-700 outline-none focus:border-orange-500"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => fetchData(selectedDate, true)}
              disabled={refreshing}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-100"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-orange-500' : ''}`} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-5xl gap-1 px-4 pb-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition sm:flex-none sm:px-5 sm:text-sm ${
              activeTab === 'menu'
                ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Utensils className="h-4 w-4" />
            Thực đơn
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition sm:flex-none sm:px-5 sm:text-sm ${
              activeTab === 'orders'
                ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <ListChecks className="h-4 w-4" />
            Đã đặt
            {data && data.summary.total_quantity > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-extrabold ${
                  activeTab === 'orders'
                    ? 'bg-white/25 text-white'
                    : 'bg-orange-100 text-orange-700'
                }`}
              >
                {data.summary.total_quantity}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition sm:flex-none sm:px-5 sm:text-sm ${
              activeTab === 'admin'
                ? 'bg-stone-900 text-white shadow-sm'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Settings className="h-4 w-4" />
            Quản trị
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 pt-5">
        {loading ? (
          <div className="space-y-4">
            <div className="h-36 animate-pulse rounded-3xl bg-stone-200/70" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-2xl bg-stone-200/70" />
              ))}
            </div>
          </div>
        ) : error || !data ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="font-bold text-red-700">{error || 'Không thể tải dữ liệu'}</p>
            <button
              type="button"
              onClick={() => fetchData(selectedDate)}
              className="mt-3 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              Thử lại
            </button>
          </div>
        ) : (
          <>
            {/* Session Hero Banner */}
            <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-stone-800 to-orange-950 p-5 text-white shadow-lg sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        isOpen
                          ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30'
                          : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/30'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isOpen ? 'animate-pulse bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      {isOpen ? 'Đang mở đặt cơm' : 'Đã chốt đơn'}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-stone-200">
                      <Clock className="h-3.5 w-3.5 text-orange-400" />
                      Chốt lúc {data.session.cutoff_time}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-stone-200">
                      {formatDateVi(data.session.date)}
                    </span>
                  </div>

                  <h2 className="flex items-center gap-2 text-xl font-extrabold sm:text-2xl">
                    <Store className="h-5 w-5 shrink-0 text-orange-400" />
                    {data.session.shop_name}
                  </h2>

                  {data.session.note && (
                    <p className="max-w-2xl text-xs leading-relaxed text-stone-300 sm:text-sm">
                      📌 {data.session.note}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-4 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-xs">
                  <div>
                    <p className="text-[11px] text-stone-300">Team đã đặt</p>
                    <p className="text-lg font-extrabold text-white">
                      {data.summary.total_quantity} phần
                    </p>
                  </div>
                  <div className="h-8 w-px bg-white/15" />
                  <div>
                    <p className="text-[11px] text-stone-300">Tạm tính</p>
                    <p className="text-lg font-extrabold text-orange-400">
                      {formatVnd(data.summary.total_amount)}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Tab 1: Thực đơn */}
            {activeTab === 'menu' && (
              <div className="space-y-4">
                {!isOpen && (
                  <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                    <Lock className="h-4 w-4 shrink-0" />
                    Đơn cơm ngày {formatDateVi(data.session.date)} đã chốt. Bạn có thể xem tổng hợp
                    ở tab <b className="mx-1">Đã đặt</b> hoặc nhờ Admin mở lại nhé.
                  </div>
                )}

                {/* Search + Category Filters */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                          category === cat
                            ? 'bg-stone-900 text-white shadow-xs'
                            : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="relative sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm món ăn..."
                      className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                    />
                  </div>
                </div>

                {/* Dish Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredMenu.map((item) => {
                    const count = dishOrderCount.get(item.id) || 0;
                    const disabled = !isOpen || item.is_available !== 1;
                    return (
                      <div
                        key={item.id}
                        className={`group relative flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition ${
                          disabled
                            ? 'border-stone-200/70 opacity-65'
                            : 'border-stone-200/90 hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-2xl transition group-hover:scale-105">
                              {item.emoji}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {count > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-700">
                                  <Flame className="h-3 w-3" />
                                  {count} đã chọn
                                </span>
                              )}
                              {item.is_available !== 1 && (
                                <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-bold text-stone-600">
                                  Hết món
                                </span>
                              )}
                            </div>
                          </div>

                          <h3 className="mt-3 text-base font-bold text-stone-900">{item.name}</h3>
                          {item.description && (
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                          <span className="text-base font-extrabold text-orange-600">
                            {formatVnd(item.price)}
                          </span>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => setOrderingItem(item)}
                            className="inline-flex items-center gap-1 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs shadow-orange-500/20 transition hover:bg-orange-600 active:scale-95 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:shadow-none"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Đặt món
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab 2: Danh sách đã đặt */}
            {activeTab === 'orders' && (
              <SummaryBoard
                data={data}
                myName={myName}
                adminPin={adminPin}
                onDeleteOrder={handleDeleteOrder}
                onTogglePaid={handleTogglePaid}
                onToast={showToast}
              />
            )}

            {/* Tab 3: Quản trị */}
            {activeTab === 'admin' && (
              <AdminPanel
                data={data}
                adminPin={adminPin}
                onUnlock={handleUnlockAdmin}
                onLockAdmin={handleLockAdmin}
                onDataUpdated={setData}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      {/* Floating bar showing current user's order */}
      {myTodaySummary && activeTab === 'menu' && (
        <div className="fixed inset-x-0 bottom-4 z-30 mx-auto max-w-md px-4">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className="flex w-full items-center justify-between rounded-2xl bg-stone-900 px-4 py-3 text-left text-white shadow-xl shadow-stone-900/25 transition hover:bg-stone-800"
          >
            <div>
              <p className="text-xs text-stone-400">
                Đơn hôm nay của <b className="text-white">{myTodaySummary.member_name}</b>
              </p>
              <p className="text-sm font-bold">
                {myTodaySummary.total_quantity} phần •{' '}
                <span className="text-orange-400">{formatVnd(myTodaySummary.total_amount)}</span>
              </p>
            </div>
            <span className="rounded-xl bg-orange-500 px-3 py-1.5 text-xs font-bold">
              Xem đơn →
            </span>
          </button>
        </div>
      )}

      {/* Order Modal */}
      <OrderModal
        item={orderingItem}
        defaultName={myName}
        submitting={submittingOrder}
        onClose={() => setOrderingItem(null)}
        onSubmit={handleOrderSubmit}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed right-4 top-20 z-50 max-w-sm animate-bounce">
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-bold text-white shadow-xl ${
              toast.isError ? 'bg-rose-600' : 'bg-stone-900'
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
