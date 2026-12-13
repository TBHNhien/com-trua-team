import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Bug,
  Check,
  ClipboardCopy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ScrollText,
  Search,
  Send,
  Shield,
  Trash2,
  Unlock,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { api } from '../api';
import type {
  AdminUserRow,
  AuditLogRow,
  AuthUser,
  FeedbackRow,
  FeedbackStatus,
  MenuItem,
  PendingResetRow,
  TodayPayload,
  UserRole,
} from '../types';
import {
  buildZaloInviteText,
  formatDateTimeVn,
  formatVnd,
  getFeedbackStatusMeta,
  getRoleMeta,
} from '../utils';

interface AdminPanelProps {
  currentUser: AuthUser;
  data: TodayPayload;
  onDataUpdated: (data: TodayPayload) => void;
  onToast: (msg: string, isError?: boolean) => void;
}

const EMOJI_CHOICES = ['🍖', '🍗', '🐟', '🥘', '🥩', '🍜', '🍲', '🥗', '🍳', '🍤', '🧋', '🥤', '🍱'];
const CATEGORY_CHOICES = ['Cơm chính', 'Món nước & Bún', 'Món chay', 'Đồ uống', 'Món thêm'];

const ACTION_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  AUTH_REGISTER: { label: 'Đăng ký', cls: 'bg-emerald-100 text-emerald-700' },
  AUTH_LOGIN: { label: 'Đăng nhập', cls: 'bg-sky-100 text-sky-700' },
  AUTH_LOGIN_FAILED: { label: 'Sai đăng nhập', cls: 'bg-rose-100 text-rose-700' },
  AUTH_LOGOUT: { label: 'Đăng xuất', cls: 'bg-stone-200 text-stone-700' },
  AUTH_FORGOT_PASSWORD: { label: 'Quên MK', cls: 'bg-amber-100 text-amber-800' },
  AUTH_RESET_PASSWORD: { label: 'Đổi MK', cls: 'bg-emerald-100 text-emerald-800' },
  ORDER_CREATE: { label: 'Đặt món', cls: 'bg-orange-100 text-orange-700' },
  ORDER_DELETE: { label: 'Hủy món', cls: 'bg-rose-100 text-rose-700' },
  ORDER_TOGGLE_PAID: { label: 'Thu tiền', cls: 'bg-emerald-100 text-emerald-700' },
  MENU_CREATE: { label: 'Thêm món', cls: 'bg-indigo-100 text-indigo-700' },
  MENU_UPDATE: { label: 'Sửa món', cls: 'bg-indigo-100 text-indigo-700' },
  MENU_DELETE: { label: 'Xóa món', cls: 'bg-rose-100 text-rose-700' },
  MENU_BULK_IMPORT: { label: 'Nhập menu', cls: 'bg-indigo-100 text-indigo-700' },
  SESSION_UPDATE: { label: 'Cập nhật phiên', cls: 'bg-amber-100 text-amber-800' },
  NOTIFY_SEND: { label: 'Gửi TB', cls: 'bg-sky-100 text-sky-700' },
  USER_ROLE_UPDATE: { label: 'Đổi quyền', cls: 'bg-purple-100 text-purple-700' },
  USER_STATUS_UPDATE: { label: 'Khóa/Mở TK', cls: 'bg-purple-100 text-purple-700' },
  FEEDBACK_CREATE: { label: 'Báo lỗi mới', cls: 'bg-rose-100 text-rose-700' },
  FEEDBACK_STATUS_UPDATE: { label: 'Xử lý lỗi', cls: 'bg-emerald-100 text-emerald-700' },
};

