// Branded, table-based HTML emails (renders correctly in Gmail, Outlook and mobile clients).

const BLUE = '#0757d5';
const DARK = '#063b93';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const naira = (n: number) => '₦' + Number(n || 0).toLocaleString('en-NG');

function button(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0"><tr><td style="border-radius:12px;background:${BLUE}">
    <a href="${esc(href)}" style="display:inline-block;padding:15px 34px;font:700 16px ${FONT};color:#ffffff;text-decoration:none;border-radius:12px">${esc(label)}</a>
  </td></tr></table>`;
}

function layout(o: { preheader: string; heading: string; emoji: string; body: string; siteUrl: string }) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.heading)}</title></head>
<body style="margin:0;padding:0;background:#eef3fb;font-family:${FONT};color:#0f172a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#eef3fb">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3fb"><tr><td align="center" style="padding:28px 14px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
    <tr><td style="background:${BLUE};background-image:linear-gradient(135deg,${BLUE},${DARK});border-radius:24px 24px 0 0;padding:34px 32px;text-align:center">
      <table role="presentation" align="center" cellpadding="0" cellspacing="0"><tr><td style="width:52px;height:52px;background:#ffffff;border-radius:16px;text-align:center;font:900 26px ${FONT};color:${BLUE}">P</td></tr></table>
      <div style="margin-top:14px;font:800 20px ${FONT};color:#ffffff;letter-spacing:.2px">Promise Computer Research</div>
    </td></tr>
    <tr><td style="background:#ffffff;padding:40px 32px 34px;border-left:1px solid #e2e8f0;border-right:1px solid #e2e8f0">
      <div style="text-align:center;font-size:44px;line-height:1">${o.emoji}</div>
      <h1 style="margin:16px 0 0;text-align:center;font:800 26px/1.25 ${FONT};color:#0f172a">${esc(o.heading)}</h1>
      <div style="margin-top:22px;font:400 16px/1.65 ${FONT};color:#334155">${o.body}</div>
    </td></tr>
    <tr><td style="background:#f8fafc;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 24px 24px;padding:24px 32px;text-align:center">
      <div style="font:400 13px/1.6 ${FONT};color:#64748b">Need help? Just reply to this email or visit
        <a href="${esc(o.siteUrl)}/contact" style="color:${BLUE};font-weight:700;text-decoration:none">our support page</a>.</div>
      <div style="margin-top:8px;font:400 12px ${FONT};color:#94a3b8">© ${new Date().getFullYear()} Promise Computer Research. All rights reserved.</div>
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

const first = (name?: string | null) => (name || '').trim().split(/\s+/)[0] || 'there';
const p = (t: string) => `<p style="margin:0 0 14px">${t}</p>`;
const small = (t: string) => `<p style="margin:0;font:400 13px/1.6 ${FONT};color:#64748b">${t}</p>`;

export function welcomeEmail(a: { name?: string | null; confirmUrl: string; siteUrl: string }) {
  const perks = [
    ['⚡', 'Instant airtime, data, cable TV &amp; electricity'],
    ['📦', 'Track every order from your dashboard'],
    ['🔒', 'Secure payments and private documents'],
  ].map(([i, t]) => `<tr><td style="padding:8px 0;font:400 15px ${FONT};color:#334155"><span style="display:inline-block;width:30px">${i}</span>${t}</td></tr>`).join('');
  return {
    subject: 'Welcome to Promise Computer Research 🎉 Confirm your email',
    html: layout({
      siteUrl: a.siteUrl, emoji: '🎉', heading: `Welcome, ${esc(first(a.name))}!`,
      preheader: 'Confirm your email to activate your account.',
      body: p('Your account has been created. Tap the button below to confirm your email address and start using your dashboard.')
        + `<div style="text-align:center">${button(a.confirmUrl, 'Confirm my email')}</div>`
        + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f6ff;border-radius:16px;padding:12px 20px"><tr><td>
             <div style="font:800 14px ${FONT};color:${DARK};padding:6px 0">What you can do with your account</div>
             <table role="presentation" width="100%">${perks}</table></td></tr></table>`
        + `<div style="margin-top:22px">${small('Button not working? Copy this link into your browser:<br><span style="word-break:break-all;color:' + BLUE + '">' + esc(a.confirmUrl) + '</span>')}</div>`,
    }),
  };
}

