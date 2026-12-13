import { Hono } from 'hono';
import { handle } from 'hono/cloudflare-pages';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  hashPassword,
  parseCookie,
  random6DigitCode,
  randomHex,
  sha256Hex,
  verifyPassword,
} from '../../server/crypto';
import {
  type AppEnv,
  ensureSchema,
  formatDateVi,
  formatVnd,
  getOrCreateSession,
  getSetting,
  getVietnamDateString,
  loadSessionPayload,
  type MenuItemRow,
  type SafeUser,
  toSafeUser,
  type UserRole,
  type UserRow,
  writeAuditLog,
} from '../../server/db';
import { escapeHtml, sendNotifications, sendResetPasswordEmail } from '../../server/mailer';

type Variables = {
  user: SafeUser | null;
  ip: string;
  userAgent: string;
};

const app = new Hono<{ Bindings: AppEnv; Variables: Variables }>().basePath('/api');

function getClientMeta(req: Request) {
  const ip =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1';
  const userAgent = req.headers.get('user-agent') || '';
  const isHttps = req.url.startsWith('https://');
  return { ip, userAgent, isHttps };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Middleware: tự động đọc session cookie & gắn c.get('user')
app.use('*', async (c, next) => {
  await ensureSchema(c.env.DB);
  const { ip, userAgent } = getClientMeta(c.req.raw);
  c.set('ip', ip);
  c.set('userAgent', userAgent);
  c.set('user', null);

  const token = parseCookie(c.req.header('cookie'), 'ct_session');
  if (token) {
    const tokenHash = await sha256Hex(token);
    const row = await c.env.DB
      .prepare(
        `SELECT u.*
         FROM auth_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND u.is_active = 1`
      )
      .bind(tokenHash)
      .first<UserRow>();

    if (row) {
      c.set('user', toSafeUser(row));
    }
  }

  await next();
});

function requireAuth(user: SafeUser | null) {
  if (!user) return { ok: false as const, status: 401 as const, error: 'Vui lòng đăng nhập để tiếp tục.' };
  return { ok: true as const, user };
}

function requireRole(user: SafeUser | null, allowed: UserRole[]) {
  if (!user) return { ok: false as const, status: 401 as const, error: 'Vui lòng đăng nhập để tiếp tục.' };
  if (!allowed.includes(user.role)) {
    return {
      ok: false as const,
      status: 403 as const,
      error: 'Bạn không có quyền thực hiện thao tác này.',
    };
  }
  return { ok: true as const, user };
}

// ==================== HEALTH ====================

app.get('/health', (c) => {
  return c.json({ ok: true, date_vn: getVietnamDateString(), runtime: 'cloudflare-workers' });
});

// ==================== AUTH & PASSWORD RESET ====================

app.get('/auth/me', async (c) => {
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>();
  return c.json({
    user: c.get('user'),
    user_count: Number(countRow?.cnt || 0),
    email_configured: Boolean(c.env.RESEND_API_KEY),
  });
});

app.post('/auth/register', async (c) => {
  const body = await c.req.json<{
    email?: string;
    full_name?: string;
    password?: string;
    department?: string;
  }>();

  const email = (body.email || '').trim().toLowerCase();
  const fullName = (body.full_name || '').trim();
  const password = body.password || '';
  const department = (body.department || '').trim().slice(0, 60);

  if (!isValidEmail(email)) {
    return c.json({ error: 'Địa chỉ email không hợp lệ.' }, 400);
  }
  if (fullName.length < 2 || fullName.length > 60) {
    return c.json({ error: 'Họ tên cần từ 2 đến 60 ký tự.' }, 400);
  }
  if (password.length < 6) {
    return c.json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' }, 400);
  }

  const existing = await c.env.DB
    .prepare('SELECT id FROM users WHERE email = ?')
    .bind(email)
    .first<{ id: number }>();
  if (existing) {
    return c.json({ error: 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng Quên mật khẩu.' }, 409);
  }

  // Tài khoản đầu tiên đăng ký HOẶC trùng ADMIN_EMAIL sẽ tự động nhận quyền Admin
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) AS cnt FROM users').first<{ cnt: number }>();
  const adminEmail = (c.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const role: UserRole = Number(countRow?.cnt || 0) === 0 || (adminEmail && email === adminEmail) ? 'admin' : 'member';

  const passwordHash = await hashPassword(password);
  const insert = await c.env.DB
    .prepare(
      `INSERT INTO users (email, full_name, password_hash, role, department, is_active, last_login_at)
       VALUES (?, ?, ?, ?, ?, 1, datetime('now'))`
    )
    .bind(email, fullName, passwordHash, role, department)
    .run();

  const userId = Number(insert.meta.last_row_id);
  const created = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first<UserRow>();
  const safeUser = toSafeUser(created!);

  // Tạo session cookie
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const { ip, userAgent, isHttps } = getClientMeta(c.req.raw);

  await c.env.DB
    .prepare(
      `INSERT INTO auth_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, datetime('now', '+14 days'))`
    )
    .bind(userId, tokenHash, ip, userAgent.slice(0, 250))
    .run();

  await writeAuditLog(c.env.DB, {
    user: safeUser,
    action: 'AUTH_REGISTER',
    targetType: 'user',
    targetId: userId,
    detail: `Đăng ký tài khoản mới (${email}) với quyền ${role.toUpperCase()}`,
    ip,
    userAgent,
  });

  c.header('Set-Cookie', buildSessionCookie(rawToken, isHttps));
  return c.json({ ok: true, user: safeUser }, 201);
});

app.post('/auth/login', async (c) => {
  const body = await c.req.json<{ email?: string; password?: string }>();
  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  const { ip, userAgent, isHttps } = getClientMeta(c.req.raw);

  if (!email || !password) {
    return c.json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' }, 400);
  }

  const user = await c.env.DB
    .prepare('SELECT * FROM users WHERE email = ?')
    .bind(email)
    .first<UserRow>();

  if (!user) {
    await writeAuditLog(c.env.DB, {
      emailFallback: email,
      nameFallback: email,
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'auth',
      detail: `Đăng nhập thất bại: email không tồn tại (${email})`,
      ip,
      userAgent,
    });
    return c.json({ error: 'Email hoặc mật khẩu không đúng.' }, 401);
  }

  if (user.is_active !== 1) {
    await writeAuditLog(c.env.DB, {
      user: toSafeUser(user),
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'user',
      targetId: user.id,
      detail: `Tài khoản đang bị khóa thử đăng nhập (${email})`,
      ip,
      userAgent,
    });
    return c.json({ error: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin.' }, 403);
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    await writeAuditLog(c.env.DB, {
      user: toSafeUser(user),
      action: 'AUTH_LOGIN_FAILED',
      targetType: 'user',
      targetId: user.id,
      detail: `Nhập sai mật khẩu cho tài khoản ${email}`,
      ip,
      userAgent,
    });
    return c.json({ error: 'Email hoặc mật khẩu không đúng.' }, 401);
  }

  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);

  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).bind(user.id),
    c.env.DB
      .prepare(
        `INSERT INTO auth_sessions (user_id, token_hash, ip_address, user_agent, expires_at)
         VALUES (?, ?, ?, ?, datetime('now', '+14 days'))`
      )
      .bind(user.id, tokenHash, ip, userAgent.slice(0, 250)),
  ]);

  const safeUser = toSafeUser(user);
  await writeAuditLog(c.env.DB, {
    user: safeUser,
    action: 'AUTH_LOGIN',
    targetType: 'user',
    targetId: user.id,
    detail: `Đăng nhập thành công (${email})`,
    ip,
    userAgent,
  });

  c.header('Set-Cookie', buildSessionCookie(rawToken, isHttps));
  return c.json({ ok: true, user: safeUser });
});

app.post('/auth/logout', async (c) => {
  const { ip, userAgent, isHttps } = getClientMeta(c.req.raw);
  const token = parseCookie(c.req.header('cookie'), 'ct_session');
  const user = c.get('user');

  if (token) {
    const tokenHash = await sha256Hex(token);
    await c.env.DB.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(tokenHash).run();
  }

  if (user) {
    await writeAuditLog(c.env.DB, {
      user,
      action: 'AUTH_LOGOUT',
      targetType: 'user',
      targetId: user.id,
      detail: `Đăng xuất khỏi hệ thống`,
      ip,
      userAgent,
    });
  }

  c.header('Set-Cookie', buildClearSessionCookie(isHttps));
  return c.json({ ok: true });
});

app.post('/auth/forgot-password', async (c) => {
  const body = await c.req.json<{ email?: string }>();
  const email = (body.email || '').trim().toLowerCase();
  const { ip, userAgent } = getClientMeta(c.req.raw);

  if (!isValidEmail(email)) {
    return c.json({ error: 'Vui lòng nhập địa chỉ email hợp lệ.' }, 400);
  }

  const user = await c.env.DB
    .prepare('SELECT * FROM users WHERE email = ? AND is_active = 1')
    .bind(email)
    .first<UserRow>();

  if (!user) {
    // Vẫn ghi log nhưng trả thông báo chung để tránh lộ danh sách email
    await writeAuditLog(c.env.DB, {
      emailFallback: email,
      nameFallback: email,
      action: 'AUTH_FORGOT_PASSWORD',
      targetType: 'auth',
      detail: `Yêu cầu quên mật khẩu cho email chưa đăng ký: ${email}`,
      ip,
      userAgent,
    });
    return c.json({
      ok: true,
      email_sent: Boolean(c.env.RESEND_API_KEY),
      message: 'Nếu email tồn tại trong hệ thống, mã khôi phục mật khẩu đã được tạo.',
    });
  }

  const code = random6DigitCode();
  const rawToken = randomHex(24);
  const tokenHash = await sha256Hex(rawToken);
  const origin = (c.env.APP_URL || new URL(c.req.url).origin).replace(/\/$/, '');
  const resetUrl = `${origin}/?reset_token=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(email)}`;

  // Hủy các mã cũ chưa dùng của user này
  await c.env.DB.batch([
    c.env.DB
      .prepare(`UPDATE password_resets SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL`)
      .bind(user.id),
    c.env.DB
      .prepare(
        `INSERT INTO password_resets (user_id, email, code, token_hash, expires_at)
         VALUES (?, ?, ?, ?, datetime('now', '+30 minutes'))`
      )
      .bind(user.id, email, code, tokenHash),
  ]);

  const mailRes = await sendResetPasswordEmail(c.env, {
    toEmail: email,
    fullName: user.full_name,
    code,
    resetUrl,
  });

  // Nếu chưa cấu hình Email API, gửi mã hỗ trợ về Telegram Admin nếu có
  if (!mailRes.sent && c.env.TELEGRAM_BOT_TOKEN && c.env.TELEGRAM_CHAT_ID) {
    const htmlMsg =
      `🔐 <b>Yêu cầu đặt lại mật khẩu</b>\n` +
      `👤 ${escapeHtml(user.full_name)} (${escapeHtml(email)})\n` +
      `🔑 Mã xác nhận (30 phút): <code>${code}</code>`;
    const plainMsg = `🔐 Yêu cầu đặt lại mật khẩu: ${user.full_name} (${email}) - Mã: ${code}`;
    c.executionCtx.waitUntil(sendNotifications(c.env, htmlMsg, plainMsg));
  }

  await writeAuditLog(c.env.DB, {
    user: toSafeUser(user),
    action: 'AUTH_FORGOT_PASSWORD',
    targetType: 'user',
    targetId: user.id,
    detail: `Tạo mã đặt lại mật khẩu (${mailRes.sent ? 'Đã gửi email qua Resend' : 'Chưa gắn RESEND_API_KEY — Admin có thể xem mã trong Quản trị'})`,
    ip,
    userAgent,
  });

  return c.json({
    ok: true,
    email_sent: mailRes.sent,
    message: mailRes.sent
      ? `Đã gửi email chứa mã xác nhận 6 số và link đặt lại mật khẩu tới ${email}. Vui lòng kiểm tra hộp thư (kể cả Spam).`
      : 'Đã tạo mã xác nhận 6 số! Hệ thống chưa cấu hình gửi mail tự động (RESEND_API_KEY), vui lòng nhắn Admin lấy mã trong mục Quản trị → Phân quyền.',
  });
});

app.post('/auth/reset-password', async (c) => {
  const body = await c.req.json<{
    email?: string;
    code?: string;
    token?: string;
    new_password?: string;
  }>();

  const newPassword = body.new_password || '';
  const { ip, userAgent } = getClientMeta(c.req.raw);

  if (newPassword.length < 6) {
    return c.json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' }, 400);
  }

  let resetRow: { id: number; user_id: number; email: string } | null = null;

  if (body.token) {
    const tokenHash = await sha256Hex(body.token.trim());
    resetRow = await c.env.DB
      .prepare(
        `SELECT id, user_id, email FROM password_resets
         WHERE token_hash = ? AND used_at IS NULL AND expires_at > datetime('now')`
      )
      .bind(tokenHash)
      .first();
  } else if (body.email && body.code) {
    const email = body.email.trim().toLowerCase();
    const code = body.code.trim();
    resetRow = await c.env.DB
      .prepare(
        `SELECT id, user_id, email FROM password_resets
         WHERE email = ? AND code = ? AND used_at IS NULL AND expires_at > datetime('now')
         ORDER BY id DESC LIMIT 1`
      )
      .bind(email, code)
      .first();
  } else {
    return c.json({ error: 'Vui lòng nhập email và mã xác nhận 6 số.' }, 400);
  }

  if (!resetRow) {
    return c.json({ error: 'Mã xác nhận hoặc đường dẫn không đúng / đã hết hạn (30 phút).' }, 400);
  }

  const newHash = await hashPassword(newPassword);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(newHash, resetRow.user_id),
    c.env.DB.prepare(`UPDATE password_resets SET used_at = datetime('now') WHERE id = ?`).bind(resetRow.id),
    c.env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(resetRow.user_id),
  ]);

  const user = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(resetRow.user_id).first<UserRow>();
  await writeAuditLog(c.env.DB, {
    user: user ? toSafeUser(user) : null,
    emailFallback: resetRow.email,
    action: 'AUTH_RESET_PASSWORD',
    targetType: 'user',
    targetId: resetRow.user_id,
    detail: `Đặt lại mật khẩu mới thành công và thu hồi các phiên đăng nhập cũ`,
    ip,
    userAgent,
  });

  return c.json({ ok: true, message: 'Đổi mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.' });
});

