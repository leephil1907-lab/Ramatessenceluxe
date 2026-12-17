import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { json, options } from "../_shared/cors.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const secret = Deno.env.get("PAYSTACK_SECRET_KEY");

Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!secret) return json({ error: "Paystack is not configured on the server." }, 503);
  try {
    const { reference } = await request.json();
    if (!reference) return json({ error: "Reference is required." }, 400);
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } });
    const result = await response.json();
    if (!response.ok || !result.status || result.data?.status !== "success") return json({ error: result.message || "Payment has not been verified." }, 402);
    const metadataOrderId = result.data?.metadata?.order_id;
    const lookup = metadataOrderId ? await db.from("orders").select("id,total_kobo,customer_email,payment_status").eq("id", metadataOrderId).single() : await db.from("orders").select("id,total_kobo,customer_email,payment_status").eq("paystack_reference", reference).single();
    const order = lookup.data;
    if (lookup.error || !order) return json({ error: "Order for this payment was not found." }, 404);
    if (Number(result.data.amount) !== Number(order.total_kobo) || result.data.currency !== "NGN" || result.data.customer?.email?.toLowerCase() !== order.customer_email.toLowerCase()) return json({ error: "Payment verification details do not match the order." }, 409);
    const { error: finalizeError } = await db.rpc("finalize_paid_order", { p_order_id: order.id, p_reference: reference });
    if (finalizeError) throw finalizeError;
    return json({ ok: true, order_id: order.id, payment_status: "paid" });
  } catch (error) { console.error(error); return json({ error: error instanceof Error ? error.message : "Unable to verify payment." }, 500); }
});
