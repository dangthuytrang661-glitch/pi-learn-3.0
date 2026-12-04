// PI Learn 3.0 — Resend Mailer & Duolingo-style Pipi 3D Email Templates (0 dependencies)
'use strict';

const crypto = require('crypto');

const APP_BASE_URL = (process.env.PUBLIC_ORIGIN || (process.env.APP_DOMAIN ? `https://${process.env.APP_DOMAIN}` : 'https://pilearn.me')).replace(/\/+$/, '');
const RESEND_FROM = (process.env.RESEND_FROM || 'Pipi · PI Learn <pipi@pilearn.me>').trim();

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getResendKey() {
  return String(process.env.RESEND_API_KEY || '').trim();
}

function isEmailEnabled() {
  return Boolean(getResendKey());
}

function signUnsubToken(userId, secret) {
  return crypto.createHmac('sha256', String(secret || 'pil-unsub')).update('unsub:' + String(userId)).digest('base64url').slice(0, 32);
}

function verifyUnsubToken(userId, sig, secret) {
  if (!userId || !sig) return false;
  const expected = signUnsubToken(userId, secret);
  const a = Buffer.from(String(sig));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function sendResendEmail({ to, subject, html, text, replyTo }) {
  const apiKey = getResendKey();
  if (!apiKey) throw new Error('RESEND_API_KEY chưa được cấu hình trên server.');
  const payload = {
    from: RESEND_FROM,
    to: Array.isArray(to) ? to : [String(to)],
    subject: String(subject || 'PI Learn 3.0'),
    html: String(html || ''),
    text: String(text || '')
  };
  if (replyTo) payload.reply_to = String(replyTo);

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.name || `Resend HTTP ${res.status}`);
  }
  return data;
}