// ==================== LUNCH TODAY & ORDERS ====================

app.get('/today', async (c) => {
  const auth = requireAuth(c.get('user'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const requestedDate = c.req.query('date') || getVietnamDateString();
  const payload = await loadSessionPayload(c.env.DB, requestedDate, c.env);
  return c.json(payload);
});

app.get('/my-history', async (c) => {
  const auth = requireAuth(c.get('user'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const month = (c.req.query('month') || '').trim(); // YYYY-MM
  const paidFilter = c.req.query('paid') || 'all';

  let sql = `
    SELECT o.id, o.quantity, o.note, o.paid, o.created_at,
           s.date AS session_date, s.shop_name, s.status AS session_status,
           m.name AS item_name, m.price AS item_price, m.emoji AS item_emoji, m.category AS item_category
    FROM orders o
    JOIN sessions s ON s.id = o.session_id
    JOIN menu_items m ON m.id = o.menu_item_id
    WHERE (o.user_id = ? OR (o.user_id IS NULL AND LOWER(o.member_name) = LOWER(?)))
  `;
  const binds: (string | number)[] = [auth.user.id, auth.user.full_name];

  if (/^\d{4}-\d{2}$/.test(month)) {
    sql += ` AND substr(s.date, 1, 7) = ?`;
    binds.push(month);
  }
  if (paidFilter === 'paid') {
    sql += ` AND o.paid = 1`;
  } else if (paidFilter === 'unpaid') {
    sql += ` AND o.paid = 0`;
  }

  sql += ` ORDER BY s.date DESC, o.created_at DESC LIMIT 200`;

  const rows = await c.env.DB.prepare(sql).bind(...binds).all<{
    id: number;
    quantity: number;
    note: string;
    paid: number;
    created_at: string;
    session_date: string;
    shop_name: string;
    session_status: string;
    item_name: string;
    item_price: number;
    item_emoji: string;
    item_category: string;
  }>();

  let totalPortions = 0;
  let totalAmount = 0;
  let paidAmount = 0;
  let unpaidAmount = 0;

  for (const r of rows.results) {
    const amt = r.item_price * r.quantity;
    totalPortions += r.quantity;
    totalAmount += amt;
    if (r.paid) paidAmount += amt;
    else unpaidAmount += amt;
  }

  return c.json({
    orders: rows.results,
    stats: {
      total_orders: rows.results.length,
      total_portions: totalPortions,
      total_amount: totalAmount,
      paid_amount: paidAmount,
      unpaid_amount: unpaidAmount,
    },
  });
});

app.post('/orders', async (c) => {
  const auth = requireAuth(c.get('user'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = await c.req.json<{
    date?: string;
    menu_item_id?: number;
    member_name?: string;
    quantity?: number;
    note?: string;
  }>();

  // Nhân viên đặt theo tên tài khoản mình; Admin/Manager có thể đặt hộ tên khác nếu muốn
  const canOrderForOthers = auth.user.role === 'admin' || auth.user.role === 'manager';
  const requestedName = (body.member_name || '').trim();
  const memberName = canOrderForOthers && requestedName ? requestedName : auth.user.full_name;

  const menuItemId = Number(body.menu_item_id);
  const quantity = Math.min(20, Math.max(1, Number(body.quantity || 1)));
  const note = (body.note || '').trim().slice(0, 160);
  const date = body.date || getVietnamDateString();

  if (!Number.isInteger(menuItemId) || menuItemId <= 0) {
    return c.json({ error: 'Món ăn không hợp lệ.' }, 400);
  }

  const session = await getOrCreateSession(c.env.DB, date);
  if (session.status !== 'open') {
    return c.json({ error: 'Đơn cơm hôm nay đã chốt rồi, không thể đặt thêm!' }, 409);
  }

  const item = await c.env.DB
    .prepare('SELECT * FROM menu_items WHERE id = ? AND session_id = ? AND is_available = 1')
    .bind(menuItemId, session.id)
    .first<MenuItemRow>();

  if (!item) {
    return c.json({ error: 'Món ăn không tồn tại hoặc đã hết.' }, 404);
  }

  const orderUserId = memberName === auth.user.full_name ? auth.user.id : null;
  const insert = await c.env.DB
    .prepare(
      `INSERT INTO orders (session_id, menu_item_id, user_id, member_name, quantity, note)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(session.id, item.id, orderUserId, memberName, quantity, note)
    .run();

  const orderId = Number(insert.meta.last_row_id);

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'ORDER_CREATE',
    targetType: 'order',
    targetId: orderId,
    detail: `Đặt ${quantity}x ${item.name} (${formatVnd(item.price * quantity)}) cho ${memberName}${note ? ` — Ghi chú: ${note}` : ''}`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const notifyOnOrder = await getSetting(c.env.DB, 'notify_on_order', 'true');
  if (
    notifyOnOrder === 'true' &&
    ((c.env.TELEGRAM_BOT_TOKEN && c.env.TELEGRAM_CHAT_ID) || c.env.ZALO_WEBHOOK_URL)
  ) {
    const lineTotal = formatVnd(item.price * quantity);
    const noteLine = note ? `\n📝 Ghi chú: ${escapeHtml(note)}` : '';
    const htmlMsg =
      `🍱 <b>Đơn cơm mới!</b>\n` +
      `👤 <b>${escapeHtml(memberName)}</b> vừa đặt:\n` +
      `• ${item.emoji} ${quantity}x <b>${escapeHtml(item.name)}</b> (${lineTotal})${noteLine}`;
    const plainMsg =
      `🍱 Đơn cơm mới!\n` +
      `👤 ${memberName} vừa đặt: ${quantity}x ${item.name} (${lineTotal})` +
      (note ? `\n📝 Ghi chú: ${note}` : '');

    c.executionCtx.waitUntil(sendNotifications(c.env, htmlMsg, plainMsg));
  }

  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, order_id: orderId, data: payload }, 201);
});

app.delete('/orders/:id', async (c) => {
  const auth = requireAuth(c.get('user'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'ID đơn hàng không hợp lệ.' }, 400);
  }

  const order = await c.env.DB
    .prepare(
      `SELECT o.id, o.user_id, o.member_name, o.quantity, s.status, s.date, m.name AS item_name
       FROM orders o
       JOIN sessions s ON s.id = o.session_id
       JOIN menu_items m ON m.id = o.menu_item_id
       WHERE o.id = ?`
    )
    .bind(id)
    .first<{
      id: number;
      user_id: number | null;
      member_name: string;
      quantity: number;
      status: string;
      date: string;
      item_name: string;
    }>();

  if (!order) return c.json({ error: 'Không tìm thấy đơn hàng.' }, 404);

  const isStaff = auth.user.role === 'admin' || auth.user.role === 'manager';
  const isOwner = order.user_id === auth.user.id;

  if (!isStaff && !isOwner) {
    return c.json({ error: 'Bạn chỉ có thể hủy đơn của chính mình!' }, 403);
  }
  if (order.status !== 'open' && !isStaff) {
    return c.json({ error: 'Đơn đã chốt, chỉ Quản lý / Admin mới có thể hủy!' }, 403);
  }

  await c.env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(id).run();

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'ORDER_DELETE',
    targetType: 'order',
    targetId: id,
    detail: `Hủy đơn ${order.quantity}x ${order.item_name} của ${order.member_name} (ngày ${order.date})`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const payload = await loadSessionPayload(c.env.DB, order.date, c.env);
  return c.json({ ok: true, data: payload });
});

app.patch('/orders/:id/paid', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const id = Number(c.req.param('id'));
  const body = await c.req.json<{ paid: boolean }>();

  const order = await c.env.DB
    .prepare(
      `SELECT o.id, o.member_name, s.date, m.name AS item_name
       FROM orders o
       JOIN sessions s ON s.id = o.session_id
       JOIN menu_items m ON m.id = o.menu_item_id
       WHERE o.id = ?`
    )
    .bind(id)
    .first<{ id: number; member_name: string; date: string; item_name: string }>();

  if (!order) return c.json({ error: 'Không tìm thấy đơn.' }, 404);

  await c.env.DB.prepare('UPDATE orders SET paid = ? WHERE id = ?').bind(body.paid ? 1 : 0, id).run();

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'ORDER_TOGGLE_PAID',
    targetType: 'order',
    targetId: id,
    detail: `${body.paid ? 'Đánh dấu ĐÃ thanh toán' : 'Bỏ đánh dấu thanh toán'} đơn ${order.item_name} của ${order.member_name}`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const payload = await loadSessionPayload(c.env.DB, order.date, c.env);
  return c.json({ ok: true, data: payload });
});

// ==================== ADMIN & MANAGER: SESSION / MENU / NOTIFY ====================

app.patch('/admin/session', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = await c.req.json<{
    date?: string;
    title?: string;
    shop_name?: string;
    cutoff_time?: string;
    status?: 'open' | 'locked' | 'completed';
    note?: string;
    bank_info?: string;
  }>();

  const date = body.date || getVietnamDateString();
  const session = await getOrCreateSession(c.env.DB, date);

  const nextStatus = body.status ?? session.status;
  const nextShop = (body.shop_name ?? session.shop_name).trim();

  await c.env.DB
    .prepare(
      `UPDATE sessions
       SET title = ?, shop_name = ?, cutoff_time = ?, status = ?, note = ?, bank_info = ?
       WHERE id = ?`
    )
    .bind(
      (body.title ?? session.title).trim(),
      nextShop,
      (body.cutoff_time ?? session.cutoff_time).trim(),
      nextStatus,
      (body.note ?? session.note).trim(),
      (body.bank_info ?? session.bank_info).trim(),
      session.id
    )
    .run();

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'SESSION_UPDATE',
    targetType: 'session',
    targetId: session.id,
    detail: `Cập nhật phiên ngày ${date} — Quán: ${nextShop}, Trạng thái: ${nextStatus}`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, data: payload });
});

app.post('/admin/menu', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = await c.req.json<{
    date?: string;
    name?: string;
    description?: string;
    price?: number;
    category?: string;
    emoji?: string;
  }>();

  const name = (body.name || '').trim();
  const price = Number(body.price);
  if (!name || !Number.isFinite(price) || price < 0) {
    return c.json({ error: 'Vui lòng nhập tên món và giá hợp lệ.' }, 400);
  }

  const date = body.date || getVietnamDateString();
  const session = await getOrCreateSession(c.env.DB, date);

  const ins = await c.env.DB
    .prepare(
      `INSERT INTO menu_items (session_id, name, description, price, category, emoji, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 1, 99)`
    )
    .bind(
      session.id,
      name,
      (body.description || '').trim(),
      Math.round(price),
      (body.category || 'Cơm chính').trim(),
      (body.emoji || '🍱').trim()
    )
    .run();

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'MENU_CREATE',
    targetType: 'menu_item',
    targetId: Number(ins.meta.last_row_id),
    detail: `Thêm món mới: ${name} (${formatVnd(Math.round(price))})`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, data: payload }, 201);
});

app.post('/admin/menu/bulk', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = await c.req.json<{
    date?: string;
    replace_existing?: boolean;
    items?: Array<{
      name: string;
      description?: string;
      price: number;
      category?: string;
      emoji?: string;
    }>;
  }>();

  const items = (body.items || []).filter(
    (it) => it && typeof it.name === 'string' && it.name.trim() && Number.isFinite(Number(it.price))
  );
  if (items.length === 0) {
    return c.json({ error: 'Danh sách món trống hoặc không đúng định dạng.' }, 400);
  }

  const date = body.date || getVietnamDateString();
  const session = await getOrCreateSession(c.env.DB, date);

  if (body.replace_existing) {
    await c.env.DB.prepare('DELETE FROM menu_items WHERE session_id = ?').bind(session.id).run();
  }

  await c.env.DB.batch(
    items.map((item, idx) =>
      c.env.DB
        .prepare(
          `INSERT INTO menu_items (session_id, name, description, price, category, emoji, is_available, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .bind(
          session.id,
          item.name.trim(),
          (item.description || '').trim(),
          Math.max(0, Math.round(Number(item.price))),
          (item.category || 'Cơm chính').trim(),
          (item.emoji || '🍱').trim(),
          idx + 1
        )
    )
  );

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'MENU_BULK_IMPORT',
    targetType: 'session',
    targetId: session.id,
    detail: `Nhập nhanh ${items.length} món vào thực đơn ngày ${date}${body.replace_existing ? ' (thay toàn bộ menu cũ)' : ''}`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, added: items.length, data: payload }, 201);
});

app.patch('/admin/menu/:id', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const id = Number(c.req.param('id'));
  const body = await c.req.json<{
    name?: string;
    description?: string;
    price?: number;
    category?: string;
    emoji?: string;
    is_available?: boolean;
  }>();

  const existing = await c.env.DB
    .prepare(
      `SELECT m.*, s.date FROM menu_items m JOIN sessions s ON s.id = m.session_id WHERE m.id = ?`
    )
    .bind(id)
    .first<MenuItemRow & { date: string }>();

  if (!existing) return c.json({ error: 'Không tìm thấy món ăn.' }, 404);

  const nextName = body.name !== undefined ? body.name.trim() : existing.name;
  const nextPrice = body.price !== undefined ? Math.round(Number(body.price)) : existing.price;
  const nextAvail = body.is_available !== undefined ? (body.is_available ? 1 : 0) : existing.is_available;

  await c.env.DB
    .prepare(
      `UPDATE menu_items
       SET name = ?, description = ?, price = ?, category = ?, emoji = ?, is_available = ?
       WHERE id = ?`
    )
    .bind(
      nextName,
      body.description !== undefined ? body.description.trim() : existing.description,
      nextPrice,
      body.category !== undefined ? body.category.trim() : existing.category,
      body.emoji !== undefined ? body.emoji.trim() : existing.emoji,
      nextAvail,
      id
    )
    .run();

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'MENU_UPDATE',
    targetType: 'menu_item',
    targetId: id,
    detail: `Cập nhật món: ${nextName} (${formatVnd(nextPrice)}, ${nextAvail ? 'Còn món' : 'Hết món'})`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const payload = await loadSessionPayload(c.env.DB, existing.date, c.env);
  return c.json({ ok: true, data: payload });
});

app.delete('/admin/menu/:id', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const id = Number(c.req.param('id'));
  const existing = await c.env.DB
    .prepare(
      `SELECT m.id, m.name, s.date FROM menu_items m JOIN sessions s ON s.id = m.session_id WHERE m.id = ?`
    )
    .bind(id)
    .first<{ id: number; name: string; date: string }>();

  if (!existing) return c.json({ error: 'Không tìm thấy món ăn.' }, 404);

  await c.env.DB.prepare('DELETE FROM menu_items WHERE id = ?').bind(id).run();

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'MENU_DELETE',
    targetType: 'menu_item',
    targetId: id,
    detail: `Xóa món khỏi thực đơn: ${existing.name}`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  const payload = await loadSessionPayload(c.env.DB, existing.date, c.env);
  return c.json({ ok: true, data: payload });
});

app.patch('/admin/settings', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = await c.req.json<{ notify_on_order?: boolean; date?: string }>();
  if (typeof body.notify_on_order === 'boolean') {
    await c.env.DB
      .prepare(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('notify_on_order', ?)`)
      .bind(body.notify_on_order ? 'true' : 'false')
      .run();

    await writeAuditLog(c.env.DB, {
      user: auth.user,
      action: 'SETTINGS_UPDATE',
      targetType: 'settings',
      detail: `${body.notify_on_order ? 'Bật' : 'Tắt'} tự động báo Telegram khi có đơn mới`,
      ip: c.get('ip'),
      userAgent: c.get('userAgent'),
    });
  }

  const date = body.date || getVietnamDateString();
  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, data: payload });
});

app.post('/admin/notify', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = await c.req.json<{
    type: 'invite' | 'summary' | 'test';
    date?: string;
    lock_session?: boolean;
  }>();

  const date = body.date || getVietnamDateString();
  const requestOrigin = new URL(c.req.url).origin;
  const appUrl = (c.env.APP_URL || requestOrigin).replace(/\/$/, '');

  if (body.type === 'test') {
    const html = `✅ <b>Kết nối thành công!</b>\nBot <b>Cơm Trưa Team</b> trên Cloudflare Workers đã sẵn sàng.\n🔗 ${escapeHtml(appUrl)}`;
    const plain = `✅ Kết nối thành công! Bot Cơm Trưa Team đã sẵn sàng.\n${appUrl}`;
    const res = await sendNotifications(c.env, html, plain);
    return c.json({ ok: res.telegram.ok || res.webhook.ok, result: res });
  }

  if (body.type === 'summary' && body.lock_session) {
    const session = await getOrCreateSession(c.env.DB, date);
    await c.env.DB.prepare(`UPDATE sessions SET status = 'locked' WHERE id = ?`).bind(session.id).run();
  }

  const payload = await loadSessionPayload(c.env.DB, date, c.env);

  if (body.type === 'invite') {
    const available = payload.menu.filter((m) => m.is_available === 1).slice(0, 8);
    const menuLinesHtml = available
      .map((m) => `• ${m.emoji} ${escapeHtml(m.name)} — <b>${formatVnd(m.price)}</b>`)
      .join('\n');
    const menuLinesPlain = available
      .map((m) => `• ${m.emoji} ${m.name} — ${formatVnd(m.price)}`)
      .join('\n');

    const html =
      `🍽️ <b>MỜI TEAM ĐẶT CƠM TRƯA (${formatDateVi(payload.session.date)})</b>\n` +
      `🏪 Quán: <b>${escapeHtml(payload.session.shop_name)}</b>\n` +
      `⏰ Chốt đơn lúc: <b>${escapeHtml(payload.session.cutoff_time)}</b>\n\n` +
      `<b>Thực đơn hôm nay:</b>\n${menuLinesHtml}\n\n` +
      `👉 Đặt ngay tại đây: ${escapeHtml(appUrl)}`;

    const plain =
      `🍽️ MỜI TEAM ĐẶT CƠM TRƯA (${formatDateVi(payload.session.date)})\n` +
      `🏪 Quán: ${payload.session.shop_name}\n` +
      `⏰ Chốt đơn lúc: ${payload.session.cutoff_time}\n\n` +
      `Thực đơn hôm nay:\n${menuLinesPlain}\n\n` +
      `👉 Đặt ngay tại đây: ${appUrl}`;

    const res = await sendNotifications(c.env, html, plain);
    await writeAuditLog(c.env.DB, {
      user: auth.user,
      action: 'NOTIFY_SEND',
      targetType: 'session',
      targetId: payload.session.id,
      detail: `Gửi thông báo lời mời đặt cơm ngày ${date}`,
      ip: c.get('ip'),
      userAgent: c.get('userAgent'),
    });
    return c.json({ ok: res.telegram.ok || res.webhook.ok, result: res, data: payload });
  }

  const dishLinesHtml =
    payload.summary.by_dish.length > 0
      ? payload.summary.by_dish
          .map((d) => {
            const notePart =
              d.notes.length > 0
                ? `\n   └ <i>Ghi chú: ${d.notes
                    .map((n) => `${escapeHtml(n.member_name)}: ${escapeHtml(n.note)}`)
                    .join('; ')}</i>`
                : '';
            return `• <b>${d.total_quantity}x</b> ${d.emoji} ${escapeHtml(d.name)} (${formatVnd(d.total_amount)})${notePart}`;
          })
          .join('\n')
      : '• Chưa có ai đặt món nào.';

  const dishLinesPlain =
    payload.summary.by_dish.length > 0
      ? payload.summary.by_dish
          .map((d) => {
            const notePart =
              d.notes.length > 0
                ? `\n   - Ghi chú: ${d.notes.map((n) => `${n.member_name}: ${n.note}`).join('; ')}`
                : '';
            return `• ${d.total_quantity}x ${d.emoji} ${d.name} (${formatVnd(d.total_amount)})${notePart}`;
          })
          .join('\n')
      : '• Chưa có ai đặt món nào.';

  const bankLineHtml = payload.session.bank_info
    ? `\n💳 CK về: <code>${escapeHtml(payload.session.bank_info)}</code>`
    : '';
  const bankLinePlain = payload.session.bank_info ? `\n💳 CK về: ${payload.session.bank_info}` : '';

  const html =
    `🔔 <b>TỔNG HỢP ĐƠN CƠM TRƯA (${formatDateVi(payload.session.date)})</b>\n` +
    `🏪 ${escapeHtml(payload.session.shop_name)}\n\n` +
    `${dishLinesHtml}\n\n` +
    `📦 Tổng cộng: <b>${payload.summary.total_quantity} phần</b> (${payload.summary.member_count} người)\n` +
    `💰 Tổng tiền: <b>${formatVnd(payload.summary.total_amount)}</b>${bankLineHtml}`;

  const plain =
    `🔔 TỔNG HỢP ĐƠN CƠM TRƯA (${formatDateVi(payload.session.date)})\n` +
    `🏪 ${payload.session.shop_name}\n\n` +
    `${dishLinesPlain}\n\n` +
    `📦 Tổng cộng: ${payload.summary.total_quantity} phần (${payload.summary.member_count} người)\n` +
    `💰 Tổng tiền: ${formatVnd(payload.summary.total_amount)}${bankLinePlain}`;

  const res = await sendNotifications(c.env, html, plain);
  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'NOTIFY_SEND',
    targetType: 'session',
    targetId: payload.session.id,
    detail: `Gửi chốt đơn tổng hợp ngày ${date} (${payload.summary.total_quantity} phần, ${formatVnd(payload.summary.total_amount)})`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });
  return c.json({ ok: res.telegram.ok || res.webhook.ok, result: res, data: payload });
});

// ==================== ADMIN ONLY: USERS & RBAC ====================

app.get('/admin/users', async (c) => {
  const auth = requireRole(c.get('user'), ['admin']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const [usersRes, resetsRes] = await Promise.all([
    c.env.DB
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.role, u.department, u.is_active, u.last_login_at, u.created_at,
                (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count
         FROM users u
         ORDER BY CASE u.role WHEN 'admin' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END, u.created_at ASC`
      )
      .all(),
    c.env.DB
      .prepare(
        `SELECT id, user_id, email, code, expires_at, created_at
         FROM password_resets
         WHERE used_at IS NULL AND expires_at > datetime('now')
         ORDER BY created_at DESC LIMIT 20`
      )
      .all(),
  ]);

  return c.json({
    users: usersRes.results,
    pending_resets: resetsRes.results,
  });
});

