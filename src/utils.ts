import type { FeedbackStatus, TodayPayload, UserRole } from './types';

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

export function formatDateTimeVn(isoUtc: string): string {
  try {
    const normalized = isoUtc.includes('T') ? isoUtc : isoUtc.replace(' ', 'T') + 'Z';
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(normalized));
  } catch {
    return isoUtc;
  }
}

export function getRoleMeta(role: UserRole): { label: string; badgeClass: string } {
  switch (role) {
    case 'admin':
      return { label: 'Admin', badgeClass: 'bg-rose-100 text-rose-700 ring-1 ring-rose-200' };
    case 'manager':
      return { label: 'Quản lý', badgeClass: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200' };
    default:
      return { label: 'Nhân viên', badgeClass: 'bg-sky-100 text-sky-700 ring-1 ring-sky-200' };
  }
}

export function getFeedbackStatusMeta(status: FeedbackStatus): { label: string; badgeClass: string } {
  switch (status) {
    case 'new':
      return { label: 'Mới tiếp nhận', badgeClass: 'bg-rose-100 text-rose-700' };
    case 'in_progress':
      return { label: 'Đang xử lý', badgeClass: 'bg-amber-100 text-amber-800' };
    case 'resolved':
      return { label: 'Đã sửa xong', badgeClass: 'bg-emerald-100 text-emerald-700' };
    case 'closed':
      return { label: 'Đã đóng', badgeClass: 'bg-stone-200 text-stone-600' };
  }
}

export function detectClientEnvironment(): {
  browser: string;
  os: string;
  viewport: string;
  url: string;
} {
  const ua = navigator.userAgent || '';

  // Detect Browser
  let browser = 'Trình duyệt khác';
  if (/Zalo/i.test(ua)) {
    browser = 'Zalo In-App Browser';
  } else if (/coc_coc_browser\/([\d.]+)/i.test(ua)) {
    browser = `Cốc Cốc ${ua.match(/coc_coc_browser\/([\d]+)/i)?.[1] || ''}`.trim();
  } else if (/Edg\/([\d]+)/i.test(ua)) {
    browser = `Microsoft Edge ${ua.match(/Edg\/([\d]+)/i)?.[1] || ''}`.trim();
  } else if (/OPR\/([\d]+)/i.test(ua)) {
    browser = `Opera ${ua.match(/OPR\/([\d]+)/i)?.[1] || ''}`.trim();
  } else if (/Firefox\/([\d]+)/i.test(ua)) {
    browser = `Firefox ${ua.match(/Firefox\/([\d]+)/i)?.[1] || ''}`.trim();
  } else if (/Chrome\/([\d]+)/i.test(ua) && !/Edg/i.test(ua)) {
    browser = `Google Chrome ${ua.match(/Chrome\/([\d]+)/i)?.[1] || ''}`.trim();
  } else if (/Version\/([\d.]+).*Safari/i.test(ua)) {
    browser = `Safari ${ua.match(/Version\/([\d.]+)/i)?.[1] || ''}`.trim();
  }

  // Detect OS
  let os = 'Hệ điều hành khác';
  if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10 / 11';
  else if (/Windows NT 6\.3/i.test(ua)) os = 'Windows 8.1';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone|iPad|iPod/i.test(ua)) {
    const v = ua.match(/OS ([\d_]+)/i)?.[1]?.replace(/_/g, '.');
    os = `iOS${v ? ` ${v}` : ''}`;
  } else if (/Android ([\d.]+)/i.test(ua)) {
    os = `Android ${ua.match(/Android ([\d.]+)/i)?.[1] || ''}`.trim();
  } else if (/Mac OS X ([\d_]+)/i.test(ua)) {
    const v = ua.match(/Mac OS X ([\d_]+)/i)?.[1]?.replace(/_/g, '.');
    os = `macOS${v ? ` ${v}` : ''}`;
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const deviceType = w < 640 ? 'Mobile' : w < 1024 ? 'Tablet' : 'Desktop';

  return {
    browser,
    os,
    viewport: `${w}×${h} (${deviceType})`,
    url: window.location.href,
  };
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
