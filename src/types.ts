export type UserRole = 'admin' | 'manager' | 'member';

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  department: string;
  is_active: number;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminUserRow extends AuthUser {
  order_count: number;
}

export interface PendingResetRow {
  id: number;
  user_id: number;
  email: string;
  code: string;
  expires_at: string;
  created_at: string;
}

export interface Session {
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

export interface MenuItem {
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

export interface OrderItem {
  id: number;
  session_id: number;
  menu_item_id: number;
  user_id: number | null;
  member_name: string;
  user_email?: string | null;
  quantity: number;
  note: string;
  paid: number;
  created_at: string;
  item_name: string;
  item_price: number;
  item_emoji: string;
  item_category: string;
}

export interface DishSummary {
  menu_item_id: number;
  name: string;
  emoji: string;
  price: number;
  total_quantity: number;
  total_amount: number;
  notes: Array<{ member_name: string; quantity: number; note: string }>;
  members: string[];
}

export interface MemberSummary {
  user_id: number | null;
  member_name: string;
  user_email: string;
  total_quantity: number;
  total_amount: number;
  all_paid: boolean;
  orders: OrderItem[];
}

export interface TodayPayload {
  today: string;
  session: Session;
  menu: MenuItem[];
  orders: OrderItem[];
  summary: {
    total_quantity: number;
    total_amount: number;
    paid_amount: number;
    member_count: number;
    by_dish: DishSummary[];
    by_member: MemberSummary[];
  };
  settings: {
    notify_on_order: boolean;
    telegram_configured: boolean;
    webhook_configured: boolean;
    email_configured: boolean;
  };
  recent_sessions: Array<{ date: string; title: string; status: string }>;
}

export interface HistoryOrderRow {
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
}

export interface HistoryPayload {
  orders: HistoryOrderRow[];
  stats: {
    total_orders: number;
    total_portions: number;
    total_amount: number;
    paid_amount: number;
    unpaid_amount: number;
  };
}

export interface AuditLogRow {
  id: number;
  user_id: number | null;
  user_email: string;
  user_name: string;
  user_role: string;
  action: string;
  target_type: string;
  target_id: string;
  detail: string;
  ip_address: string;
  user_agent: string;
  created_at: string;
}

export type FeedbackStatus = 'new' | 'in_progress' | 'resolved' | 'closed';

export interface FeedbackRow {
  id: number;
  user_id: number | null;
  user_email: string;
  user_name: string;
  screen_name: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  browser_info: string;
  os_info: string;
  viewport_info: string;
  page_url: string;
  status: FeedbackStatus;
  admin_note: string;
  created_at: string;
  updated_at: string;
}

export interface NotifyResult {
  ok: boolean;
  result: {
    telegram: { ok: boolean; detail: string };
    webhook: { ok: boolean; detail: string };
  };
  data?: TodayPayload;
}
