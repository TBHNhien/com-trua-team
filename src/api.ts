import type {
  AdminUserRow,
  AuditLogRow,
  AuthUser,
  FeedbackRow,
  FeedbackStatus,
  HistoryPayload,
  NotifyResult,
  PendingResetRow,
  Session,
  TodayPayload,
  UserRole,
} from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Lỗi kết nối (${res.status})`);
  }
  return data as T;
}

export const api = {
  // ===== Auth =====
  getMe(): Promise<{ user: AuthUser | null; user_count: number; email_configured: boolean }> {
    return request('/api/auth/me');
  },

  register(payload: {
    email: string;
    full_name: string;
    password: string;
    department?: string;
  }): Promise<{ ok: boolean; user: AuthUser }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }): Promise<{ ok: boolean; user: AuthUser }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return request('/api/auth/logout', { method: 'POST' });
  },

  forgotPassword(email: string): Promise<{ ok: boolean; email_sent: boolean; message: string }> {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(payload: {
    email?: string;
    code?: string;
    token?: string;
    new_password: string;
  }): Promise<{ ok: boolean; message: string }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ===== Lunch & Orders =====
  getToday(date?: string): Promise<TodayPayload> {
    const query = date ? `?date=${encodeURIComponent(date)}` : '';
    return request<TodayPayload>(`/api/today${query}`);
  },

  getMyHistory(month?: string, paid?: string): Promise<HistoryPayload> {
    const params = new URLSearchParams();
    if (month) params.set('month', month);
    if (paid && paid !== 'all') params.set('paid', paid);
    const qs = params.toString();
    return request<HistoryPayload>(`/api/my-history${qs ? `?${qs}` : ''}`);
  },

  createOrder(payload: {
    date: string;
    menu_item_id: number;
    member_name?: string;
    quantity: number;
    note: string;
  }): Promise<{ ok: boolean; order_id: number; data: TodayPayload }> {
    return request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteOrder(id: number): Promise<{ ok: boolean; data: TodayPayload }> {
    return request(`/api/orders/${id}`, { method: 'DELETE' });
  },

  togglePaid(id: number, paid: boolean): Promise<{ ok: boolean; data: TodayPayload }> {
    return request(`/api/orders/${id}/paid`, {
      method: 'PATCH',
      body: JSON.stringify({ paid }),
    });
  },

  // ===== Admin / Manager: Session & Menu CRUD =====
  updateSession(
    payload: Partial<Pick<Session, 'title' | 'shop_name' | 'cutoff_time' | 'status' | 'note' | 'bank_info'>> & {
      date: string;
    }
  ): Promise<{ ok: boolean; data: TodayPayload }> {
    return request('/api/admin/session', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  addMenuItem(payload: {
    date: string;
    name: string;
    description: string;
    price: number;
    category: string;
    emoji: string;
  }): Promise<{ ok: boolean; data: TodayPayload }> {
    return request('/api/admin/menu', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bulkAddMenu(payload: {
    date: string;
    replace_existing?: boolean;
    items: Array<{
      name: string;
      description?: string;
      price: number;
      category?: string;
      emoji?: string;
    }>;
  }): Promise<{ ok: boolean; added: number; data: TodayPayload }> {
    return request('/api/admin/menu/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMenuItem(
    id: number,
    payload: {
      name?: string;
      description?: string;
      price?: number;
      category?: string;
      emoji?: string;
      is_available?: boolean;
    }
  ): Promise<{ ok: boolean; data: TodayPayload }> {
    return request(`/api/admin/menu/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteMenuItem(id: number): Promise<{ ok: boolean; data: TodayPayload }> {
    return request(`/api/admin/menu/${id}`, { method: 'DELETE' });
  },

  updateSettings(payload: { notify_on_order: boolean; date: string }): Promise<{ ok: boolean; data: TodayPayload }> {
    return request('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  sendNotify(payload: {
    type: 'invite' | 'summary' | 'test';
    date: string;
    lock_session?: boolean;
  }): Promise<NotifyResult> {
    return request('/api/admin/notify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ===== Admin Only: Users & RBAC =====
  getAdminUsers(): Promise<{ users: AdminUserRow[]; pending_resets: PendingResetRow[] }> {
    return request('/api/admin/users');
  },

  updateUser(
    id: number,
    payload: { role?: UserRole; is_active?: boolean; department?: string }
  ): Promise<{ ok: boolean }> {
    return request(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // ===== Admin Only: Audit Logs =====
  getAuditLogs(params?: { action?: string; q?: string; limit?: number }): Promise<{
    logs: AuditLogRow[];
    total_count: number;
  }> {
    const sp = new URLSearchParams();
    if (params?.action) sp.set('action', params.action);
    if (params?.q) sp.set('q', params.q);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return request(`/api/admin/logs${qs ? `?${qs}` : ''}`);
  },

  // ===== Feedback / Bug Reports =====
  submitFeedback(payload: {
    screen_name: string;
    category: string;
    severity: string;
    title: string;
    description: string;
    browser_info: string;
    os_info: string;
    viewport_info: string;
    page_url: string;
    contact_email?: string;
  }): Promise<{ ok: boolean; id: number }> {
    return request('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMyFeedbacks(): Promise<{ feedbacks: FeedbackRow[] }> {
    return request('/api/feedback/mine');
  },

  getAdminFeedbacks(status?: string): Promise<{ feedbacks: FeedbackRow[] }> {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/api/admin/feedbacks${qs}`);
  },

  updateFeedback(
    id: number,
    payload: { status: FeedbackStatus; admin_note: string }
  ): Promise<{ ok: boolean }> {
    return request(`/api/admin/feedbacks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
