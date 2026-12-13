export type UserRole = 'admin' | 'manager' | 'member';

export interface UserRow {
  id: number;
  email: string;
  full_name: string;
  password_hash: string;
  role: UserRole;
  department: string;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

export interface SafeUser {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  department: string;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

export interface SessionRow {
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

export interface MenuItemRow {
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

export interface OrderJoinedRow {
  id: number;
  session_id: number;
  menu_item_id: number;
  user_id: number | null;
  member_name: string;
  quantity: number;
  note: string;
  paid: number;
  created_at: string;
  item_name: string;
  item_price: number;
  item_emoji: string;
  item_category: string;
  user_email?: string | null;
}

export interface AppEnv {
  DB: D1Database;
  ADMIN_EMAIL?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  ZALO_WEBHOOK_URL?: string;
  APP_URL?: string;
}

export const DEFAULT_MENU: Array<Omit<MenuItemRow, 'id' | 'session_id' | 'is_available'>> = [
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

export function toSafeUser(u: UserRow): SafeUser {
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    department: u.department,
    is_active: u.is_active,
    last_login_at: u.last_login_at,
    created_at: u.created_at,
  };
}

export function getVietnamDateString(): string {
  const now = new Date();
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10);
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export function formatDateVi(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

let schemaInitialized = false;

export async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaInitialized) return;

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
      user_id INTEGER,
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
    db.prepare(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      department TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS auth_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_email TEXT NOT NULL DEFAULT '',
      user_name TEXT NOT NULL DEFAULT 'Hệ thống',
      user_role TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      target_type TEXT NOT NULL DEFAULT '',
      target_id TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS feedbacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_email TEXT NOT NULL DEFAULT '',
      user_name TEXT NOT NULL DEFAULT 'Ẩn danh',
      screen_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Lỗi chức năng',
      severity TEXT NOT NULL DEFAULT 'Trung bình',
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      browser_info TEXT NOT NULL DEFAULT '',
      os_info TEXT NOT NULL DEFAULT '',
      viewport_info TEXT NOT NULL DEFAULT '',
      page_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )`),
  ]);

  // Nâng cấp an toàn cho bảng orders cũ chưa có cột user_id
  const cols = await db.prepare(`PRAGMA table_info(orders)`).all<{ name: string }>();
  const hasUserId = cols.results.some((c) => c.name === 'user_id');
  if (!hasUserId) {
    await db.prepare(`ALTER TABLE orders ADD COLUMN user_id INTEGER`).run();
  }

  schemaInitialized = true;
}

export async function writeAuditLog(
  db: D1Database,
  params: {
    user?: SafeUser | null;
    emailFallback?: string;
    nameFallback?: string;
    action: string;
    targetType?: string;
    targetId?: string | number;
    detail: string;
    ip?: string;
    userAgent?: string;
  }
): Promise<void> {
  try {
    await db
      .prepare(
        `INSERT INTO audit_logs (user_id, user_email, user_name, user_role, action, target_type, target_id, detail, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        params.user?.id ?? null,
        params.user?.email ?? params.emailFallback ?? '',
        params.user?.full_name ?? params.nameFallback ?? 'Khách',
        params.user?.role ?? '',
        params.action,
        params.targetType ?? '',
        params.targetId !== undefined ? String(params.targetId) : '',
        params.detail,
        (params.ip || '').slice(0, 80),
        (params.userAgent || '').slice(0, 260)
      )
      .run();
  } catch {
    // Không làm gián đoạn luồng chính nếu ghi log gặp lỗi
  }
}

export async function seedDefaultMenu(db: D1Database, sessionId: number): Promise<void> {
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

export async function getOrCreateSession(db: D1Database, date: string): Promise<SessionRow> {
  await ensureSchema(db);

  const existing = await db
    .prepare('SELECT * FROM sessions WHERE date = ?')
    .bind(date)
    .first<SessionRow>();

  if (existing) return existing;

  const latest = await db
    .prepare('SELECT * FROM sessions ORDER BY date DESC LIMIT 1')
    .first<SessionRow>();

  const shopName = latest?.shop_name || 'Cơm Tấm & Cơm Văn Phòng Cô Ba';
  const cutoffTime = latest?.cutoff_time || '10:30';
  const note =
    latest?.note || 'Freeship nhóm từ 5 phần. Mọi người nhớ ghi chú ít cơm / không hành nếu cần nhé!';
  const bankInfo = latest?.bank_info || 'MB Bank - 0123456789 - NGUYEN VAN A (Cập nhật trong Quản trị)';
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
      await db.batch(
        prevItems.results.map((item) =>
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
        )
      );
    } else {
      await seedDefaultMenu(db, newSessionId);
    }
  } else {
    await seedDefaultMenu(db, newSessionId);
  }

  return (await db.prepare('SELECT * FROM sessions WHERE id = ?').bind(newSessionId).first<SessionRow>())!;
}

export async function getSetting(db: D1Database, key: string, fallback: string): Promise<string> {
  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  return row ? row.value : fallback;
}

export async function loadSessionPayload(db: D1Database, date: string, env: AppEnv) {
  const session = await getOrCreateSession(db, date);

  const [menuRes, ordersRes, notifyOnOrder, recentDatesRes] = await Promise.all([
    db
      .prepare('SELECT * FROM menu_items WHERE session_id = ? ORDER BY sort_order ASC, id ASC')
      .bind(session.id)
      .all<MenuItemRow>(),
    db
      .prepare(
        `SELECT o.*, m.name AS item_name, m.price AS item_price, m.emoji AS item_emoji, m.category AS item_category, u.email AS user_email
         FROM orders o
         JOIN menu_items m ON m.id = o.menu_item_id
         LEFT JOIN users u ON u.id = o.user_id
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

  const memberMap = new Map<
    string,
    {
      user_id: number | null;
      member_name: string;
      user_email: string;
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

    const key = order.user_id ? `u:${order.user_id}` : `n:${order.member_name.trim().toLowerCase()}`;
    const member = memberMap.get(key) || {
      user_id: order.user_id,
      member_name: order.member_name.trim(),
      user_email: order.user_email || '',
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
      email_configured: Boolean(env.RESEND_API_KEY),
    },
    recent_sessions: recentDatesRes.results,
  };
}
