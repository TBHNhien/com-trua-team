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
  member_name: string;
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
  };
  recent_sessions: Array<{ date: string; title: string; status: string }>;
}

export interface NotifyResult {
  ok: boolean;
  result: {
    telegram: { ok: boolean; detail: string };
    webhook: { ok: boolean; detail: string };
  };
  data?: TodayPayload;
}
