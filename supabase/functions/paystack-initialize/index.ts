import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { json, options } from "../_shared/cors.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
const siteUrl = Deno.env.get("SITE_URL") || "";

Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!secret) return json({ error: "Paystack is not configured on the server." }, 503);
  try {
    const { order_id, checkout_token } = await request.json();
    const { data: order, error } = await db.from("orders").select("id,order_number,checkout_token,customer_email,total_kobo,payment_method,payment_status").eq("id", order_id).eq("checkout_token", checkout_token).single();
    if (error || !order) return json({ error: "Order not found." }, 404);
    if (order.payment_method !== "paystack") return json({ error: "This order is not configured for Paystack." }, 400);
    if (order.payment_status === "paid") return json({ error: "Order is already paid." }, 409);
    const reference = order.paystack_reference || `${order.order_number}-${crypto.randomUUID().split("-")[0]}`;
    const response = await fetch("https://api.paystack.co/transaction/initialize", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ email: order.customer_email, amount: order.total_kobo, currency: "NGN", reference, callback_url: `${siteUrl.replace(/\/$/, "")}/order-success.html?method=paystack&reference=${encodeURIComponent(reference)}`, metadata: { order_id: order.id, order_number: order.order_number } }) });
    const result = await response.json();
    if (!response.ok || !result.status) return json({ error: result.message || "Paystack initialization failed." }, 502);
    await db.from("orders").update({ paystack_reference: reference }).eq("id", order.id);
    await db.from("order_events").insert({ order_id: order.id, event_type: "paystack_initialized", metadata: { reference } });
    return json({ authorization_url: result.data.authorization_url, access_code: result.data.access_code, reference });
  } catch (error) { console.error(error); return json({ error: error instanceof Error ? error.message : "Unable to initialize Paystack." }, 500); }
});