export function AdminPanel({ currentUser, data, onDataUpdated, onToast }: AdminPanelProps) {
  const isAdmin = currentUser.role === 'admin';
  const [subTab, setSubTab] = useState<'menu' | 'users' | 'logs' | 'feedbacks'>('menu');

  // ===== Tab 1: Session + Menu CRUD =====
  const [shopName, setShopName] = useState(data.session.shop_name);
  const [cutoffTime, setCutoffTime] = useState(data.session.cutoff_time);
  const [note, setNote] = useState(data.session.note);
  const [bankInfo, setBankInfo] = useState(data.session.bank_info);
  const [savingSession, setSavingSession] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('45000');
  const [newCategory, setNewCategory] = useState('Cơm chính');
  const [newEmoji, setNewEmoji] = useState('🍱');
  const [savingMenu, setSavingMenu] = useState(false);

  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkReplace, setBulkReplace] = useState(false);
  const [importingBulk, setImportingBulk] = useState(false);

  const [notifying, setNotifying] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // ===== Tab 2: Users & RBAC =====
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [pendingResets, setPendingResets] = useState<PendingResetRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // ===== Tab 3: Audit Logs =====
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [logActionFilter, setLogActionFilter] = useState('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);

  // ===== Tab 4: Feedbacks =====
  const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>([]);
  const [fbStatusFilter, setFbStatusFilter] = useState('all');
  const [loadingFeedbacks, setLoadingFeedbacks] = useState(false);
  const [editingFbId, setEditingFbId] = useState<number | null>(null);
  const [fbDraftStatus, setFbDraftStatus] = useState<FeedbackStatus>('in_progress');
  const [fbDraftNote, setFbDraftNote] = useState('');

  useEffect(() => {
    setShopName(data.session.shop_name);
    setCutoffTime(data.session.cutoff_time);
    setNote(data.session.note);
    setBankInfo(data.session.bank_info);
  }, [data.session]);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const res = await api.getAdminUsers();
      setUsers(res.users);
      setPendingResets(res.pending_resets);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không tải được danh sách người dùng', true);
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin, onToast]);

  const loadLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingLogs(true);
    try {
      const res = await api.getAuditLogs({
        action: logActionFilter,
        q: logSearch.trim() || undefined,
        limit: 120,
      });
      setLogs(res.logs);
      setTotalLogs(res.total_count);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không tải được nhật ký hệ thống', true);
    } finally {
      setLoadingLogs(false);
    }
  }, [isAdmin, logActionFilter, logSearch, onToast]);

  const loadFeedbacks = useCallback(async () => {
    setLoadingFeedbacks(true);
    try {
      const res = await api.getAdminFeedbacks(fbStatusFilter);
      setFeedbacks(res.feedbacks);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không tải được danh sách feedback', true);
    } finally {
      setLoadingFeedbacks(false);
    }
  }, [fbStatusFilter, onToast]);

  useEffect(() => {
    if (subTab === 'users') loadUsers();
    else if (subTab === 'logs') loadLogs();
    else if (subTab === 'feedbacks') loadFeedbacks();
  }, [subTab, loadUsers, loadLogs, loadFeedbacks]);

  // ===== Handlers: Session / Menu =====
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

  const handleSaveSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSession(true);
    try {
      const res = await api.updateSession({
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
      const res = await api.updateSession({ date: data.session.date, status: nextStatus });
      onDataUpdated(res.data);
      onToast(nextStatus === 'locked' ? 'Đã CHỐT đơn hôm nay!' : 'Đã MỞ LẠI đơn đặt cơm!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi đổi trạng thái', true);
    }
  };

  const handleNotify = async (type: 'invite' | 'summary' | 'test', lockSession = false) => {
    setNotifying(type);
    try {
      const res = await api.sendNotify({ type, date: data.session.date, lock_session: lockSession });
      if (res.data) onDataUpdated(res.data);
      if (res.ok) {
        onToast(res.result.telegram.ok ? res.result.telegram.detail : res.result.webhook.detail);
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
    await navigator.clipboard.writeText(buildZaloInviteText(data, window.location.origin));
    setCopiedInvite(true);
    onToast('Đã copy lời mời đặt cơm + menu! Dán vào nhóm Zalo ngay nhé.');
    setTimeout(() => setCopiedInvite(false), 2500);
  };

  const handleToggleNotifyOnOrder = async () => {
    try {
      const res = await api.updateSettings({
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
        const res = await api.updateMenuItem(editingId, {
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
        const res = await api.addMenuItem({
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

    if (bulkReplace && !window.confirm('Thay toàn bộ menu hôm nay bằng danh sách mới? Các đơn hôm nay sẽ bị xóa.')) {
      return;
    }

    setImportingBulk(true);
    try {
      const res = await api.bulkAddMenu({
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
      const res = await api.updateMenuItem(id, { is_available: current !== 1 });
      onDataUpdated(res.data);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi cập nhật món', true);
    }
  };

  const handleDeleteMenu = async (id: number) => {
    if (!window.confirm('Xóa món này khỏi thực đơn hôm nay? (Các đơn đã đặt món này cũng sẽ bị xóa)')) return;
    try {
      const res = await api.deleteMenuItem(id);
      onDataUpdated(res.data);
      if (editingId === id) resetMenuForm();
      onToast('Đã xóa món khỏi thực đơn.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi xóa món', true);
    }
  };

  // ===== Handlers: Users RBAC =====
  const handleRoleChange = async (userId: number, role: UserRole) => {
    try {
      await api.updateUser(userId, { role });
      onToast('Đã cập nhật phân quyền thành công!');
      await loadUsers();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không đổi được quyền', true);
    }
  };

  const handleToggleActive = async (user: AdminUserRow) => {
    try {
      await api.updateUser(user.id, { is_active: user.is_active !== 1 });
      onToast(user.is_active === 1 ? `Đã khóa tài khoản ${user.full_name}` : `Đã mở khóa ${user.full_name}`);
      await loadUsers();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái tài khoản', true);
    }
  };

  // ===== Handlers: Feedback =====
  const handleSaveFeedback = async (id: number) => {
    try {
      await api.updateFeedback(id, { status: fbDraftStatus, admin_note: fbDraftNote });
      setEditingFbId(null);
      onToast('Đã cập nhật trạng thái & phản hồi Feedback!');
      await loadFeedbacks();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi cập nhật feedback', true);
    }
  };

  const isOpen = data.session.status === 'open';

  return (
    <div className="space-y-5">
      {/* Admin Sub-Navigation */}
      <div className="flex flex-wrap gap-2 rounded-2xl bg-stone-200/70 p-1.5">
        <button
          type="button"
          onClick={() => setSubTab('menu')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
            subTab === 'menu' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Utensils className="h-4 w-4" />
          Thực đơn & Phiên
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
              subTab === 'users' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Users className="h-4 w-4" />
            Phân quyền ({users.length || '…'})
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
              subTab === 'logs' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <ScrollText className="h-4 w-4" />
            Nhật ký (Logs)
          </button>
        )}

        <button
          type="button"
          onClick={() => setSubTab('feedbacks')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
            subTab === 'feedbacks' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Bug className="h-4 w-4" />
          Feedback lỗi
        </button>
      </div>

      {/* ================= TAB 1: MENU & SESSION ================= */}
      {subTab === 'menu' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">Điều khiển nhanh & Thông báo</h2>
                <p className="text-xs text-stone-500">
                  Email Reset (Resend):{' '}
                  <b className={data.settings.email_configured ? 'text-emerald-600' : 'text-amber-600'}>
                    {data.settings.email_configured ? 'Đã kết nối' : 'Chưa gắn RESEND_API_KEY'}
                  </b>
                  {' • '}
                  Telegram:{' '}
                  <b className={data.settings.telegram_configured ? 'text-emerald-600' : 'text-amber-600'}>
                    {data.settings.telegram_configured ? 'Đã kết nối' : 'Chưa gắn Bot Token'}
                  </b>
                </p>
              </div>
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
            </div>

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
                  Tắt đi nếu team đông và chỉ muốn gửi 1 tin nhắn chốt đơn tổng hợp.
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

          {/* Menu CRUD */}
          <div className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  Quản lý thực đơn — Full CRUD ({data.menu.length} món)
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

            {showBulk && (
              <form onSubmit={handleBulkImport} className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4">
                <p className="text-xs font-bold text-orange-900">
                  Dán nhanh thực đơn (mỗi dòng 1 món theo dạng: <code>Tên món - Giá</code>)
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

          {/* Session Info */}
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
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-stone-600">Ghi chú cho team</label>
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
      )}

      {/* ================= TAB 2: USERS & RBAC (ADMIN ONLY) ================= */}
      {subTab === 'users' && isAdmin && (
        <div className="space-y-5">
          {/* Role Matrix Legend */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex items-center gap-2 font-bold text-rose-800">
                <Shield className="h-4 w-4" /> Admin (Quản trị viên)
              </div>
              <p className="mt-1 text-xs text-rose-700">
                Toàn quyền: CRUD thực đơn, chốt đơn, thu tiền, phân quyền nhân viên, xem Audit Logs và xử lý Feedback.
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <Shield className="h-4 w-4" /> Manager (Quản lý đặt cơm)
              </div>
              <p className="mt-1 text-xs text-amber-800">
                CRUD thực đơn, đổi quán/STK, chốt/mở đơn, thu tiền, gửi Telegram và xử lý Feedback (không sửa phân quyền/logs).
              </p>
            </div>
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
              <div className="flex items-center gap-2 font-bold text-sky-800">
                <Users className="h-4 w-4" /> Member (Nhân viên)
              </div>
              <p className="mt-1 text-xs text-sky-800">
                Xem thực đơn, đặt & tự hủy món của mình khi đơn mở, xem lịch sử cá nhân và gửi Feedback lỗi.
              </p>
            </div>
          </div>

          {/* Pending password resets (super helpful when RESEND_API_KEY isn't configured yet) */}
          {pendingResets.length > 0 && (
            <div className="rounded-3xl border border-amber-300 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
                <KeyRound className="h-4 w-4" />
                Yêu cầu Quên mật khẩu đang chờ ({pendingResets.length})
              </div>
              <p className="mt-0.5 text-xs text-amber-800">
                Nếu chưa cấu hình gửi mail Resend, bạn có thể gửi trực tiếp mã 6 số dưới đây cho nhân viên:
              </p>
              <div className="mt-3 space-y-2">
                {pendingResets.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2 text-xs shadow-2xs"
                  >
                    <span className="font-semibold text-stone-800">{r.email}</span>
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-orange-100 px-2.5 py-1 font-mono text-sm font-extrabold tracking-widest text-orange-700">
                        {r.code}
                      </span>
                      <span className="text-stone-400">Hết hạn: {formatDateTimeVn(r.expires_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Users Table */}
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-stone-900">
                Danh sách tài khoản nhân viên ({users.length})
              </h3>
              <button
                type="button"
                onClick={loadUsers}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
                Làm mới
              </button>
            </div>

            <div className="divide-y divide-stone-100">
              {users.map((u) => {
                const roleMeta = getRoleMeta(u.role);
                const isSelf = u.id === currentUser.id;
                return (
                  <div
                    key={u.id}
                    className={`flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center ${
                      u.is_active !== 1 ? 'opacity-55' : ''
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-stone-900">{u.full_name}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${roleMeta.badgeClass}`}>
                          {roleMeta.label}
                        </span>
                        {isSelf && (
                          <span className="rounded-full bg-stone-900 px-2 py-0.5 text-[10px] font-bold text-white">
                            Bạn
                          </span>
                        )}
                        {u.is_active !== 1 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            Đang bị khóa
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {u.email}
                        {u.department ? ` • ${u.department}` : ''} • Đã đặt {u.order_count} đơn
                        {u.last_login_at ? ` • Login gần nhất: ${formatDateTimeVn(u.last_login_at)}` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                        className="rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-stone-800 outline-none focus:border-orange-500 disabled:opacity-50"
                      >
                        <option value="admin">Admin</option>
                        <option value="manager">Quản lý (Manager)</option>
                        <option value="member">Nhân viên (Member)</option>
                      </select>

                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                            u.is_active === 1
                              ? 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {u.is_active === 1 ? 'Khóa TK' : 'Mở khóa'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: AUDIT LOGS (ADMIN ONLY) ================= */}
      {subTab === 'logs' && isAdmin && (
        <div className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-extrabold text-stone-900">
                Nhật ký hoạt động hệ thống — Audit Logs ({totalLogs} bản ghi)
              </h3>
              <p className="text-xs text-stone-500">
                Ghi nhận đầy đủ đăng nhập, đặt/hủy món, chỉnh sửa thực đơn, phân quyền, báo lỗi kèm IP & thiết bị.
              </p>
            </div>
            <button
              type="button"
              onClick={loadLogs}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <select
              value={logActionFilter}
              onChange={(e) => setLogActionFilter(e.target.value)}
              className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 outline-none focus:border-orange-500"
            >
              <option value="ALL">Tất cả hành động</option>
              <option value="AUTH_">Đăng nhập / Bảo mật (Auth)</option>
              <option value="ORDER_">Đặt món / Hủy / Thu tiền</option>
              <option value="MENU_">Thực đơn (CRUD Menu)</option>
              <option value="USER_">Phân quyền & Tài khoản</option>
              <option value="FEEDBACK_">Feedback / Báo lỗi</option>
              <option value="SESSION_UPDATE">Cập nhật phiên</option>
              <option value="NOTIFY_SEND">Gửi thông báo</option>
            </select>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadLogs()}
                placeholder="Tìm theo tên, email, IP hoặc nội dung..."
                className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-orange-500"
              />
            </div>

            <button
              type="button"
              onClick={loadLogs}
              className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
            >
              Lọc log
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-[11px] uppercase text-stone-500">
                  <th className="py-2.5 pr-3">Thời gian</th>
                  <th className="py-2.5 pr-3">Hành động</th>
                  <th className="py-2.5 pr-3">Người thực hiện</th>
                  <th className="py-2.5 pr-3">Chi tiết</th>
                  <th className="py-2.5">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {logs.map((log) => {
                  const meta = ACTION_BADGE_MAP[log.action] || {
                    label: log.action,
                    cls: 'bg-stone-100 text-stone-700',
                  };
                  return (
                    <tr key={log.id} className="align-top hover:bg-stone-50/70">
                      <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-[11px] text-stone-500">
                        {formatDateTimeVn(log.created_at)}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-bold text-stone-900">{log.user_name}</p>
                        {log.user_email && <p className="text-[11px] text-stone-400">{log.user_email}</p>}
                      </td>
                      <td className="py-2.5 pr-3 text-stone-700">{log.detail}</td>
                      <td className="whitespace-nowrap py-2.5 font-mono text-[11px] text-stone-400">
                        {log.ip_address}
                      </td>
                    </tr>
                  );
                })}
                {logs.length === 0 && !loadingLogs && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-stone-400">
                      Không có bản ghi log nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 4: FEEDBACK MANAGER (ADMIN & MANAGER) ================= */}
      {subTab === 'feedbacks' && (
        <div className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-stone-900">
                Quản lý Feedback & Báo lỗi ({feedbacks.length})
              </h3>
              <p className="text-xs text-stone-500">
                Hiển thị rõ màn hình gặp lỗi, trình duyệt, hệ điều hành và độ phân giải của người dùng.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={fbStatusFilter}
                onChange={(e) => setFbStatusFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-700 outline-none focus:border-orange-500"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="new">Mới tiếp nhận</option>
                <option value="in_progress">Đang xử lý</option>
                <option value="resolved">Đã sửa xong</option>
                <option value="closed">Đã đóng</option>
              </select>
              <button
                type="button"
                onClick={loadFeedbacks}
                className="rounded-xl border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
              >
                <RefreshCw className={`h-4 w-4 ${loadingFeedbacks ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {feedbacks.length === 0 ? (
            <p className="py-8 text-center text-xs text-stone-400">Chưa có feedback lỗi nào.</p>
          ) : (
            <div className="space-y-3">
              {feedbacks.map((fb) => {
                const st = getFeedbackStatusMeta(fb.status);
                const isEditing = editingFbId === fb.id;
                return (
                  <div key={fb.id} className="rounded-2xl border border-stone-200/90 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-stone-400">#{fb.id}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.badgeClass}`}>
                          {st.label}
                        </span>
                        <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                          🖥️ {fb.screen_name}
                        </span>
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          {fb.severity}
                        </span>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                          {fb.category}
                        </span>
                      </div>
                      <span className="text-[11px] text-stone-400">{formatDateTimeVn(fb.created_at)}</span>
                    </div>

                    <h4 className="mt-2 text-sm font-extrabold text-stone-900">{fb.title}</h4>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-stone-700">
                      {fb.description}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-2 rounded-xl bg-sky-50/70 px-3 py-2 text-[11px] text-sky-900">
                      <span>👤 <b>{fb.user_name}</b> {fb.user_email ? `(${fb.user_email})` : ''}</span>
                      <span>•</span>
                      <span>🌐 <b>{fb.browser_info || 'Không rõ'}</b></span>
                      <span>•</span>
                      <span>💻 <b>{fb.os_info || 'Không rõ'}</b></span>
                      <span>•</span>
                      <span>📐 {fb.viewport_info || 'Không rõ'}</span>
                    </div>

                    {isEditing ? (
                      <div className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3">
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={fbDraftStatus}
                            onChange={(e) => setFbDraftStatus(e.target.value as FeedbackStatus)}
                            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold outline-none"
                          >
                            <option value="new">Mới tiếp nhận</option>
                            <option value="in_progress">Đang xử lý</option>
                            <option value="resolved">Đã sửa xong</option>
                            <option value="closed">Đã đóng</option>
                          </select>
                          <input
                            type="text"
                            value={fbDraftNote}
                            onChange={(e) => setFbDraftNote(e.target.value)}
                            placeholder="Ghi chú phản hồi cho nhân viên..."
                            className="flex-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-orange-500"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingFbId(null)}
                            className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-600"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveFeedback(fb.id)}
                            className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-stone-800"
                          >
                            Lưu xử lý
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {fb.admin_note ? (
                          <p className="text-xs text-emerald-800">
                            <b>Phản hồi:</b> {fb.admin_note}
                          </p>
                        ) : (
                          <span className="text-xs text-stone-400">Chưa có phản hồi</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFbId(fb.id);
                            setFbDraftStatus(fb.status);
                            setFbDraftNote(fb.admin_note || '');
                          }}
                          className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                        >
                          Cập nhật trạng thái / Phản hồi
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
