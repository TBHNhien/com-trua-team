import { Hono } from 'hono';
import { handle } from 'hono/cloudflare-pages';

export interface Env {
  DB: D1Database;
  ADMIN_PIN?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  ZALO_WEBHOOK_URL?: string;
  APP_URL?: string;
}

interface SessionRow {
  id: number;
  date: string;
  title: string;
  shop_name: string;
  cutoff_time: string;
  status: 'open' | 'locked' | 'completed';
  note: string;
  bank_info: string;
  created_at: string;
}

interface MenuItemRow {
  id: number;
  session_id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  emoji: string;
  is_available: number;
  sort_order: number;
}

interface OrderJoinedRow {
  id: number;
  session_id: number;
  menu_item_id: number;
  member_name: string;
  quantity: number;
  note: string;
  paid: number;
  created_at: string;
  item_name: string;
  item_price: number;
  item_emoji: string;
  item_category: string;
}

const DEFAULT_MENU: Array<Omit<MenuItemRow, 'id' | 'session_id' | 'is_available'>> = [
  {
    name: 'Cơm sườn bì chả trứng',
    description: 'Sườn nướng mật ong, bì thính, chả trứng hấp, đồ chua, mỡ hành',
    price: 48000,
    category: 'Cơm chính',
    emoji: '🍖',
    sort_order: 1,
  },
  {
    name: 'Cơm gà xối mỡ giòn da',
    description: 'Đùi gà góc tư chiên giòn, cơm chiên tỏi, xà lách cà chua',
    price: 45000,
    category: 'Cơm chính',
    emoji: '🍗',
    sort_order: 2,
  },
  {
    name: 'Cơm cá hú kho tộ',
    description: 'Cá hú kho tiêu đậm đà, kèm canh chua hoặc rau luộc chấm kho quẹt',
    price: 45000,
    category: 'Cơm chính',
    emoji: '🐟',
    sort_order: 3,
  },
  {
    name: 'Cơm thịt kho trứng cút',
    description: 'Thịt ba rọi kho nước dừa mềm béo, trứng cút, dưa cải chua',
    price: 42000,
    category: 'Cơm chính',
    emoji: '🥘',
    sort_order: 4,
  },
  {
    name: 'Cơm bò xào thiên lý / bông cải',
    description: 'Thịt bò mềm xào tỏi lửa lớn, rau xanh giòn ngọt',
    price: 50000,
    category: 'Cơm chính',
    emoji: '🥩',
    sort_order: 5,
  },
  {
    name: 'Bún thịt nướng chả giò',
    description: 'Thịt nướng than hoa, chả giò rế giòn, đậu phộng, nước mắm chua ngọt',
    price: 45000,
    category: 'Món nước & Bún',
    emoji: '🍜',
    sort_order: 6,
  },
  {
    name: 'Cơm chay thập cẩm (đậu hũ + nấm)',
    description: 'Đậu hũ sốt cà, nấm kho tiêu, rau xào thanh đạm',
    price: 38000,
    category: 'Món chay',
    emoji: '🥗',
    sort_order: 7,
  },
  {
    name: 'Trà tắc mật ong / Trà đá',
    description: 'Ly lớn mát lạnh giải khát buổi trưa',
    price: 15000,
    category: 'Đồ uống',
    emoji: '🧋',
    sort_order: 8,
  },
];

function getVietnamDateString(): string {
  const now = new Date();
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10);
}

function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