function buildStudyReminderEmail({ user, stats, lang, unsubUrl, isTest }) {
  const en = lang === 'en';
  const name = (user && (user.displayName || user.username)) || (en ? 'Learner' : 'bạn');
  const due = Number(stats && stats.due) || 0;
  const total = Number(stats && stats.total) || 0;
  const retention = stats && stats.retention_30d != null ? `${stats.retention_30d}%` : '—';
  const idleDays = Number(stats && stats.idleDays) || 0;

  let imgFile = 'email-hero.png';
  let badge = en ? 'DAILY STUDY NUDGE' : 'NHẮC HỌC CÙNG PIPI';
  let headline = '';
  let bodyCopy = '';
  let subject = '';

  if (isTest) {
    imgFile = 'email-idea.png';
    badge = en ? 'TEST EMAIL · PIPI IS READY!' : 'EMAIL THỬ NGHIỆM · PIPI ĐÃ SẴN SÀNG!';
    subject = en
      ? `✨ Pipi is ready to keep your memory sharp, ${name}!`
      : `✨ Pipi đã sẵn sàng nhắc học mỗi ngày cho ${name}!`;
    headline = en
      ? `Hey ${name}, Pipi's email reminders are live!`
      : `Chào ${name}, nhắc học từ Pipi đã hoạt động!`;
    bodyCopy = en
      ? `Every day at your chosen time, Pipi will check your FSRS memory curve and send a short nudge whenever cards are about to fade — never spammy, always 5-minute friendly.`
      : `Mỗi ngày đúng khung giờ bạn chọn, Pipi sẽ kiểm tra đường cong quên FSRS và gửi một lời nhắc ngắn khi có thẻ sắp quên — gọn gàng, không spam, chỉ cần 5 phút ôn là giữ vững trí nhớ.`;
  } else if (due > 0 && idleDays >= 3) {
    imgFile = 'email-empty.png';
    badge = en ? 'PIPI MISSES YOU' : 'PIPI NHỚ BẠN LẮM RỒI';
    subject = en
      ? `🥺 Pipi misses you! ${due} flashcards are fading fast`
      : `🥺 Pipi nhớ ${name} quá! Có ${due} thẻ sắp quên rồi nè`;
    headline = en
      ? `It's been ${idleDays} days — let's rescue ${due} fading cards!`
      : `Đã ${idleDays} ngày chưa gặp — cứu ngay ${due} thẻ sắp quên nhé!`;
    bodyCopy = en
      ? `A quick 5-minute review right now locks these concepts back into long-term memory before the forgetting curve drops further. Pipi already lined up your top priority cards.`
      : `Chỉ cần 5 phút lật thẻ ngay lúc này là bạn kéo lại toàn bộ kiến thức trước khi đường cong quên tụt sâu hơn. Pipi đã xếp sẵn những thẻ ưu tiên nhất cho bạn rồi.`;
  } else if (due > 0) {
    imgFile = 'email-hero.png';
    badge = en ? 'FSRS MEMORY RADAR' : 'RADAR CHỐNG QUÊN FSRS';
    subject = en
      ? `⏰ ${due} flashcards due today — 5 minutes with Pipi!`
      : `⏰ ${due} thẻ đến hạn ôn hôm nay — 5 phút cùng Pipi nhé!`;
    headline = en
      ? `Time for your 5-minute memory boost, ${name}!`
      : `Đến giờ khóa trí nhớ 5 phút rồi, ${name} ơi!`;
    bodyCopy = en
      ? `You have ${due} cards right at the sweet spot of your FSRS forgetting curve. Reviewing them today gives the highest retention for the least effort.`
      : `Bạn đang có ${due} thẻ nằm đúng "điểm vàng" trên đường cong quên FSRS. Ôn ngay hôm nay sẽ giúp nhớ lâu gấp nhiều lần mà tốn ít công nhất.`;
  } else {
    imgFile = 'email-heart.png';
    badge = en ? 'KEEP THE MOMENTUM' : 'GIỮ NHỊP HỌC CÙNG PIPI';
    subject = en
      ? `🚀 Ready to explore something new with Pipi today, ${name}?`
      : `🚀 Hôm nay học thêm 1 chủ đề nhỏ cùng Pipi nhé, ${name}?`;
    headline = en
      ? `Your review queue is clear — want to learn something new?`
      : `Hôm nay chưa có thẻ nợ — khám phá thêm kiến thức mới nhé!`;
    bodyCopy = en
      ? `Pick any topic or upload a PDF/Slide to your Document Library. Pipi will run a quick diagnostic probe and build a personalized mini-lesson just for you.`
      : `Chọn một chủ đề bất kỳ hoặc tải PDF/Slide vào Thư viện tài liệu — Pipi sẽ dò chỗ hổng nhanh và thiết kế bài học ngắn đúng tốc độ của bạn.`;
  }

  const ctaLabel = due > 0
    ? (en ? `Review ${due} cards with Pipi →` : `Ôn ngay ${due} thẻ cùng Pipi →`)
    : (en ? 'Open PI Learn 3.0 →' : 'Vào học cùng Pipi ngay →');
  const kpiDueLbl = en ? 'Cards due' : 'Thẻ đến hạn';
  const kpiTotLbl = en ? 'Total cards' : 'Tổng thẻ học';
  const kpiRetLbl = en ? '30d retention' : 'Tỷ lệ nhớ 30 ngày';
  const dashLbl = en ? 'View Forgetting Radar Dashboard' : 'Xem báo cáo Forgetting Radar';
  const unsubLbl = en ? 'Unsubscribe from study reminders' : 'Tắt email nhắc học (1 chạm)';
  const footNote = en
    ? 'Sent by Pipi · PI Learn 3.0 Smart Learning Space.'
    : 'Gửi từ Pipi · Không gian học tập thông minh PI Learn 3.0.';

  const imgUrl = `${APP_BASE_URL}/assets/pipi/${imgFile}`;
  const logoUrl = `${APP_BASE_URL}/assets/pipi/favicon.png`;
  const appUrl = `${APP_BASE_URL}/`;
  const dashUrl = `${APP_BASE_URL}/dashboard`;

  const html = `<!doctype html>
<html lang="${en ? 'en' : 'vi'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#f2f8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#1d3832;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f2f8f5;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:24px;border:1px solid #dfece7;overflow:hidden;box-shadow:0 12px 32px rgba(20,58,49,0.08);">
        <!-- Header Brand Bar -->
        <tr>
          <td style="padding:20px 28px;background:linear-gradient(120deg,#e3f6f0 0%,#ffffff 60%,#eeebff 100%);border-bottom:1px solid #e6f0ec;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:middle;">
                  <img src="${esc(logoUrl)}" width="30" height="24" alt="PI Learn" style="vertical-align:middle;margin-right:8px;border:0;">
                  <span style="font-size:17px;font-weight:800;letter-spacing:0.04em;color:#143a31;vertical-align:middle;">PI LEARN <span style="color:#1b8670;font-size:12px;">3.0</span></span>
                </td>
                <td align="right" style="vertical-align:middle;">
                  <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#ffffff;border:1px solid #d7e8e2;font-size:10.5px;font-weight:700;letter-spacing:0.08em;color:#1b8670;">${esc(badge)}</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Pipi Hero Illustration + Message -->
        <tr>
          <td align="center" style="padding:28px 28px 10px;">
            <img src="${esc(imgUrl)}" width="136" alt="Pipi AI Tutor" style="display:block;max-width:136px;height:auto;margin:0 auto 16px;border:0;">
            <h1 style="margin:0 0 12px;font-size:23px;line-height:1.28;font-weight:800;color:#143a31;letter-spacing:-0.02em;">${esc(headline)}</h1>
            <p style="margin:0;font-size:15px;line-height:1.6;color:#526861;max-width:460px;">${esc(bodyCopy)}</p>
          </td>
        </tr>
        <!-- KPI Strip -->
        <tr>
          <td style="padding:20px 28px 8px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:8px 0;">
              <tr>
                <td width="33%" align="center" style="background:#f6fbf9;border:1px solid #e0ece8;border-radius:14px;padding:14px 8px;">
                  <div style="font-size:24px;font-weight:800;color:${due > 0 ? '#c2412f' : '#1b8670'};line-height:1.1;">${due}</div>
                  <div style="font-size:11.5px;font-weight:600;color:#5d7068;margin-top:4px;">${esc(kpiDueLbl)}</div>
                </td>
                <td width="33%" align="center" style="background:#f6fbf9;border:1px solid #e0ece8;border-radius:14px;padding:14px 8px;">
                  <div style="font-size:24px;font-weight:800;color:#143a31;line-height:1.1;">${total}</div>
                  <div style="font-size:11.5px;font-weight:600;color:#5d7068;margin-top:4px;">${esc(kpiTotLbl)}</div>
                </td>
                <td width="33%" align="center" style="background:#f6fbf9;border:1px solid #e0ece8;border-radius:14px;padding:14px 8px;">
                  <div style="font-size:24px;font-weight:800;color:#5b49d6;line-height:1.1;">${esc(retention)}</div>
                  <div style="font-size:11.5px;font-weight:600;color:#5d7068;margin-top:4px;">${esc(kpiRetLbl)}</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Primary CTA -->
        <tr>
          <td align="center" style="padding:22px 28px 26px;">
            <a href="${esc(appUrl)}" target="_blank" style="display:inline-block;padding:14px 28px;border-radius:14px;background-color:#35b99a;color:#0f3328;font-size:15.5px;font-weight:800;text-decoration:none;border-bottom:3px solid #1b8670;">${esc(ctaLabel)}</a>
            <div style="margin-top:14px;">
              <a href="${esc(dashUrl)}" target="_blank" style="font-size:13px;font-weight:600;color:#1b8670;text-decoration:underline;">${esc(dashLbl)} ↗</a>
            </div>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td align="center" style="padding:16px 24px 20px;background-color:#fafbf8;border-top:1px solid #e8ede8;font-size:12px;color:#6c7f78;line-height:1.6;">
            <div>${esc(footNote)}</div>
            ${unsubUrl ? `<div style="margin-top:4px;"><a href="${esc(unsubUrl)}" style="color:#6c7f78;text-decoration:underline;">${esc(unsubLbl)}</a></div>` : ''}
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = `${headline}\n\n${bodyCopy}\n\n${kpiDueLbl}: ${due} | ${kpiTotLbl}: ${total} | ${kpiRetLbl}: ${retention}\n\n${ctaLabel}: ${appUrl}` + (unsubUrl ? `\n\n${unsubLbl}: ${unsubUrl}` : '');
  return { subject, html, text };
}

function buildAdminFeedbackEmail(entry) {
  const isSup = entry.type === 'support';
  const subject = isSup
    ? `[PI Learn Hỗ trợ] ${entry.category || 'bug'} từ @${entry.username}`
    : `[PI Learn Đánh giá] ${entry.rating || '—'}/5 ⭐ từ @${entry.username}`;
  const adminUrl = `${APP_BASE_URL}/admin/feedback`;
  const tagsHtml = (entry.tags || []).map(t => `<span style="display:inline-block;padding:3px 9px;margin:2px 4px 2px 0;border-radius:999px;background:#e3f6f0;color:#1b8670;font-size:12px;font-weight:600;">${esc(t)}</span>`).join('');
  const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:20px;background:#f4f9f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d3832;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fff;border-radius:18px;border:1px solid #dfece7;overflow:hidden;">
    <tr><td style="padding:18px 22px;background:${isSup ? '#fdeceb' : '#e3f6f0'};border-bottom:1px solid #e6f0ec;">
      <b style="font-size:16px;color:${isSup ? '#c2412f' : '#1b8670'};">${isSup ? '🛠 Yêu cầu hỗ trợ / Báo lỗi mới' : `⭐ Đánh giá mới: ${entry.rating || '—'}/5 sao`}</b>
    </td></tr>
    <tr><td style="padding:20px 22px;font-size:14.5px;line-height:1.6;">
      <div><b>Người gửi:</b> ${esc(entry.displayName || entry.username)} (@${esc(entry.username)})</div>
      ${entry.contact ? `<div><b>Liên hệ:</b> ${esc(entry.contact)}</div>` : ''}
      ${isSup ? `<div><b>Nhóm vấn đề:</b> ${esc(entry.category)}</div>` : ''}
      ${tagsHtml ? `<div style="margin:8px 0;">${tagsHtml}</div>` : ''}
      <div style="margin:14px 0;padding:12px 14px;background:#fafbf8;border:1px solid #e8ede8;border-radius:12px;white-space:pre-wrap;">${esc(entry.message || '(Không có nội dung thêm)')}</div>
      <div style="font-size:12px;color:#5d7068;">View: ${esc(entry.meta && entry.meta.view)} · Lang: ${esc(entry.meta && entry.meta.lang)} · Screen: ${esc(entry.meta && entry.meta.viewport)}</div>
      <div style="margin-top:16px;"><a href="${esc(adminUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#35b99a;color:#0f3328;font-weight:700;text-decoration:none;">Xem tất cả phản hồi →</a></div>
    </td></tr>
  </table>
</body></html>`;
  const text = `${subject}\nNgười gửi: ${entry.displayName} (@${entry.username})\nLiên hệ: ${entry.contact || '-'}\nNội dung: ${entry.message || '-'}\nAdmin: ${adminUrl}`;
  return { subject, html, text };
}

module.exports = {
  isEmailEnabled,
  signUnsubToken,
  verifyUnsubToken,
  sendResendEmail,
  buildStudyReminderEmail,
  buildAdminFeedbackEmail
};
