import type { NotifyResult, Session, TodayPayload } from './types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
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
  getToday(date?: string): Promise<TodayPayload> {
    const query = date ? `?date=${encodeURIComponent(date)}` : '';
    return request<TodayPayload>(`/api/today${query}`);
  },

  createOrder(payload: {
    date: string;
    menu_item_id: number;
    member_name: string;
    quantity: number;
    note: string;
  }): Promise<{ ok: boolean; order_id: number; data: TodayPayload }> {
    return request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteOrder(id: number, adminPin?: string): Promise<{ ok: boolean; data: TodayPayload }> {
    return request(`/api/orders/${id}`, {
      method: 'DELETE',
      headers: adminPin ? { 'x-admin-pin': adminPin } : {},
    });
  },

  togglePaid(id: number, paid: boolean, adminPin: string): Promise<{ ok: boolean; data: TodayPayload }> {
    return request(`/api/orders/${id}/paid`, {
      method: 'PATCH',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify({ paid }),
    });
  },

  verifyAdmin(pin: string): Promise<{ ok: boolean }> {
    return request('/api/admin/verify', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  },

  updateSession(
    adminPin: string,
    payload: Partial<Pick<Session, 'title' | 'shop_name' | 'cutoff_time' | 'status' | 'note' | 'bank_info'>> & {
      date: string;
    }
  ): Promise<{ ok: boolean; data: TodayPayload }> {
    return request('/api/admin/session', {
      method: 'PATCH',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload),
    });
  },

  addMenuItem(
    adminPin: string,
    payload: {
      date: string;
      name: string;
      description: string;
      price: number;
      category: string;
      emoji: string;
    }
  ): Promise<{ ok: boolean; data: TodayPayload }> {
    return request('/api/admin/menu', {
      method: 'POST',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload),
    });
  },

  bulkAddMenu(
    adminPin: string,
    payload: {
      date: string;
      replace_existing?: boolean;
      items: Array<{
        name: string;
        description?: string;
        price: number;
        category?: string;
        emoji?: string;
      }>;
    }
  ): Promise<{ ok: boolean; added: number; data: TodayPayload }> {
    return request('/api/admin/menu/bulk', {
      method: 'POST',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload),
    });
  },

  updateMenuItem(
    adminPin: string,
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
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload),
    });
  },

  deleteMenuItem(adminPin: string, id: number): Promise<{ ok: boolean; data: TodayPayload }> {
    return request(`/api/admin/menu/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-pin': adminPin },
    });
  },

  updateSettings(
    adminPin: string,
    payload: { notify_on_order: boolean; date: string }
  ): Promise<{ ok: boolean; data: TodayPayload }> {
    return request('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload),
    });
  },

  sendNotify(
    adminPin: string,
    payload: { type: 'invite' | 'summary' | 'test'; date: string; lock_session?: boolean }
  ): Promise<NotifyResult> {
    return request('/api/admin/notify', {
      method: 'POST',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload),
    });
  },
};