function formatDateVi(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function verifyAdmin(env: Env, providedPin?: string | null): boolean {
  const expected = (env.ADMIN_PIN || '1234').trim();
  return (providedPin || '').trim() === expected;
}

async function ensureSchema(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      shop_name TEXT NOT NULL DEFAULT 'Quán Cơm Văn Phòng',
      cutoff_time TEXT NOT NULL DEFAULT '10:30',
      status TEXT NOT NULL DEFAULT 'open',
      note TEXT NOT NULL DEFAULT '',
      bank_info TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL,
      category TEXT NOT NULL DEFAULT 'Món chính',
      emoji TEXT NOT NULL DEFAULT '🍱',
      is_available INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      menu_item_id INTEGER NOT NULL,
      member_name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      note TEXT NOT NULL DEFAULT '',
      paid INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`),
    db.prepare(`INSERT OR IGNORE INTO app_settings (key, value) VALUES ('notify_on_order', 'true')`),
  ]);
}

async function getOrCreateSession(db: D1Database, date: string): Promise<SessionRow> {
  await ensureSchema(db);

  const existing = await db
    .prepare('SELECT * FROM sessions WHERE date = ?')
    .bind(date)
    .first<SessionRow>();

  if (existing) {
    return existing;
  }

  // Tìm phiên gần nhất để kế thừa tên quán, STK và menu
  const latest = await db
    .prepare('SELECT * FROM sessions ORDER BY date DESC LIMIT 1')
    .first<SessionRow>();

  const shopName = latest?.shop_name || 'Cơm Tấm & Cơm Văn Phòng Cô Ba';
  const cutoffTime = latest?.cutoff_time || '10:30';
  const note =
    latest?.note || 'Freeship nhóm từ 5 phần. Mọi người nhớ ghi chú ít cơm / không hành nếu cần nhé!';
  const bankInfo = latest?.bank_info || 'MB Bank - 0123456789 - NGUYEN VAN A (Cập nhật trong Admin)';
  const title = `Cơm trưa ngày ${formatDateVi(date)}`;

  const insertResult = await db
    .prepare(
      `INSERT INTO sessions (date, title, shop_name, cutoff_time, status, note, bank_info)
       VALUES (?, ?, ?, ?, 'open', ?, ?)`
    )
    .bind(date, title, shopName, cutoffTime, note, bankInfo)
    .run();

  const newSessionId = Number(insertResult.meta.last_row_id);

  if (latest) {
    const prevItems = await db
      .prepare('SELECT * FROM menu_items WHERE session_id = ? ORDER BY sort_order ASC, id ASC')
      .bind(latest.id)
      .all<MenuItemRow>();

    if (prevItems.results.length > 0) {
      const statements = prevItems.results.map((item) =>
        db
          .prepare(
            `INSERT INTO menu_items (session_id, name, description, price, category, emoji, is_available, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            newSessionId,
            item.name,
            item.description,
            item.price,
            item.category,
            item.emoji,
            item.is_available,
            item.sort_order
          )
      );
      await db.batch(statements);
    } else {
      await seedDefaultMenu(db, newSessionId);
    }
  } else {
    await seedDefaultMenu(db, newSessionId);
  }

  const created = await db
    .prepare('SELECT * FROM sessions WHERE id = ?')
    .bind(newSessionId)
    .first<SessionRow>();

  return created!;
}

