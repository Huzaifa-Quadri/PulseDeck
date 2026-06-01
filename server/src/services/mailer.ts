import nodemailer from 'nodemailer';
import { config, smtpConfigured } from '../config.js';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!smtpConfigured) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465, // true for 465, false for 587/others
      auth: { user: config.smtp.user, pass: config.smtp.pass },
    });
  }
  return transporter;
}

/** Verify SMTP at startup with actionable hints. Safe no-op if SMTP not set. */
export function verifyMailer(): void {
  const tx = getTransporter();
  if (!tx) {
    console.warn('[mailer] SMTP not configured — email alerts disabled. Set GOOGLE_USER_EMAIL + GOOGLE_APP_PASSWORD.');
    return;
  }
  tx.verify((error) => {
    if (error) {
      const e = error as NodeJS.ErrnoException;
      console.error('❌ [mailer] verification failed:', e.name, e.message);
      if (e.code === 'EAUTH') {
        console.error('   💡 Use a Gmail App Password (not your login password), and keep 2-Step Verification on.');
      }
      if (e.code === 'ENETUNREACH' || e.code === 'ETIMEDOUT') {
        console.error("   💡 IPv6 issue — dns.setDefaultResultOrder('ipv4first') is set in index.ts before imports.");
      }
    } else {
      console.log('📧 [mailer] email server ready');
    }
  });
}

type AlertKind = 'down' | 'recovery';

export interface StatusEmailOpts {
  kind: AlertKind;
  to: string;
  appName: string;
  appUrl: string;
  statusCode: number | null;
  error: string | null;
  latencyMs?: number | null;
  uptimePct?: number | null;
  consecutiveFailures?: number | null;
}

export async function sendStatusEmail(opts: StatusEmailOpts): Promise<void> {
  const to = opts.to || config.alertEmail;
  if (!to) {
    console.warn('[mailer] no recipient (set per-app alertEmail or ALERT_EMAIL); skipping');
    return;
  }
  const tx = getTransporter();
  if (!tx) {
    console.warn('[mailer] SMTP not configured; skipping email');
    return;
  }

  const isDown = opts.kind === 'down';
  const subject = isDown ? `🔴 ${opts.appName} is DOWN` : `🟢 ${opts.appName} recovered`;
  const html = renderEmail(opts);
  const text = renderText(opts);

  try {
    await tx.sendMail({ from: config.smtp.from, to, subject, html, text });
    console.log(`[mailer] ${opts.kind} email sent to ${to} for ${opts.appName}`);
  } catch (err) {
    console.error('[mailer] send failed:', (err as Error).message);
  }
}

/* ---------- email rendering ---------- */

function renderText(o: StatusEmailOpts): string {
  const head = o.kind === 'down' ? `DOWN: ${o.appName}` : `RECOVERED: ${o.appName}`;
  return [
    head,
    `URL: ${o.appUrl}`,
    `Status code: ${o.statusCode ?? 'n/a'}`,
    o.error ? `Error: ${o.error}` : '',
    o.latencyMs != null ? `Latency: ${o.latencyMs} ms` : '',
    o.uptimePct != null ? `Uptime: ${o.uptimePct}%` : '',
    `Time: ${new Date().toISOString()}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function renderEmail(o: StatusEmailOpts): string {
  const isDown = o.kind === 'down';
  const accent = isDown ? '#fb7185' : '#34d399';
  const accent2 = isDown ? '#f97316' : '#22d3ee';
  const badge = isDown ? 'OFFLINE' : 'BACK ONLINE';
  const title = isDown ? 'Service is down' : 'Service recovered';
  const sub = isDown
    ? 'A monitored app stopped responding.'
    : 'Your app is responding normally again.';

  const rows: Array<[string, string]> = [
    ['Status code', o.statusCode != null ? String(o.statusCode) : '—'],
    ['Latency', o.latencyMs != null ? `${o.latencyMs} ms` : '—'],
    ['Uptime', o.uptimePct != null ? `${o.uptimePct}%` : '—'],
  ];
  if (isDown && o.consecutiveFailures != null) {
    rows.push(['Failed checks', String(o.consecutiveFailures)]);
  }
  if (isDown && o.error) rows.push(['Error', o.error]);

  const metricRows = rows
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:10px 0;color:#94a3b8;font-size:13px">${k}</td>
        <td style="padding:10px 0;color:#e8eaf3;font-size:13px;font-weight:600;text-align:right">${escapeHtml(v)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<body style="margin:0;background:#06070f;padding:28px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#0f1222;border:1px solid rgba(255,255,255,0.08);border-radius:18px;overflow:hidden;font-family:'Segoe UI',system-ui,Arial,sans-serif">

        <!-- header -->
        <tr>
          <td style="padding:0">
            <div style="height:4px;background:linear-gradient(90deg,${accent},${accent2})"></div>
            <div style="padding:26px 28px 8px">
              <table role="presentation" width="100%"><tr>
                <td>
                  <span style="display:inline-block;font-size:18px;font-weight:800;color:#fff">⚡ PulseDeck</span>
                  <span style="display:block;color:#64748b;font-size:11px;margin-top:2px">Uptime Monitor</span>
                </td>
                <td align="right">
                  <span style="display:inline-block;background:${accent}1f;color:${accent};border:1px solid ${accent}55;font-size:11px;font-weight:700;letter-spacing:.06em;padding:6px 12px;border-radius:999px">${badge}</span>
                </td>
              </tr></table>
            </div>
          </td>
        </tr>

        <!-- title -->
        <tr><td style="padding:14px 28px 4px">
          <h1 style="margin:0;font-size:22px;color:#fff">${title}</h1>
          <p style="margin:6px 0 0;color:#94a3b8;font-size:14px">${sub}</p>
        </td></tr>

        <!-- app card -->
        <tr><td style="padding:18px 28px 4px">
          <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:14px;padding:16px 18px">
            <p style="margin:0;font-size:16px;font-weight:700;color:#fff">${escapeHtml(o.appName)}</p>
            <a href="${escapeAttr(o.appUrl)}" style="color:${accent2};font-size:13px;text-decoration:none;word-break:break-all">${escapeHtml(o.appUrl)}</a>
            <table role="presentation" width="100%" style="margin-top:10px;border-top:1px solid rgba(255,255,255,0.06)">
              ${metricRows}
            </table>
          </div>
        </td></tr>

        <!-- CTA -->
        <tr><td style="padding:18px 28px 6px">
          <a href="${escapeAttr(o.appUrl)}" style="display:inline-block;background:linear-gradient(90deg,${accent},${accent2});color:#06070f;font-weight:700;font-size:14px;text-decoration:none;padding:12px 22px;border-radius:12px">Open app →</a>
        </td></tr>

        <!-- footer -->
        <tr><td style="padding:18px 28px 26px">
          <p style="margin:0;color:#475569;font-size:11px">Sent by PulseDeck · ${new Date().toUTCString()}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
function escapeAttr(s: string): string {
  return escapeHtml(s);
}
