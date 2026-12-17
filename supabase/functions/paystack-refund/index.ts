import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { json, options } from "../_shared/cors.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const secret = Deno.env.get("PAYSTACK_SECRET_KEY");

async function assertAdmin(request: Request) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Authentication required.");
  const { data, error } = await db.auth.getUser(token);
  if (error || data.user?.app_metadata?.role !== "admin") throw new Error("Admin access required.");
}

Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!secret) return json({ error: "Paystack secret is not configured on the server." }, 503);
  try {
    await assertAdmin(request);
    const { order_id } = await request.json();
    const { data: order, error } = await db.from("orders").select("id,order_number,paystack_reference,total_kobo,payment_method,payment_status").eq("id", order_id).single();
    if (error || !order) return json({ error: "Order not found." }, 404);
    if (order.payment_method !== "paystack" || order.payment_status !== "paid" || !order.paystack_reference) return json({ error: "Only paid Paystack orders with a reference can be refunded here." }, 409);
    const response = await fetch("https://api.paystack.co/refund", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ transaction: order.paystack_reference, amount: order.total_kobo }) });
    const result = await response.json();
    if (!response.ok || !result.status) return json({ error: result.message || "Paystack refund failed." }, 502);
    await db.from("orders").update({ payment_status: "refunded", order_status: "refunded" }).eq("id", order.id);
    await db.from("order_events").insert({ order_id: order.id, event_type: "refund_requested", metadata: { reference: order.paystack_reference, amount_kobo: order.total_kobo } });
    return json({ ok: true, payment_status: "refunded" });
  } catch (error) { console.error(error); return json({ error: error instanceof Error ? error.message : "Unable to refund payment." }, 500); }
});
