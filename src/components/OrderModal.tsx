import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { AuthUser, MenuItem } from '../types';
import { formatVnd } from '../utils';

interface OrderModalProps {
  item: MenuItem | null;
  currentUser: AuthUser;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: { member_name: string; quantity: number; note: string }) => Promise<void>;
}

const QUICK_NOTES = [
  'Ít cơm',
  'Cơm thêm',
  'Không hành',
  'Không rau',
  'Thêm ớt',
  'Để riêng nước mắm',
  'Không đồ chua',
];

export function OrderModal({ item, currentUser, submitting, onClose, onSubmit }: OrderModalProps) {
  const canOrderForOthers = currentUser.role === 'admin' || currentUser.role === 'manager';
  const [name, setName] = useState(currentUser.full_name);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (item) {
      setName(currentUser.full_name);
      setQuantity(1);
      setNote('');
    }
  }, [item, currentUser.full_name]);

  if (!item) return null;

  const toggleQuickNote = (tag: string) => {
    const parts = note
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = parts.some((p) => p.toLowerCase() === tag.toLowerCase());
    if (exists) {
      setNote(parts.filter((p) => p.toLowerCase() !== tag.toLowerCase()).join(', '));
    } else {
      setNote([...parts, tag].join(', '));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      member_name: canOrderForOthers ? name.trim() || currentUser.full_name : currentUser.full_name,
      quantity,
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-stone-100 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-3xl">
              {item.emoji}
            </div>
            <div>
              <span className="inline-block rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-semibold text-orange-700">
                {item.category}
              </span>
              <h3 className="mt-1 text-lg font-bold text-stone-900">{item.name}</h3>
              <p className="text-sm font-bold text-orange-600">{formatVnd(item.price)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {item.description && (
            <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-600">
              {item.description}
            </p>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Người đặt {canOrderForOthers && <span className="text-xs font-normal text-stone-400">(Quản lý có thể đổi tên để đặt hộ)</span>}
            </label>
            <input
              type="text"
              value={name}
              disabled={!canOrderForOthers}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100 disabled:bg-stone-100 disabled:text-stone-600"
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/70 px-4 py-3">
            <span className="text-sm font-semibold text-stone-700">Số lượng phần</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-700 transition hover:bg-stone-100"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-6 text-center text-base font-bold text-stone-900">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-orange-300 bg-orange-500 text-white transition hover:bg-orange-600"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Ghi chú cho quán (tùy chọn)
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {QUICK_NOTES.map((tag) => {
                const active = note.toLowerCase().includes(tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleQuickNote(tag)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-orange-500 text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {tag}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Hoặc gõ yêu cầu riêng của bạn..."
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition hover:bg-orange-600 active:scale-[0.99] disabled:opacity-60"
          >
            <ShoppingBag className="h-4 w-4" />
            {submitting
              ? 'Đang gửi đơn...'
              : `Xác nhận đặt • ${formatVnd(item.price * quantity)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