export function resetPasswordEmail(a: { name?: string | null; resetUrl: string; siteUrl: string }) {
  return {
    subject: 'Reset your Promise Computer Research password',
    html: layout({
      siteUrl: a.siteUrl, emoji: '🔑', heading: 'Reset your password',
      preheader: 'Use this link to choose a new password.',
      body: p(`Hi ${esc(first(a.name))},`)
        + p('We received a request to reset the password on your account. Click the button below to choose a new one. This link can only be used once and expires soon.')
        + `<div style="text-align:center">${button(a.resetUrl, 'Choose a new password')}</div>`
        + `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px 16px">${small('<b style="color:#9a3412">Didn’t ask for this?</b> You can safely ignore this email, your password won’t change.')}</div>`
        + `<div style="margin-top:22px">${small('Button not working? Copy this link into your browser:<br><span style="word-break:break-all;color:' + BLUE + '">' + esc(a.resetUrl) + '</span>')}</div>`,
    }),
  };
}

export type OrderEmailData = {
  name?: string | null; reference: string; service: string; amount: number; date: string; siteUrl: string; orderUrl: string;
  extras?: [string, string][];
};

function orderCard(o: OrderEmailData, status: { label: string; bg: string; fg: string }) {
  const row = (k: string, v: string) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font:400 14px ${FONT};color:#64748b">${esc(k)}</td><td align="right" style="padding:10px 0;border-bottom:1px solid #e2e8f0;font:700 14px ${FONT};color:#0f172a">${v}</td></tr>`;
  const extras = (o.extras || []).map(([k, v]) => row(k, esc(v))).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:6px 20px"><tr><td>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${row('Order reference', esc(o.reference))}
      ${row('Service', esc(o.service))}
      ${extras}
      ${row('Date', esc(o.date))}
      ${row('Status', `<span style="background:${status.bg};color:${status.fg};padding:4px 12px;border-radius:999px;font:800 12px ${FONT}">${esc(status.label)}</span>`)}
      <tr><td style="padding:16px 0 10px;font:800 16px ${FONT};color:#0f172a">Total</td><td align="right" style="padding:16px 0 10px;font:900 22px ${FONT};color:${BLUE}">${o.amount > 0 ? esc(naira(o.amount)) : 'Awaiting quote'}</td></tr>
    </table></td></tr></table>`;
}

export function orderReceivedEmail(o: OrderEmailData) {
  return {
    subject: `Order ${o.reference} received`,
    html: layout({
      siteUrl: o.siteUrl, emoji: '🧾', heading: 'We’ve received your order',
      preheader: `Order ${o.reference} is waiting for payment.`,
      body: p(`Hi ${esc(first(o.name))}, thanks for choosing us! Here’s a summary of your order.`)
        + orderCard(o, { label: 'Awaiting payment', bg: '#fef3c7', fg: '#92400e' })
        + `<div style="text-align:center">${button(o.orderUrl, o.amount > 0 ? 'View order & pay' : 'View order')}</div>`
        + small('Your order starts processing as soon as payment is confirmed.'),
    }),
  };
}

export function paymentConfirmedEmail(o: OrderEmailData) {
  return {
    subject: `Payment confirmed for order ${o.reference} ✅`,
    html: layout({
      siteUrl: o.siteUrl, emoji: '✅', heading: 'Payment confirmed',
      preheader: `We’re now processing order ${o.reference}.`,
      body: p(`Hi ${esc(first(o.name))}, we’ve received your payment and your order is now being processed.`)
        + orderCard(o, { label: 'Paid · Processing', bg: '#dcfce7', fg: '#166534' })
        + `<div style="text-align:center">${button(o.orderUrl, 'Track my order')}</div>`
        + small('We’ll update the order status in your dashboard as it progresses.'),
    }),
  };
}

// Admin announcement. `message` is plain text (escaped here); blank lines become paragraphs.
// {{params.name}} is filled per recipient by Brevo.
export function broadcastEmail(a: { subject: string; message: string; siteUrl: string; buttonLabel?: string; buttonUrl?: string }) {
  const paras = a.message.trim().split(/\n{2,}/).map(t => p(esc(t).replace(/\n/g, '<br>'))).join('');
  const cta = a.buttonUrl ? `<div style="text-align:center">${button(a.buttonUrl, a.buttonLabel || 'Open')}</div>` : '';
  return {
    subject: a.subject,
    html: layout({
      siteUrl: a.siteUrl, emoji: '📣', heading: esc(a.subject),
      preheader: a.message.trim().slice(0, 90),
      body: p('Hi {{params.name}},') + paras + cta,
    }),
  };
}

export function pinResetEmail(a: { name?: string | null; code: string; siteUrl: string }) {
  return {
    subject: 'Your Promise Computer Research PIN reset code',
    html: layout({
      siteUrl: a.siteUrl, emoji: '🔐', heading: 'Reset your payment PIN',
      preheader: `Your code is ${a.code}`,
      body: p(`Hi ${esc(first(a.name))},`)
        + p('Use this code to choose a new payment PIN. It expires in 10 minutes.')
        + `<div style="margin:22px 0;text-align:center;font:900 36px ${FONT};letter-spacing:10px;color:${BLUE}">${esc(a.code)}</div>`
        + `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px 16px">${small('<b style="color:#9a3412">Didn’t ask for this?</b> Ignore this email and your PIN stays the same. Never share this code with anyone.')}</div>`,
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Manual / slow services: "we're on it", "your PIN is ready" and "your order is complete".
// ---------------------------------------------------------------------------------------------

export type ProcessingFlavor = 'jamb' | 'exam' | 'pins' | 'manual';

const steps = (items: string[]) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 22px">${items.map((t, i) =>
    `<tr><td valign="top" style="padding:6px 12px 6px 0"><div style="width:26px;height:26px;border-radius:50%;background:${BLUE};color:#fff;text-align:center;font:800 13px/26px ${FONT}">${i + 1}</div></td><td style="padding:6px 0;font:400 15px/1.55 ${FONT};color:#334155">${t}</td></tr>`).join('')}</table>`;

// Sent once payment is confirmed for a service our team handles by hand or that takes a while.
export function orderProcessingEmail(o: OrderEmailData & { flavor: ProcessingFlavor }) {
  const copy: Record<ProcessingFlavor, { heading: string; lead: string; next: string[] }> = {
    jamb: {
      heading: 'We’re processing your JAMB request',
      lead: 'Your payment is confirmed and your JAMB request is now with our team. JAMB services are handled by hand, so they take longer than instant services like airtime or data.',
      next: ['Our team works on your request.', 'If we need anything from you, we’ll contact you and mark the order <strong>Needs information</strong>.', 'You’ll get an email the moment it’s done.'],
    },
    exam: {
      heading: 'We’re preparing your exam PIN',
      lead: 'Your payment is confirmed and we’re getting your exam PIN ready. It normally arrives within minutes.',
      next: ['We get your PIN ready.', 'We email the PIN to you and also show it on your order page.', 'If it takes longer than expected, our team finishes it by hand. You don’t need to pay again.'],
    },
    pins: {
      heading: 'We’re preparing your recharge card PIN',
      lead: 'Your payment is confirmed and we’re getting your recharge card PIN ready. It normally arrives within minutes.',
      next: ['We get your PIN ready.', 'We email the PIN to you and also show it on your order page.', 'If it takes longer than expected, our team finishes it by hand. You don’t need to pay again.'],
    },
    manual: {
      heading: 'We’re processing your order',
      lead: 'Your payment is confirmed. This service is handled by our team, so it takes a little longer than instant services.',
      next: ['Our team works on your order.', 'If we need anything from you, we’ll contact you and mark the order <strong>Needs information</strong>.', 'You’ll get an email the moment it’s done.'],
    },
  };
  const c = copy[o.flavor];
  return {
    subject: `We’re processing your order ${o.reference} ⏳`,
    html: layout({
      siteUrl: o.siteUrl, emoji: '⏳', heading: c.heading,
      preheader: `Order ${o.reference} is paid and with our team. We’ll email you when it’s done.`,
      body: p(`Hi ${esc(first(o.name))}, ${esc(c.lead)}`)
        + orderCard(o, { label: 'Paid · Processing', bg: '#dbeafe', fg: '#1e40af' })
        + `<p style="margin:22px 0 4px;font:800 16px ${FONT};color:#0f172a">What happens next</p>` + steps(c.next)
        + `<div style="text-align:center">${button(o.orderUrl, 'Track my order')}</div>`
        + small('No need to pay again or place the order twice. If you have a question, just reply to this email.'),
    }),
  };
}

// Sent when an admin marks an order completed.
export function orderCompletedEmail(o: OrderEmailData & { note?: string }) {
  const note = (o.note || '').trim();
  return {
    subject: `Order ${o.reference} is complete ✅`,
    html: layout({
      siteUrl: o.siteUrl, emoji: '🎉', heading: 'Your order is complete',
      preheader: `Order ${o.reference} has been completed.`,
      body: p(`Hi ${esc(first(o.name))}, good news: your order has been completed successfully.`)
        + orderCard(o, { label: 'Completed', bg: '#dcfce7', fg: '#166534' })
        + (note ? `<div style="margin:20px 0 0;padding:14px 16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:14px;font:400 14px/1.6 ${FONT};color:#0c4a6e"><strong>Message from our team</strong><br>${esc(note).replace(/\n/g, '<br>')}</div>` : '')
        + `<div style="text-align:center">${button(o.orderUrl, 'View my order')}</div>`
        + small('Thank you for choosing Promise Computer Research.'),
    }),
  };
}

export type EmailPin = { pin: string; serial?: string; denomination?: string; expiry?: string };

// Sent when staff deliver an exam (scratch card) PIN or a recharge card PIN.
export function pinDeliveryEmail(o: OrderEmailData & { label: string; kind: 'exam' | 'recharge'; pins: EmailPin[]; complete: boolean; delivered: number; expected: number }) {
  const mono = `ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
  const cards = o.pins.map((x, i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 12px;background:#f8fafc;border:1px dashed ${BLUE};border-radius:16px"><tr><td style="padding:16px 18px">
      ${o.pins.length > 1 ? `<div style="font:700 12px ${FONT};color:#64748b;text-transform:uppercase;letter-spacing:.6px">${esc(o.label)} ${i + 1}</div>` : `<div style="font:700 12px ${FONT};color:#64748b;text-transform:uppercase;letter-spacing:.6px">${esc(o.label)}</div>`}
      <div style="margin-top:6px;font:800 22px ${mono};letter-spacing:1.5px;color:#0f172a;word-break:break-all">${esc(x.pin)}</div>
      ${x.serial ? `<div style="margin-top:8px;font:400 14px ${FONT};color:#475569">Serial number: <strong style="font-family:${mono};color:#0f172a">${esc(x.serial)}</strong></div>` : ''}
      ${x.denomination ? `<div style="margin-top:4px;font:400 14px ${FONT};color:#475569">Value: <strong style="color:#0f172a">${esc(naira(Number(x.denomination)) )}</strong></div>` : ''}
      ${x.expiry ? `<div style="margin-top:4px;font:400 14px ${FONT};color:#475569">Expires: <strong style="color:#0f172a">${esc(x.expiry)}</strong></div>` : ''}
    </td></tr></table>`).join('');
  const partial = !o.complete;
  const how = o.kind === 'exam'
    ? 'Use the PIN (and the serial number, if one is shown) on your exam body’s result-checking portal. Exam PINs can usually be used only a limited number of times, so keep it safe.'
    : 'To load it, use your network’s recharge option and enter the PIN. A recharge PIN can only be used once.';
  return {
    subject: partial ? `Part of your order ${o.reference} is ready` : `Your ${o.label} is ready 🎟️ (order ${o.reference})`,
    html: layout({
      siteUrl: o.siteUrl, emoji: '🎟️', heading: partial ? 'Part of your order is ready' : `Your ${o.label} is ready`,
      preheader: `Order ${o.reference}: your ${o.label} has been delivered.`,
      body: p(`Hi ${esc(first(o.name))}, ${partial ? `we’ve delivered ${o.delivered} of ${o.expected} PINs for your order. The rest will follow, and we’ll email you again.` : 'your order is complete. Your PIN is below, and it is saved on your order page too.'}`)
        + cards
        + `<div style="margin:6px 0 20px;padding:14px 16px;background:#fffbeb;border:1px solid #fde68a;border-radius:14px;font:400 14px/1.6 ${FONT};color:#78350f"><strong>Keep this email private.</strong> Anyone who has this PIN can use it. We will never ask you for your PIN by phone, chat or email.</div>`
        + p(esc(how))
        + orderCard(o, partial ? { label: 'Partly delivered', bg: '#fef3c7', fg: '#92400e' } : { label: 'Completed', bg: '#dcfce7', fg: '#166534' })
        + `<div style="text-align:center">${button(o.orderUrl, 'View my order')}</div>`,
    }),
  };
}
