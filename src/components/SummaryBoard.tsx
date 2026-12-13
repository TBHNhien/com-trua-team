import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  CreditCard,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type { TodayPayload } from '../types';
import { buildZaloSummaryText, formatTimeVn, formatVnd } from '../utils';

interface SummaryBoardProps {
  data: TodayPayload;
  myName: string;
  adminPin: string | null;
  onDeleteOrder: (id: number) => Promise<void>;
  onTogglePaid: (id: number, paid: boolean) => Promise<void>;
  onToast: (msg: string) => void;
}

export function SummaryBoard({
  data,
  myName,
  adminPin,
  onDeleteOrder,
  onTogglePaid,
  onToast,
}: SummaryBoardProps) {
  const [subTab, setSubTab] = useState<'dish' | 'member' | 'feed'>('dish');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedBank, setCopiedBank] = useState(false);

  const handleCopySummary = async () => {
    const text = buildZaloSummaryText(data);
    await navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    onToast('Đã copy bảng chốt đơn! Dán thẳng vào nhóm Zalo nhé.');
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  const handleCopyBank = async () => {
    if (!data.session.bank_info) return;
    await navigator.clipboard.writeText(data.session.bank_info);
    setCopiedBank(true);
    onToast('Đã copy thông tin chuyển khoản!');
    setTimeout(() => setCopiedBank(false), 2000);
  };

  const isLocked = data.session.status !== 'open';

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">Tổng số phần</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {data.summary.total_quantity}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">Người tham gia</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {data.summary.member_count}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">Tổng tiền đơn</p>
          <p className="mt-1 text-2xl font-extrabold text-orange-600">
            {formatVnd(data.summary.total_amount)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-stone-500">Đã thu tiền</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600">
            {formatVnd(data.summary.paid_amount)}
          </p>
        </div>
      </div>

      {/* Bank info + Copy Zalo button */}
      <div className="flex flex-col gap-3 rounded-2xl border border-orange-200/80 bg-gradient-to-r from-orange-50 to-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-orange-600 shadow-xs">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">
              Thông tin chuyển khoản
            </p>
            <p className="mt-0.5 text-sm font-bold text-stone-900">
              {data.session.bank_info || 'Chưa cập nhật số tài khoản (vào Quản trị để thêm)'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {data.session.bank_info && (
            <button
              type="button"
              onClick={handleCopyBank}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-orange-100/60"
            >
              {copiedBank ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
              Copy STK
            </button>
          )}
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white shadow-sm shadow-orange-500/20 transition hover:bg-orange-600"
          >
            {copiedSummary ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            Copy chốt đơn gửi Zalo
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 rounded-2xl bg-stone-200/60 p-1">
        <button
          type="button"
          onClick={() => setSubTab('dish')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            subTab === 'dish' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <UtensilsCrossed className="h-4 w-4" />
          Gom theo món ({data.summary.by_dish.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('member')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            subTab === 'member' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Users className="h-4 w-4" />
          Theo người ({data.summary.member_count})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('feed')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            subTab === 'feed' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Clock className="h-4 w-4" />
          Chi tiết ({data.orders.length})
        </button>
      </div>

      {/* Empty state */}
      {data.orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-3xl">
            🍽️
          </div>
          <h3 className="mt-3 text-base font-bold text-stone-800">Chưa có đơn đặt nào hôm nay</h3>
          <p className="mt-1 text-sm text-stone-500">
            Hãy là người mở hàng đầu tiên trong tab Thực đơn nhé!
          </p>
        </div>
      ) : (
        <>
          {/* Tab 1: Gom theo món (để đọc cho quán) */}
          {subTab === 'dish' && (
            <div className="space-y-3">
              {data.summary.by_dish.map((dish) => (
                <div
                  key={dish.menu_item_id}
                  className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-2xl">
                        {dish.emoji}
                      </span>
                      <div>
                        <h4 className="font-bold text-stone-900">{dish.name}</h4>
                        <p className="text-xs text-stone-500">
                          {formatVnd(dish.price)} / phần • Người đặt: {dish.members.join(', ')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center rounded-full bg-orange-500 px-3 py-1 text-sm font-extrabold text-white">
                        {dish.total_quantity} phần
                      </span>
                      <p className="mt-1 text-xs font-bold text-stone-600">
                        {formatVnd(dish.total_amount)}
                      </p>
                    </div>
                  </div>
                  {dish.notes.length > 0 && (
                    <div className="mt-3 rounded-xl bg-amber-50/80 px-3.5 py-2 text-xs text-amber-900">
                      <span className="font-bold">Ghi chú riêng: </span>
                      {dish.notes.map((n, idx) => (
                        <span key={idx}>
                          {idx > 0 && ' • '}
                          <b>{n.member_name}</b>
                          {n.quantity > 1 ? ` (x${n.quantity})` : ''}: {n.note}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Tab 2: Theo từng người (để thu tiền) */}
          {subTab === 'member' && (
            <div className="space-y-3">
              {data.summary.by_member.map((member) => {
                const isMe =
                  myName.trim() !== '' &&
                  member.member_name.toLowerCase() === myName.trim().toLowerCase();
                return (
                  <div
                    key={member.member_name}
                    className={`rounded-2xl border bg-white p-4 shadow-xs ${
                      isMe ? 'border-orange-300 ring-1 ring-orange-200' : 'border-stone-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-sm font-extrabold text-stone-700">
                          {member.member_name.charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-stone-900">{member.member_name}</h4>
                            {isMe && (
                              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-700">
                                Bạn
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-500">{member.total_quantity} phần</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-extrabold text-stone-900">
                          {formatVnd(member.total_amount)}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            member.all_paid
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {member.all_paid ? '✓ Đã thanh toán' : 'Chưa thanh toán'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 divide-y divide-stone-100 border-t border-stone-100 pt-2">
                      {member.orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="flex items-center justify-between gap-2 py-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-stone-800">
                              {ord.item_emoji} {ord.quantity}x {ord.item_name}
                              <span className="ml-2 text-xs text-stone-400">
                                ({formatVnd(ord.item_price * ord.quantity)})
                              </span>
                            </p>
                            {ord.note && (
                              <p className="text-xs text-amber-700">Ghi chú: {ord.note}</p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {adminPin && (
                              <button
                                type="button"
                                onClick={() => onTogglePaid(ord.id, !ord.paid)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                  ord.paid
                                    ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                                    : 'border border-stone-200 bg-stone-50 text-stone-600 hover:bg-emerald-50 hover:text-emerald-700'
                                }`}
                                title="Đánh dấu đã thu tiền"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {ord.paid ? 'Đã CK' : 'Thu tiền'}
                              </button>
                            )}
                            {(!isLocked || adminPin) && (
                              <button
                                type="button"
                                onClick={() => onDeleteOrder(ord.id)}
                                className="rounded-lg p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                                title="Hủy món này"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 3: Lịch sử đặt */}
          {subTab === 'feed' && (
            <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200/80 bg-white shadow-xs">
              {data.orders.map((ord) => (
                <div key={ord.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xl">
                      {ord.item_emoji}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-stone-900">
                        {ord.member_name}{' '}
                        <span className="font-normal text-stone-500">đặt</span> {ord.quantity}x{' '}
                        {ord.item_name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        <span>{formatVnd(ord.item_price * ord.quantity)}</span>
                        <span>•</span>
                        <span>{formatTimeVn(ord.created_at)}</span>
                        {ord.note && (
                          <>
                            <span>•</span>
                            <span className="font-medium text-amber-700">“{ord.note}”</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  {(!isLocked || adminPin) && (
                    <button
                      type="button"
                      onClick={() => onDeleteOrder(ord.id)}
                      className="rounded-xl p-2 text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                      title="Xóa đơn này"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
