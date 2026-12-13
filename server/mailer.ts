export interface MailEnv {
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  ZALO_WEBHOOK_URL?: string;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export async function sendResetPasswordEmail(
  env: MailEnv,
  params: {
    toEmail: string;
    fullName: string;
    code: string;
    resetUrl: string;
  }
): Promise<{ sent: boolean; provider: string; detail: string }> {
  const apiKey = (env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    return {
      sent: false,
      provider: 'none',
      detail: 'Chưa cấu hình RESEND_API_KEY trên Cloudflare Pages',
    };
  }

  const from = (env.MAIL_FROM || 'Com Trua Team <onboarding@resend.dev>').trim();

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #fafaf9; border-radius: 16px;">
      <div style="background: #ffffff; border-radius: 16px; padding: 28px; border: 1px solid #e7e5e4;">
        <h2 style="margin: 0 0 8px; color: #1c1917;">🍱 Cơm Trưa Team</h2>
        <p style="margin: 0 0 18px; color: #57534e; font-size: 14px;">Xin chào <b>${escapeHtml(params.fullName)}</b>,</p>
        <p style="margin: 0 0 16px; color: #44403c; font-size: 14px; line-height: 1.6;">
          Bạn vừa gửi yêu cầu đặt lại mật khẩu cho tài khoản <b>${escapeHtml(params.toEmail)}</b>.
          Mã xác nhận có hiệu lực trong <b>30 phút</b>:
        </p>
        <div style="text-align: center; margin: 20px 0; padding: 16px; background: #fff7ed; border: 1px dashed #fb923c; border-radius: 12px;">
          <div style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #ea580c;">${escapeHtml(params.code)}</div>
        </div>
        <div style="text-align: center; margin: 20px 0;">
          <a href="${escapeHtml(params.resetUrl)}" style="display: inline-block; background: #f97316; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 24px; border-radius: 10px; font-size: 14px;">
            Đặt lại mật khẩu ngay
          </a>
        </div>
        <p style="margin: 16px 0 0; color: #78716c; font-size: 12px;">
          Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email này. Tài khoản của bạn vẫn an toàn.
        </p>
      </div>
    </div>
  `;

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.toEmail],
        subject: `[Cơm Trưa Team] Mã đặt lại mật khẩu: ${params.code}`,
        html,
      }),
    });

    const body = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
    if (resp.ok) {
      return { sent: true, provider: 'resend', detail: `Đã gửi email qua Resend (${body.id || 'OK'})` };
    }
    return {
      sent: false,
      provider: 'resend',
      detail: body.message || `Resend lỗi HTTP ${resp.status}`,
    };
  } catch (err) {
    return {
      sent: false,
      provider: 'resend',
      detail: err instanceof Error ? err.message : 'Lỗi kết nối Resend API',
    };
  }
}

export async function sendNotifications(
  env: MailEnv,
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
