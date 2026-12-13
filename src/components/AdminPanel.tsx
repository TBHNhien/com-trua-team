import { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ClipboardCopy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { MenuItem, TodayPayload } from '../types';
import { buildZaloInviteText, formatVnd } from '../utils';

interface AdminPanelProps {
  data: TodayPayload;
  adminPin: string | null;
  onUnlock: (pin: string) => void;
  onLockAdmin: () => void;
  onDataUpdated: (data: TodayPayload) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

const EMOJI_CHOICES = ['🍖', '🍗', '🐟', '🥘', '🥩', '🍜', '🍲', '🥗', '🍳', '🍤', '🧋', '🥤', '🍱'];
const CATEGORY_CHOICES = ['Cơm chính', 'Món nước & Bún', 'Món chay', 'Đồ uống', 'Món thêm'];

export function AdminPanel({
  data,
  adminPin,
  onUnlock,
  onLockAdmin,
  onDataUpdated,
  onToast,
}: AdminPanelProps) {
  const [pinInput, setPinInput] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Session form
  const [shopName, setShopName] = useState(data.session.shop_name);
  const [cutoffTime, setCutoffTime] = useState(data.session.cutoff_time);
  const [note, setNote] = useState(data.session.note);
  const [bankInfo, setBankInfo] = useState(data.session.bank_info);
  const [savingSession, setSavingSession] = useState(false);

  // Create / Edit menu item form
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('45000');
  const [newCategory, setNewCategory] = useState('Cơm chính');
  const [newEmoji, setNewEmoji] = useState('🍱');
  const [savingMenu, setSavingMenu] = useState(false);

  // Bulk import from text (copy-paste daily menu)
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkReplace, setBulkReplace] = useState(false);
  const [importingBulk, setImportingBulk] = useState(false);

  // Notify loading
  const [notifying, setNotifying] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    setShopName(data.session.shop_name);
    setCutoffTime(data.session.cutoff_time);
    setNote(data.session.note);
    setBankInfo(data.session.bank_info);
  }, [data.session]);

  const resetMenuForm = () => {
    setEditingId(null);
    setNewName('');
    setNewDesc('');
    setNewPrice('45000');
    setNewCategory('Cơm chính');
    setNewEmoji('🍱');
  };

  const startEditItem = (item: MenuItem) => {
    setEditingId(item.id);
    setNewName(item.name);
    setNewDesc(item.description);
    setNewPrice(String(item.price));
    setNewCategory(item.category);
    setNewEmoji(item.emoji);
    setShowBulk(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    try {
      await api.verifyAdmin(pinInput);
      onUnlock(pinInput);
      setPinInput('');
      onToast('Đã mở khóa chế độ Quản trị!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Mã PIN không đúng', true);
    } finally {
      setVerifying(false);
    }
  };

  if (!adminPin) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
          <KeyRound className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-center text-lg font-extrabold text-stone-900">
          Đăng nhập Quản trị (Admin)
        </h2>
        <p className="mt-1 text-center text-sm text-stone-500">
          Nhập mã PIN để thêm/sửa/xóa thực đơn (CRUD), chốt đơn, đánh dấu thu tiền và gửi thông báo Telegram.
        </p>

        <form onSubmit={handleLogin} className="mt-5 space-y-3">
          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Nhập mã PIN (mặc định: 1234)"
            className="w-full rounded-xl border border-stone-200 px-4 py-3 text-center text-base font-bold tracking-widest outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
            autoFocus
          />
          <button
            type="submit"
            disabled={verifying || !pinInput}
            className="w-full rounded-xl bg-stone-900 py-3 text-sm font-bold text-white transition hover:bg-stone-800 disabled:opacity-50"
          >
            {verifying ? 'Đang kiểm tra...' : 'Mở khóa quản trị'}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-stone-400">
          Mẹo: Bạn có thể đổi mã PIN bằng biến môi trường <code className="rounded bg-stone-100 px-1 py-0.5 text-stone-600">ADMIN_PIN</code> trên Cloudflare Pages.
        </p>
      </div>
    );
  }

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSession(true);
    try {
      const res = await api.updateSession(adminPin, {
        date: data.session.date,
        shop_name: shopName,
        cutoff_time: cutoffTime,
        note,
        bank_info: bankInfo,
      });
      onDataUpdated(res.data);
      onToast('Đã lưu thông tin buổi trưa hôm nay!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi cập nhật', true);
    } finally {
      setSavingSession(false);
    }
  };

  const handleToggleStatus = async () => {
    const nextStatus = data.session.status === 'open' ? 'locked' : 'open';
    try {
      const res = await api.updateSession(adminPin, {
        date: data.session.date,
        status: nextStatus,
      });
      onDataUpdated(res.data);
      onToast(nextStatus === 'locked' ? 'Đã CHỐT đơn hôm nay!' : 'Đã MỞ LẠI đơn đặt cơm!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi đổi trạng thái', true);
    }
  };

  const handleNotify = async (type: 'invite' | 'summary' | 'test', lockSession = false) => {
    setNotifying(type);
    try {
      const res = await api.sendNotify(adminPin, {
        type,
        date: data.session.date,
        lock_session: lockSession,
      });
      if (res.data) onDataUpdated(res.data);
      if (res.ok) {
        onToast(
          res.result.telegram.ok
            ? res.result.telegram.detail
            : res.result.webhook.detail
        );
      } else {
        onToast(`Chưa gửi được: ${res.result.telegram.detail}`, true);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi gửi thông báo', true);
    } finally {
      setNotifying(null);
    }
  };

  const handleCopyInvite = async () => {
    const text = buildZaloInviteText(data, window.location.origin);
    await navigator.clipboard.writeText(text);
    setCopiedInvite(true);
    onToast('Đã copy lời mời đặt cơm + menu! Dán vào nhóm Zalo ngay nhé.');
    setTimeout(() => setCopiedInvite(false), 2500);
  };

  const handleToggleNotifyOnOrder = async () => {
    try {
      const res = await api.updateSettings(adminPin, {
        notify_on_order: !data.settings.notify_on_order,
        date: data.session.date,
      });
      onDataUpdated(res.data);
      onToast(
        res.data.settings.notify_on_order
          ? 'Đã BẬT tự động báo khi có người đặt mới'
          : 'Đã TẮT tự động báo từng đơn lẻ'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi lưu cài đặt', true);
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSavingMenu(true);
    try {
      if (editingId !== null) {
        const res = await api.updateMenuItem(adminPin, editingId, {
          name: newName.trim(),
          description: newDesc.trim(),
          price: Number(newPrice) || 0,
          category: newCategory,
          emoji: newEmoji,
        });
        onDataUpdated(res.data);
        resetMenuForm();
        onToast('Đã cập nhật món ăn thành công!');
      } else {
        const res = await api.addMenuItem(adminPin, {
          date: data.session.date,
          name: newName.trim(),
          description: newDesc.trim(),
          price: Number(newPrice) || 0,
          category: newCategory,
          emoji: newEmoji,
        });
        onDataUpdated(res.data);
        resetMenuForm();
        onToast('Đã thêm món mới vào thực đơn!');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi lưu món ăn', true);
    } finally {
      setSavingMenu(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed: Array<{ name: string; price: number; category: string; emoji: string }> = [];
    for (const line of lines) {
      // Hỗ trợ các kiểu: "Cơm sườn - 45000", "Cơm sườn | 45k", "Cơm sườn: 45.000đ"
      const match = line.match(/^(.+?)\s*[-|:]\s*([\d.,]+)\s*(k|đ|d|vnd)?$/i);
      if (match) {
        const name = match[1].replace(/^[•\-*\d.)\s]+/, '').trim();
        let rawNum = Number(match[2].replace(/[.,]/g, ''));
        if ((match[3] || '').toLowerCase() === 'k' || (rawNum > 0 && rawNum < 500)) {
          rawNum = rawNum * 1000;
        }
        if (name && Number.isFinite(rawNum)) {
          parsed.push({ name, price: rawNum, category: 'Cơm chính', emoji: '🍱' });
        }
      }
    }

    if (parsed.length === 0) {
      onToast('Không đọc được món nào. Nhập dạng mỗi dòng: Tên món - 45000 (hoặc 45k)', true);
      return;
    }

    if (bulkReplace && !window.confirm('Thay toàn bộ menu hôm nay bằng danh sách mới? Các đơn đã đặt hôm nay cũng sẽ bị xóa.')) {
      return;
    }

    setImportingBulk(true);
    try {
      const res = await api.bulkAddMenu(adminPin, {
        date: data.session.date,
        replace_existing: bulkReplace,
        items: parsed,
      });
      onDataUpdated(res.data);
      setBulkText('');
      setShowBulk(false);
      onToast(`Đã nhập thành công ${res.added} món vào thực đơn!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi nhập danh sách món', true);
    } finally {
      setImportingBulk(false);
    }
  };

  const handleToggleAvailable = async (id: number, current: number) => {
    try {
      const res = await api.updateMenuItem(adminPin, id, { is_available: current !== 1 });
      onDataUpdated(res.data);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi cập nhật món', true);
    }
  };

  const handleDeleteMenu = async (id: number) => {
    if (!window.confirm('Xóa món này khỏi thực đơn hôm nay? (Các đơn đã đặt món này cũng sẽ bị xóa)')) {
      return;
    }
    try {
      const res = await api.deleteMenuItem(adminPin, id);
      onDataUpdated(res.data);
      if (editingId === id) resetMenuForm();
      onToast('Đã xóa món khỏi thực đơn.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi xóa món', true);
    }
  };

  const isOpen = data.session.status === 'open';

  return (
    <div className="space-y-6">
      {/* Header status & quick controls */}
      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">Bảng điều khiển Admin</h2>
            <p className="text-xs text-stone-500">
              Telegram:{' '}
              <b className={data.settings.telegram_configured ? 'text-emerald-600' : 'text-amber-600'}>
                {data.settings.telegram_configured ? 'Đã kết nối' : 'Chưa gắn Bot Token'}
              </b>
              {' • '}
              Webhook Zalo:{' '}
              <b className={data.settings.webhook_configured ? 'text-emerald-600' : 'text-stone-400'}>
                {data.settings.webhook_configured ? 'Đã kết nối' : 'Chưa cấu hình (dùng nút Copy Zalo)'}
              </b>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleStatus}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition ${
                isOpen ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isOpen ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              {isOpen ? 'Chốt đơn ngay' : 'Mở lại đơn'}
            </button>
            <button
              type="button"
              onClick={onLockAdmin}
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100"
            >
              Thoát Admin
            </button>
          </div>
        </div>

        {/* Notification Actions */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            disabled={notifying !== null}
            onClick={() => handleNotify('invite')}
            className="flex items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-sky-600 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {notifying === 'invite' ? 'Đang gửi...' : 'Bắn lời mời (Telegram)'}
          </button>

          <button
            type="button"
            disabled={notifying !== null}
            onClick={() => handleNotify('summary', true)}
            className="flex items-center justify-center gap-2 rounded-2xl bg-orange-500 px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-orange-600 disabled:opacity-50"
          >
            <Bell className="h-4 w-4" />
            {notifying === 'summary' ? 'Đang gửi...' : 'Chốt & Báo tổng (Telegram)'}
          </button>

          <button
            type="button"
            onClick={handleCopyInvite}
            className="flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs font-bold text-stone-800 transition hover:bg-stone-100"
          >
            {copiedInvite ? <Check className="h-4 w-4 text-emerald-600" /> : <ClipboardCopy className="h-4 w-4" />}
            Copy lời mời dán Zalo
          </button>

          <button
            type="button"
            disabled={notifying !== null}
            onClick={() => handleNotify('test')}
            className="flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-xs font-bold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
          >
            {notifying === 'test' ? 'Đang test...' : 'Test kết nối Bot'}
          </button>
        </div>

        <label className="mt-4 flex cursor-pointer items-center justify-between rounded-2xl bg-stone-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-stone-800">
              Tự động báo vào Telegram mỗi khi có người đặt mới
            </p>
            <p className="text-xs text-stone-500">
              Tắt đi nếu team đông và bạn chỉ muốn gửi 1 tin nhắn chốt đơn tổng hợp.
            </p>
          </div>
          <input
            type="checkbox"
            checked={data.settings.notify_on_order}
            onChange={handleToggleNotifyOnOrder}
            className="h-5 w-5 accent-orange-500"
          />
        </label>
      </div>

      {/* Menu Manager (Full CRUD + Bulk Import) */}
      <div className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-stone-900">
              Quản lý thực đơn — CRUD ({data.menu.length} món)
            </h3>
            <p className="text-xs text-stone-500">
              Thêm mới, sửa tên/giá, đánh dấu hết món, xóa món hoặc dán nhanh menu hàng ngày từ quán.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowBulk((v) => !v);
              setEditingId(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-700 transition hover:bg-orange-100"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {showBulk ? 'Đóng nhập nhanh' : 'Dán nhanh nhiều món'}
          </button>
        </div>

        {/* Bulk paste form */}
        {showBulk && (
          <form onSubmit={handleBulkImport} className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4">
            <p className="text-xs font-bold text-orange-900">
              Dán nhanh thực đơn từ tin nhắn quán (mỗi dòng 1 món theo dạng: <code>Tên món - Giá</code>)
            </p>
            <textarea
              rows={5}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'Cơm sườn nướng - 45k\nCơm gà xối mỡ - 48000\nBún bò Huế - 50k\nTrà tắc - 15k'}
              className="w-full rounded-xl border border-orange-200 bg-white p-3 font-mono text-xs outline-none focus:border-orange-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={bulkReplace}
                  onChange={(e) => setBulkReplace(e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
                Xóa menu cũ hôm nay và thay bằng danh sách này
              </label>
              <button
                type="submit"
                disabled={importingBulk || !bulkText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {importingBulk ? 'Đang nhập...' : 'Nhập danh sách món'}
              </button>
            </div>
          </form>
        )}

        {/* Create / Edit single dish form */}
        <form
          onSubmit={handleSaveMenu}
          className={`space-y-3 rounded-2xl p-4 ${
            editingId !== null ? 'border border-amber-300 bg-amber-50/60' : 'bg-stone-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
              {editingId !== null ? '✏️ Đang chỉnh sửa món ăn' : '➕ Thêm món mới'}
            </p>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetMenuForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-stone-800"
              >
                <X className="h-3.5 w-3.5" /> Hủy sửa
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EMOJI_CHOICES.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setNewEmoji(e)}
                className={`flex h-9 w-9 items-center justify-center rounded-xl text-lg transition ${
                  newEmoji === e ? 'bg-orange-500 shadow-xs ring-2 ring-orange-200' : 'bg-white hover:bg-stone-100'
                }`}
              >
                {e}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên món (VD: Cơm sườn nướng)"
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500 sm:col-span-2"
              required
            />
            <input
              type="number"
              step="1000"
              min="0"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="Giá (VNĐ)"
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              required
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Mô tả ngắn (tùy chọn)"
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500 sm:col-span-2"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            >
              {CATEGORY_CHOICES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={savingMenu}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-orange-600 disabled:opacity-50"
          >
            {editingId !== null ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {savingMenu
              ? 'Đang lưu...'
              : editingId !== null
              ? 'Lưu thay đổi món này'
              : 'Thêm vào thực đơn'}
          </button>
        </form>

        {/* Dish list */}
        <div className="divide-y divide-stone-100">
          {data.menu.map((item) => (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition ${
                editingId === item.id ? 'bg-amber-50' : ''
              }`}
            >
              <div className={`flex items-center gap-3 ${item.is_available ? '' : 'opacity-45'}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-xl">
                  {item.emoji}
                </span>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    {item.name}
                    {!item.is_available && (
                      <span className="ml-2 rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                        Hết món
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-stone-500">
                    {item.category} • <b className="text-orange-600">{formatVnd(item.price)}</b>
                    {item.description ? ` • ${item.description}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startEditItem(item)}
                  className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                  title="Sửa món ăn"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAvailable(item.id, item.is_available)}
                  className="rounded-lg border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
                  title={item.is_available ? 'Đánh dấu hết món' : 'Mở bán lại'}
                >
                  {item.is_available ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteMenu(item.id)}
                  className="rounded-lg border border-stone-200 p-2 text-stone-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  title="Xóa món"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Session Info Editor */}
      <form
        onSubmit={handleSaveSession}
        className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
      >
        <h3 className="text-base font-extrabold text-stone-900">Thông tin buổi trưa hôm nay</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Tên quán ăn</label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600">Giờ chốt đơn</label>
            <input
              type="text"
              value={cutoffTime}
              onChange={(e) => setCutoffTime(e.target.value)}
              placeholder="10:30"
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Thông tin chuyển khoản (Ngân hàng - STK - Tên)
            </label>
            <input
              type="text"
              value={bankInfo}
              onChange={(e) => setBankInfo(e.target.value)}
              placeholder="VD: Vietcombank - 0987654321 - TRAN VAN B"
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-stone-600">
              Ghi chú / Thông báo cho team
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingSession}
          className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-stone-800 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {savingSession ? 'Đang lưu...' : 'Lưu thông tin'}
        </button>
      </form>
    </div>
  );
}
