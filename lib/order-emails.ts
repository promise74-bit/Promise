import { createAdminClient } from '@/lib/supabase/admin';
import { getSiteUrl, sendEmail } from '@/lib/brevo';
import { planTypeLabel } from '@/lib/data-plans';
import {
  orderCompletedEmail, orderProcessingEmail, orderReceivedEmail, paymentConfirmedEmail, pinDeliveryEmail,
  type EmailPin, type ProcessingFlavor,
} from '@/lib/email-templates';

export type OrderEmailKind = 'received' | 'paid' | 'completed' | 'pins';
export type OrderEmailOptions = { note?: string; pins?: EmailPin[]; complete?: boolean; delivered?: number; expected?: number };

// Services WoodPay fulfils instantly. Everything else (JAMB, WAEC/NECO/NABTEB PINs, recharge card PINs,
// school, documents, property ...) is done by our team, so customers get a "we're processing it" email.
const INSTANT_SLUGS = new Set([
  'airtime-recharge', 'data-subscription', 'dstv-subscription', 'gotv-subscription', 'startimes-subscription', 'electricity-bill', 'internet-subscription',
]);
export const isManualService = (slug?: string | null) => !INSTANT_SLUGS.has(String(slug || ''));

function flavorFor(slug?: string | null, category?: string | null): ProcessingFlavor {
  if (slug === 'exam-pins') return 'exam';
  if (slug === 'data-pins') return 'pins';
  if (String(category || '').trim().toUpperCase() === 'JAMB') return 'jamb';
  return 'manual';
}

// Never throws: an email problem must not break order creation, payment handling or admin actions.
// Resolves true only when an email was actually handed to Brevo.
export async function sendOrderEmail(orderId: string, kind: OrderEmailKind, request?: Request, opts: OrderEmailOptions = {}): Promise<boolean> {
  try {
    if (!process.env.BREVO_API_KEY) return false;
    const admin = createAdminClient();
    const { data: order } = await admin.from('orders')
      .select('reference,amount,status,customer_id,service_id,created_at,form_data').eq('id', orderId).maybeSingle();
    if (!order?.customer_id) return false;

    const [{ data: service }, { data: profile }, userRes] = await Promise.all([
      admin.from('services').select('title,slug,category').eq('id', order.service_id).maybeSingle(),
      admin.from('profiles').select('full_name').eq('id', order.customer_id).maybeSingle(),
      admin.auth.admin.getUserById(order.customer_id),
    ]);
    const to = userRes.data?.user?.email;
    if (!to) return false;
    // PINs are usually delivered instantly, and that email is sent first. Don't follow it with "we're preparing your PIN".
    if (kind === 'paid' && ['exam-pins', 'data-pins'].includes(String(service?.slug)) && order.status === 'completed') return false;

    const siteUrl = getSiteUrl(request);
    const fd = (order.form_data || {}) as Record<string, any>;
    const extras: [string, string][] = [];
    if (fd.plan_name) extras.push(['Plan', String(fd.plan_name)]);
    if (fd.plan_type) extras.push(['Plan type', planTypeLabel(String(fd.plan_type))]);
    if (fd.plan_validity) extras.push(['Validity', String(fd.plan_validity)]);
    if (fd.network) extras.push(['Network', String(fd.network).toUpperCase()]);
    if (fd.phone_number) extras.push(['Phone', String(fd.phone_number)]);
    if (service?.slug === 'exam-pins' && fd.exam_type) extras.push(['Exam', String(fd.exam_type).toUpperCase()]);
    if (Number(fd.quantity) > 1) extras.push(['Quantity', String(fd.quantity)]);

    const data = {
      name: profile?.full_name, reference: order.reference, service: service?.title || 'Service request',
      amount: Number(order.amount || 0), siteUrl, extras,
      date: new Date(order.created_at || Date.now()).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }),
      orderUrl: `${siteUrl}/dashboard/orders/${orderId}`,
    };

    let mail: { subject: string; html: string };
    if (kind === 'received') mail = orderReceivedEmail(data);
    else if (kind === 'paid') {
      // Manual or slow services: say plainly that our team is working on it. Instant ones: plain payment confirmation.
      mail = isManualService(service?.slug) ? orderProcessingEmail({ ...data, flavor: flavorFor(service?.slug, service?.category) }) : paymentConfirmedEmail(data);
    } else if (kind === 'completed') mail = orderCompletedEmail({ ...data, note: opts.note });
    else {
      if (!opts.pins?.length || !['exam-pins', 'data-pins'].includes(String(service?.slug))) return false;
      const exam = service?.slug === 'exam-pins';
      mail = pinDeliveryEmail({
        ...data, kind: exam ? 'exam' : 'recharge', label: exam ? 'exam PIN' : 'recharge card PIN',
        pins: opts.pins, complete: opts.complete !== false, delivered: opts.delivered ?? opts.pins.length, expected: opts.expected ?? opts.pins.length,
      });
    }
    await sendEmail({ to, toName: profile?.full_name || undefined, ...mail, kind: 'order-' + kind, userId: order.customer_id });
    return true;
  } catch (error) {
    console.error('Order email failed:', error instanceof Error ? error.message : error);
    return false;
  }
}