app.patch('/admin/users/:id', async (c) => {
  const auth = requireRole(c.get('user'), ['admin']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const targetId = Number(c.req.param('id'));
  const body = await c.req.json<{ role?: UserRole; is_active?: boolean; department?: string }>();

  const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(targetId).first<UserRow>();
  if (!target) return c.json({ error: 'Không tìm thấy tài khoản.' }, 404);

  if (targetId === auth.user.id) {
    if (body.role && body.role !== 'admin') {
      return c.json({ error: 'Không thể tự hạ quyền Admin của chính mình!' }, 400);
    }
    if (body.is_active === false) {
      return c.json({ error: 'Không thể tự khóa tài khoản của chính mình!' }, 400);
    }
  }

  const nextRole: UserRole =
    body.role && ['admin', 'manager', 'member'].includes(body.role) ? body.role : target.role;
  const nextActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : target.is_active;
  const nextDept = body.department !== undefined ? body.department.trim().slice(0, 60) : target.department;

  await c.env.DB
    .prepare('UPDATE users SET role = ?, is_active = ?, department = ? WHERE id = ?')
    .bind(nextRole, nextActive, nextDept, targetId)
    .run();

  if (nextActive === 0) {
    await c.env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(targetId).run();
  }

  if (nextRole !== target.role) {
    await writeAuditLog(c.env.DB, {
      user: auth.user,
      action: 'USER_ROLE_UPDATE',
      targetType: 'user',
      targetId,
      detail: `Đổi quyền của ${target.full_name} (${target.email}): ${target.role.toUpperCase()} → ${nextRole.toUpperCase()}`,
      ip: c.get('ip'),
      userAgent: c.get('userAgent'),
    });
  }
  if (nextActive !== target.is_active) {
    await writeAuditLog(c.env.DB, {
      user: auth.user,
      action: 'USER_STATUS_UPDATE',
      targetType: 'user',
      targetId,
      detail: `${nextActive ? 'Mở khóa' : 'Khóa'} tài khoản ${target.full_name} (${target.email})`,
      ip: c.get('ip'),
      userAgent: c.get('userAgent'),
    });
  }

  return c.json({ ok: true });
});

// ==================== ADMIN ONLY: AUDIT LOGS ====================

app.get('/admin/logs', async (c) => {
  const auth = requireRole(c.get('user'), ['admin']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const action = (c.req.query('action') || '').trim();
  const q = (c.req.query('q') || '').trim();
  const limit = Math.min(200, Math.max(20, Number(c.req.query('limit') || 100)));

  let sql = `SELECT * FROM audit_logs WHERE 1=1`;
  const binds: (string | number)[] = [];

  if (action && action !== 'ALL') {
    if (action.endsWith('_')) {
      sql += ` AND action LIKE ?`;
      binds.push(`${action}%`);
    } else {
      sql += ` AND action = ?`;
      binds.push(action);
    }
  }
  if (q) {
    sql += ` AND (LOWER(user_email) LIKE ? OR LOWER(user_name) LIKE ? OR LOWER(detail) LIKE ? OR LOWER(ip_address) LIKE ?)`;
    const pattern = `%${q.toLowerCase()}%`;
    binds.push(pattern, pattern, pattern, pattern);
  }

  sql += ` ORDER BY id DESC LIMIT ?`;
  binds.push(limit);

  const [logsRes, totalRes] = await Promise.all([
    c.env.DB.prepare(sql).bind(...binds).all(),
    c.env.DB.prepare('SELECT COUNT(*) AS cnt FROM audit_logs').first<{ cnt: number }>(),
  ]);

  return c.json({
    logs: logsRes.results,
    total_count: Number(totalRes?.cnt || 0),
  });
});

// ==================== FEEDBACK / BUG REPORT ====================

app.post('/feedback', async (c) => {
  const user = c.get('user');
  const body = await c.req.json<{
    screen_name?: string;
    category?: string;
    severity?: string;
    title?: string;
    description?: string;
    browser_info?: string;
    os_info?: string;
    viewport_info?: string;
    page_url?: string;
    contact_email?: string;
  }>();

  const screenName = (body.screen_name || 'Không rõ màn hình').trim().slice(0, 80);
  const category = (body.category || 'Lỗi chức năng').trim().slice(0, 50);
  const severity = (body.severity || 'Trung bình').trim().slice(0, 30);
  const title = (body.title || '').trim().slice(0, 140);
  const description = (body.description || '').trim().slice(0, 2000);
  const browserInfo = (body.browser_info || '').trim().slice(0, 100);
  const osInfo = (body.os_info || '').trim().slice(0, 100);
  const viewportInfo = (body.viewport_info || '').trim().slice(0, 60);
  const pageUrl = (body.page_url || '').trim().slice(0, 300);

  if (!title || !description) {
    return c.json({ error: 'Vui lòng nhập tiêu đề và mô tả chi tiết lỗi/góp ý.' }, 400);
  }

  const userEmail = user?.email || (body.contact_email || '').trim().toLowerCase();
  const userName = user?.full_name || (userEmail || 'Khách chưa đăng nhập');

  const ins = await c.env.DB
    .prepare(
      `INSERT INTO feedbacks (user_id, user_email, user_name, screen_name, category, severity, title, description, browser_info, os_info, viewport_info, page_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`
    )
    .bind(
      user?.id ?? null,
      userEmail,
      userName,
      screenName,
      category,
      severity,
      title,
      description,
      browserInfo,
      osInfo,
      viewportInfo,
      pageUrl
    )
    .run();

  const feedbackId = Number(ins.meta.last_row_id);

  await writeAuditLog(c.env.DB, {
    user,
    emailFallback: userEmail,
    nameFallback: userName,
    action: 'FEEDBACK_CREATE',
    targetType: 'feedback',
    targetId: feedbackId,
    detail: `[${severity}] ${screenName} (${browserInfo} / ${osInfo}): ${title}`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  if ((c.env.TELEGRAM_BOT_TOKEN && c.env.TELEGRAM_CHAT_ID) || c.env.ZALO_WEBHOOK_URL) {
    const htmlMsg =
      `🐞 <b>Feedback / Báo lỗi mới #${feedbackId}</b>\n` +
      `👤 ${escapeHtml(userName)}${userEmail ? ` (${escapeHtml(userEmail)})` : ''}\n` +
      `🖥️ Màn hình: <b>${escapeHtml(screenName)}</b>\n` +
      `🌐 Trình duyệt / OS: ${escapeHtml(browserInfo)} • ${escapeHtml(osInfo)} (${escapeHtml(viewportInfo)})\n` +
      `⚠️ Mức độ: <b>${escapeHtml(severity)}</b> (${escapeHtml(category)})\n` +
      `📝 <b>${escapeHtml(title)}</b>\n${escapeHtml(description.slice(0, 400))}`;
    const plainMsg = `🐞 Feedback #${feedbackId} [${severity}] ${screenName} (${browserInfo}/${osInfo}): ${title} — ${description.slice(0, 300)}`;
    c.executionCtx.waitUntil(sendNotifications(c.env, htmlMsg, plainMsg));
  }

  return c.json({ ok: true, id: feedbackId }, 201);
});

app.get('/feedback/mine', async (c) => {
  const auth = requireAuth(c.get('user'));
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const res = await c.env.DB
    .prepare('SELECT * FROM feedbacks WHERE user_id = ? ORDER BY id DESC LIMIT 50')
    .bind(auth.user.id)
    .all();

  return c.json({ feedbacks: res.results });
});

app.get('/admin/feedbacks', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const status = (c.req.query('status') || '').trim();
  let sql = 'SELECT * FROM feedbacks WHERE 1=1';
  const binds: string[] = [];
  if (status && status !== 'all') {
    sql += ' AND status = ?';
    binds.push(status);
  }
  sql += ' ORDER BY id DESC LIMIT 150';

  const res = await c.env.DB.prepare(sql).bind(...binds).all();
  return c.json({ feedbacks: res.results });
});

app.patch('/admin/feedbacks/:id', async (c) => {
  const auth = requireRole(c.get('user'), ['admin', 'manager']);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const id = Number(c.req.param('id'));
  const body = await c.req.json<{ status?: string; admin_note?: string }>();

  const existing = await c.env.DB
    .prepare('SELECT id, title, status FROM feedbacks WHERE id = ?')
    .bind(id)
    .first<{ id: number; title: string; status: string }>();
  if (!existing) return c.json({ error: 'Không tìm thấy feedback.' }, 404);

  const nextStatus =
    body.status && ['new', 'in_progress', 'resolved', 'closed'].includes(body.status)
      ? body.status
      : existing.status;

  await c.env.DB
    .prepare(`UPDATE feedbacks SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?`)
    .bind(nextStatus, (body.admin_note ?? '').trim().slice(0, 500), id)
    .run();

  await writeAuditLog(c.env.DB, {
    user: auth.user,
    action: 'FEEDBACK_STATUS_UPDATE',
    targetType: 'feedback',
    targetId: id,
    detail: `Cập nhật Feedback #${id} (${existing.title}) → ${nextStatus}`,
    ip: c.get('ip'),
    userAgent: c.get('userAgent'),
  });

  return c.json({ ok: true });
});

export const onRequest = handle(app);
