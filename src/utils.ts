import type { TodayPayload } from './types';

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export function formatDateVi(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatTimeVn(isoUtc: string): string {
  try {
    const normalized = isoUtc.includes('T') ? isoUtc : isoUtc.replace(' ', 'T') + 'Z';
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(normalized));
  } catch {
    return '';
  }
}

export function buildZaloInviteText(data: TodayPayload, appUrl: string): string {
  const available = data.menu.filter((m) => m.is_available === 1);
  const lines = available
    .slice(0, 10)
    .map((m) => `• ${m.emoji} ${m.name} — ${formatVnd(m.price)}`)
    .join('\n');

  return [
    `🍽️ MỜI TEAM ĐẶT CƠM TRƯA (${formatDateVi(data.session.date)})`,
    `🏪 Quán: ${data.session.shop_name}`,
    `⏰ Chốt đơn lúc: ${data.session.cutoff_time}`,
    data.session.note ? `📌 Lưu ý: ${data.session.note}` : '',
    '',
    '📋 Thực đơn hôm nay:',
    lines,
    '',
    `👉 Đặt cơm nhanh tại đây: ${appUrl}`,
  ]
    .filter((l, i, arr) => !(l === '' && arr[i - 1] === ''))
    .join('\n');
}

export function buildZaloSummaryText(data: TodayPayload): string {
  const dishLines =
    data.summary.by_dish.length > 0
      ? data.summary.by_dish
          .map((d) => {
            const notes =
              d.notes.length > 0
                ? `\n   ↳ Ghi chú: ${d.notes.map((n) => `${n.member_name} (${n.note})`).join(', ')}`
                : '';
            return `• ${d.total_quantity}x ${d.emoji} ${d.name} — ${formatVnd(d.total_amount)}${notes}`;
          })
          .join('\n')
      : '• Chưa có đơn nào.';

  const memberLines =
    data.summary.by_member.length > 0
      ? data.summary.by_member
          .map((m) => `• ${m.member_name}: ${formatVnd(m.total_amount)} ${m.all_paid ? '✅' : '⏳'}`)
          .join('\n')
      : '';

  return [
    `🔔 CHỐT ĐƠN CƠM TRƯA (${formatDateVi(data.session.date)})`,
    `🏪 Quán: ${data.session.shop_name}`,
    '',
    '📦 TỔNG HỢP THEO MÓN (Đặt quán):',
    dishLines,
    '',
    `👉 Tổng: ${data.summary.total_quantity} phần (${data.summary.member_count} người) — ${formatVnd(data.summary.total_amount)}`,
    memberLines ? `\n👥 CHI TIẾT THU TIỀN:\n${memberLines}` : '',
    data.session.bank_info ? `\n💳 Chuyển khoản: ${data.session.bank_info}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