async function seedDefaultMenu(db: D1Database, sessionId: number): Promise<void> {
  const statements = DEFAULT_MENU.map((item) =>
    db
      .prepare(
        `INSERT INTO menu_items (session_id, name, description, price, category, emoji, is_available, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .bind(sessionId, item.name, item.description, item.price, item.category, item.emoji, item.sort_order)
  );
  await db.batch(statements);
}

async function getSetting(db: D1Database, key: string, fallback: string): Promise<string> {
  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  return row ? row.value : fallback;
}

async function loadSessionPayload(db: D1Database, date: string, env: Env) {
  const session = await getOrCreateSession(db, date);

  const [menuRes, ordersRes, notifyOnOrder, recentDatesRes] = await Promise.all([
    db
      .prepare('SELECT * FROM menu_items WHERE session_id = ? ORDER BY sort_order ASC, id ASC')
      .bind(session.id)
      .all<MenuItemRow>(),
    db
      .prepare(
        `SELECT o.*, m.name AS item_name, m.price AS item_price, m.emoji AS item_emoji, m.category AS item_category
         FROM orders o
         JOIN menu_items m ON m.id = o.menu_item_id
         WHERE o.session_id = ?
         ORDER BY o.created_at DESC, o.id DESC`
      )
      .bind(session.id)
      .all<OrderJoinedRow>(),
    getSetting(db, 'notify_on_order', 'true'),
    db
      .prepare('SELECT date, title, status FROM sessions ORDER BY date DESC LIMIT 7')
      .all<{ date: string; title: string; status: string }>(),
  ]);

  const menu = menuRes.results;
  const orders = ordersRes.results;

  // Tổng hợp theo món (để đọc cho quán)
  const dishMap = new Map<
    number,
    {
      menu_item_id: number;
      name: string;
      emoji: string;
      price: number;
      total_quantity: number;
      total_amount: number;
      notes: Array<{ member_name: string; quantity: number; note: string }>;
      members: string[];
    }
  >();

  // Tổng hợp theo người (để thu tiền)
  const memberMap = new Map<
    string,
    {
      member_name: string;
      total_quantity: number;
      total_amount: number;
      all_paid: boolean;
      orders: OrderJoinedRow[];
    }
  >();

  let totalQuantity = 0;
  let totalAmount = 0;
  let paidAmount = 0;

  for (const order of orders) {
    const lineAmount = order.item_price * order.quantity;
    totalQuantity += order.quantity;
    totalAmount += lineAmount;
    if (order.paid) paidAmount += lineAmount;

    const dish = dishMap.get(order.menu_item_id) || {
      menu_item_id: order.menu_item_id,
      name: order.item_name,
      emoji: order.item_emoji,
      price: order.item_price,
      total_quantity: 0,
      total_amount: 0,
      notes: [],
      members: [],
    };
    dish.total_quantity += order.quantity;
    dish.total_amount += lineAmount;
    dish.members.push(`${order.member_name}${order.quantity > 1 ? ` x${order.quantity}` : ''}`);
    if (order.note.trim()) {
      dish.notes.push({
        member_name: order.member_name,
        quantity: order.quantity,
        note: order.note.trim(),
      });
    }
    dishMap.set(order.menu_item_id, dish);

    const key = order.member_name.trim().toLowerCase();
    const member = memberMap.get(key) || {
      member_name: order.member_name.trim(),
      total_quantity: 0,
      total_amount: 0,
      all_paid: true,
      orders: [],
    };
    member.total_quantity += order.quantity;
    member.total_amount += lineAmount;
    if (!order.paid) member.all_paid = false;
    member.orders.push(order);
    memberMap.set(key, member);
  }

  return {
    today: getVietnamDateString(),
    session,
    menu,
    orders,
    summary: {
      total_quantity: totalQuantity,
      total_amount: totalAmount,
      paid_amount: paidAmount,
      member_count: memberMap.size,
      by_dish: Array.from(dishMap.values()).sort((a, b) => b.total_quantity - a.total_quantity),
      by_member: Array.from(memberMap.values()).sort((a, b) =>
        a.member_name.localeCompare(b.member_name, 'vi')
      ),
    },
    settings: {
      notify_on_order: notifyOnOrder === 'true',
      telegram_configured: Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
      webhook_configured: Boolean(env.ZALO_WEBHOOK_URL),
    },
    recent_sessions: recentDatesRes.results,
  };
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function sendNotifications(
  env: Env,
  htmlText: string,
  plainText: string
): Promise<{
  telegram: { ok: boolean; detail: string };
  webhook: { ok: boolean; detail: string };
}> {
  const result = {
    telegram: { ok: false, detail: 'Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID' },
    webhook: { ok: false, detail: 'Chưa cấu hình ZALO_WEBHOOK_URL' },
  };

  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    try {
      const resp = await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN.trim()}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_CHAT_ID.trim(),
            text: htmlText,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        }
      );
      const data = (await resp.json()) as { ok?: boolean; description?: string };
      result.telegram = {
        ok: Boolean(resp.ok && data.ok),
        detail: data.ok ? 'Đã gửi thành công vào Telegram!' : data.description || `HTTP ${resp.status}`,
      };
    } catch (err) {
      result.telegram = {
        ok: false,
        detail: err instanceof Error ? err.message : 'Lỗi kết nối Telegram API',
      };
    }
  }

  if (env.ZALO_WEBHOOK_URL) {
    try {
      const resp = await fetch(env.ZALO_WEBHOOK_URL.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: plainText,
          content: plainText,
          message: plainText,
        }),
      });
      result.webhook = {
        ok: resp.ok,
        detail: resp.ok ? 'Đã gửi thành công qua Webhook!' : `HTTP ${resp.status}`,
      };
    } catch (err) {
      result.webhook = {
        ok: false,
        detail: err instanceof Error ? err.message : 'Lỗi kết nối Webhook',
      };
    }
  }

  return result;
}

const app = new Hono<{ Bindings: Env }>().basePath('/api');

app.get('/health', (c) => {
  return c.json({ ok: true, date_vn: getVietnamDateString(), runtime: 'cloudflare-workers' });
});

app.get('/today', async (c) => {
  const requestedDate = c.req.query('date') || getVietnamDateString();
  const payload = await loadSessionPayload(c.env.DB, requestedDate, c.env);
  return c.json(payload);
});

app.post('/orders', async (c) => {
  const body = await c.req.json<{
    date?: string;
    menu_item_id?: number;
    member_name?: string;
    quantity?: number;
    note?: string;
  }>();

  const memberName = (body.member_name || '').trim();
  const menuItemId = Number(body.menu_item_id);
  const quantity = Math.min(20, Math.max(1, Number(body.quantity || 1)));
  const note = (body.note || '').trim().slice(0, 160);
  const date = body.date || getVietnamDateString();

  if (!memberName || memberName.length > 60) {
    return c.json({ error: 'Vui lòng nhập tên của bạn (tối đa 60 ký tự).' }, 400);
  }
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

  const insert = await c.env.DB
    .prepare(
      `INSERT INTO orders (session_id, menu_item_id, member_name, quantity, note)
       VALUES (?, ?, ?, ?, ?)`
    )
    .bind(session.id, item.id, memberName, quantity, note)
    .run();

  // Gửi thông báo realtime qua Telegram/Webhook ở background nếu đang bật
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
  return c.json({ ok: true, order_id: insert.meta.last_row_id, data: payload }, 201);
});

app.delete('/orders/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const adminPin = c.req.header('x-admin-pin');
  const isAdmin = verifyAdmin(c.env, adminPin);

  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: 'ID đơn hàng không hợp lệ.' }, 400);
  }

  const order = await c.env.DB
    .prepare(
      `SELECT o.id, o.session_id, s.status, s.date
       FROM orders o
       JOIN sessions s ON s.id = o.session_id
       WHERE o.id = ?`
    )
    .bind(id)
    .first<{ id: number; session_id: number; status: string; date: string }>();

  if (!order) {
    return c.json({ error: 'Không tìm thấy đơn hàng.' }, 404);
  }

  if (order.status !== 'open' && !isAdmin) {
    return c.json({ error: 'Đơn đã chốt, chỉ Admin mới có thể xóa!' }, 403);
  }

  await c.env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(id).run();
  const payload = await loadSessionPayload(c.env.DB, order.date, c.env);
  return c.json({ ok: true, data: payload });
});

app.patch('/orders/:id/paid', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

  const id = Number(c.req.param('id'));
  const body = await c.req.json<{ paid: boolean }>();

  const order = await c.env.DB
    .prepare(
      `SELECT o.id, s.date FROM orders o JOIN sessions s ON s.id = o.session_id WHERE o.id = ?`
    )
    .bind(id)
    .first<{ id: number; date: string }>();

  if (!order) return c.json({ error: 'Không tìm thấy đơn.' }, 404);

  await c.env.DB
    .prepare('UPDATE orders SET paid = ? WHERE id = ?')
    .bind(body.paid ? 1 : 0, id)
    .run();

  const payload = await loadSessionPayload(c.env.DB, order.date, c.env);
  return c.json({ ok: true, data: payload });
});

app.post('/admin/verify', async (c) => {
  const body = await c.req.json<{ pin?: string }>();
  if (!verifyAdmin(c.env, body.pin)) {
    return c.json({ ok: false, error: 'Mã PIN không đúng.' }, 401);
  }
  return c.json({ ok: true });
});

app.patch('/admin/session', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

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

  await c.env.DB
    .prepare(
      `UPDATE sessions
       SET title = ?, shop_name = ?, cutoff_time = ?, status = ?, note = ?, bank_info = ?
       WHERE id = ?`
    )
    .bind(
      (body.title ?? session.title).trim(),
      (body.shop_name ?? session.shop_name).trim(),
      (body.cutoff_time ?? session.cutoff_time).trim(),
      body.status ?? session.status,
      (body.note ?? session.note).trim(),
      (body.bank_info ?? session.bank_info).trim(),
      session.id
    )
    .run();

  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, data: payload });
});

app.post('/admin/menu', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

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

  await c.env.DB
    .prepare(
      `INSERT INTO menu_items (session_id, name, description, price, category, emoji, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 1, 99)`
    )
    .bind(
      session.id,
      name,
      (body.description || '').trim(),
      Math.round(price),
      (body.category || 'Món chính').trim(),
      (body.emoji || '🍱').trim()
    )
    .run();

  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, data: payload }, 201);
});

app.post('/admin/menu/bulk', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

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

  const statements = items.map((item, idx) =>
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
  );

  await c.env.DB.batch(statements);
  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, added: items.length, data: payload }, 201);
});

app.patch('/admin/menu/:id', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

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

  await c.env.DB
    .prepare(
      `UPDATE menu_items
       SET name = ?, description = ?, price = ?, category = ?, emoji = ?, is_available = ?
       WHERE id = ?`
    )
    .bind(
      body.name !== undefined ? body.name.trim() : existing.name,
      body.description !== undefined ? body.description.trim() : existing.description,
      body.price !== undefined ? Math.round(Number(body.price)) : existing.price,
      body.category !== undefined ? body.category.trim() : existing.category,
      body.emoji !== undefined ? body.emoji.trim() : existing.emoji,
      body.is_available !== undefined ? (body.is_available ? 1 : 0) : existing.is_available,
      id
    )
    .run();

  const payload = await loadSessionPayload(c.env.DB, existing.date, c.env);
  return c.json({ ok: true, data: payload });
});

app.delete('/admin/menu/:id', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

  const id = Number(c.req.param('id'));
  const existing = await c.env.DB
    .prepare(
      `SELECT m.id, s.date FROM menu_items m JOIN sessions s ON s.id = m.session_id WHERE m.id = ?`
    )
    .bind(id)
    .first<{ id: number; date: string }>();

  if (!existing) return c.json({ error: 'Không tìm thấy món ăn.' }, 404);

  await c.env.DB.prepare('DELETE FROM menu_items WHERE id = ?').bind(id).run();
  const payload = await loadSessionPayload(c.env.DB, existing.date, c.env);
  return c.json({ ok: true, data: payload });
});

app.patch('/admin/settings', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

  const body = await c.req.json<{ notify_on_order?: boolean; date?: string }>();
  if (typeof body.notify_on_order === 'boolean') {
    await c.env.DB
      .prepare(`INSERT OR REPLACE INTO app_settings (key, value) VALUES ('notify_on_order', ?)`)
      .bind(body.notify_on_order ? 'true' : 'false')
      .run();
  }

  const date = body.date || getVietnamDateString();
  const payload = await loadSessionPayload(c.env.DB, date, c.env);
  return c.json({ ok: true, data: payload });
});

app.post('/admin/notify', async (c) => {
  if (!verifyAdmin(c.env, c.req.header('x-admin-pin'))) {
    return c.json({ error: 'Sai mã PIN quản trị.' }, 401);
  }

  const body = await c.req.json<{
    type: 'invite' | 'summary' | 'test';
    date?: string;
    lock_session?: boolean;
  }>();

  const date = body.date || getVietnamDateString();
  const requestOrigin = new URL(c.req.url).origin;
  const appUrl = (c.env.APP_URL || requestOrigin).replace(/\/$/, '');

  if (body.type === 'test') {
    const html = `✅ <b>Kết nối thành công!</b>\nBot <b>Cơm Trưa Team</b> trên Cloudflare Workers đã sẵn sàng gửi thông báo cho nhóm.\n🔗 Link web: ${escapeHtml(appUrl)}`;
    const plain = `✅ Kết nối thành công! Bot Cơm Trưa Team đã sẵn sàng gửi thông báo.\nLink web: ${appUrl}`;
    const res = await sendNotifications(c.env, html, plain);
    return c.json({ ok: res.telegram.ok || res.webhook.ok, result: res });
  }

  if (body.type === 'summary' && body.lock_session) {
    const session = await getOrCreateSession(c.env.DB, date);
    await c.env.DB
      .prepare(`UPDATE sessions SET status = 'locked' WHERE id = ?`)
      .bind(session.id)
      .run();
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
    return c.json({ ok: res.telegram.ok || res.webhook.ok, result: res, data: payload });
  }

  // type === 'summary'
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
  const bankLinePlain = payload.session.bank_info
    ? `\n💳 CK về: ${payload.session.bank_info}`
    : '';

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
  return c.json({ ok: res.telegram.ok || res.webhook.ok, result: res, data: payload });
});

export const onRequest = handle(app);
