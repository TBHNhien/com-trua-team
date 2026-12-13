import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bug, Globe, Laptop, Monitor, Send } from 'lucide-react';
import { api } from '../api';
import type { FeedbackRow } from '../types';
import { detectClientEnvironment, formatDateTimeVn, getFeedbackStatusMeta } from '../utils';

interface FeedbackTabProps {
  defaultScreenName: string;
  onToast: (msg: string, isError?: boolean) => void;
}

const SCREEN_OPTIONS = [
  'Thực đơn hôm nay',
  'Modal đặt món',
  'Danh sách đã đặt (Tổng hợp)',
  'Lịch sử đặt món của tôi',
  'Trang Đăng nhập / Quên mật khẩu',
  'Trang Quản trị (Admin / CRUD Menu)',
  'Nhật ký hệ thống (Audit Logs)',
  'Khác',
];

const CATEGORY_OPTIONS = [
  'Lỗi giao diện (UI / Hiển thị)',
  'Lỗi chức năng / API',
  'Chậm / Lag',
  'Lỗi đăng nhập / Phân quyền',
  'Đề xuất tính năng mới',
];

const SEVERITY_OPTIONS = ['Thấp', 'Trung bình', 'Cao', 'Nghiêm trọng'];

export function FeedbackTab({ defaultScreenName, onToast }: FeedbackTabProps) {
  const env = useMemo(() => detectClientEnvironment(), []);

  const [screenName, setScreenName] = useState(
    SCREEN_OPTIONS.includes(defaultScreenName) ? defaultScreenName : 'Thực đơn hôm nay'
  );
  const [category, setCategory] = useState(CATEGORY_OPTIONS[1]);
  const [severity, setSeverity] = useState('Trung bình');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [myFeedbacks, setMyFeedbacks] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMine = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMyFeedbacks();
      setMyFeedbacks(res.feedbacks);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      await api.submitFeedback({
        screen_name: screenName,
        category,
        severity,
        title: title.trim(),
        description: description.trim(),
        browser_info: env.browser,
        os_info: env.os,
        viewport_info: env.viewport,
        page_url: env.url,
      });
      setTitle('');
      setDescription('');
      onToast('Đã gửi báo lỗi / góp ý thành công! Admin sẽ xem và phản hồi sớm.');
      await loadMine();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gửi feedback thất bại', true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Form card */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <Bug className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">
              Góp ý & Báo lỗi hệ thống (Feedback)
            </h2>
            <p className="text-xs text-stone-500">
              Gặp lỗi hiển thị, lỗi đặt cơm hoặc muốn góp ý tính năng? Hệ thống tự động ghi nhận trình
              duyệt & hệ điều hành của bạn để đội kỹ thuật tái hiện lỗi nhanh nhất.
            </p>
          </div>
        </div>

        {/* Auto-detected environment info */}
        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-xs sm:grid-cols-3">
          <div className="flex items-center gap-2 text-sky-900">
            <Globe className="h-4 w-4 shrink-0 text-sky-600" />
            <div>
              <p className="text-[10px] font-semibold uppercase text-sky-600">Trình duyệt tự nhận</p>
              <p className="font-bold">{env.browser}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sky-900">
            <Laptop className="h-4 w-4 shrink-0 text-sky-600" />
            <div>
              <p className="text-[10px] font-semibold uppercase text-sky-600">Hệ điều hành</p>
              <p className="font-bold">{env.os}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sky-900">
            <Monitor className="h-4 w-4 shrink-0 text-sky-600" />
            <div>
              <p className="text-[10px] font-semibold uppercase text-sky-600">Màn hình thiết bị</p>
              <p className="font-bold">{env.viewport}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Màn hình gặp lỗi *
            </label>
            <select
              value={screenName}
              onChange={(e) => setScreenName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-500"
            >
              {SCREEN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">Phân loại *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-500"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">Mức độ nghiêm trọng</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-500"
            >
              {SEVERITY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-stone-700">
            Tóm tắt ngắn gọn lỗi / góp ý *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Bấm nút Đặt món trên iPhone bị lệch nút xác nhận"
            className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-stone-700">
            Mô tả chi tiết lỗi xảy ra như thế nào *
          </label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Bạn đã bấm vào đâu, màn hình báo lỗi gì, mong muốn hoạt động ra sao..."
            className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-xs font-bold text-white shadow-sm shadow-orange-500/20 transition hover:bg-orange-600 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {submitting ? 'Đang gửi...' : 'Gửi Feedback tới Admin'}
        </button>
      </form>

      {/* My submitted feedbacks */}
      <div className="space-y-3 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs">
        <h3 className="text-base font-extrabold text-stone-900">
          Feedback bạn đã gửi ({myFeedbacks.length})
        </h3>
        {loading ? (
          <div className="h-16 animate-pulse rounded-2xl bg-stone-100" />
        ) : myFeedbacks.length === 0 ? (
          <p className="text-xs text-stone-500">Bạn chưa gửi báo lỗi hoặc góp ý nào.</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {myFeedbacks.map((fb) => {
              const st = getFeedbackStatusMeta(fb.status);
              return (
                <div key={fb.id} className="space-y-1.5 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-stone-400">#{fb.id}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${st.badgeClass}`}>
                        {st.label}
                      </span>
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                        {fb.screen_name}
                      </span>
                      <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
                        {fb.severity}
                      </span>
                    </div>
                    <span className="text-[11px] text-stone-400">{formatDateTimeVn(fb.created_at)}</span>
                  </div>
                  <h4 className="text-sm font-bold text-stone-900">{fb.title}</h4>
                  <p className="text-xs leading-relaxed text-stone-600">{fb.description}</p>
                  <p className="text-[11px] text-stone-400">
                    Môi trường: {fb.browser_info} • {fb.os_info} • {fb.viewport_info}
                  </p>
                  {fb.admin_note && (
                    <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                      <b>Phản hồi từ Admin:</b> {fb.admin_note}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
