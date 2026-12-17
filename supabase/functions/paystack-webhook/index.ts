import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { corsHeaders, json, options } from "../_shared/cors.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const secret = Deno.env.get("PAYSTACK_SECRET_KEY")!;

async function signature(payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const result = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(result)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const raw = await request.text();
    const supplied = request.headers.get("x-paystack-signature") || "";
    const expected = await signature(raw);
    let mismatch = supplied.length === expected.length ? 0 : 1;
    if (!mismatch) for (let i = 0; i < expected.length; i++) mismatch |= supplied.charCodeAt(i) ^ expected.charCodeAt(i);
    if (!supplied || mismatch !== 0) return new Response("Invalid signature", { status: 401, headers: corsHeaders });
    const event = JSON.parse(raw);
    if (event.event === "charge.success") {
      const data = event.data || {};
      const orderId = data.metadata?.order_id;
      const lookup = orderId ? await db.from("orders").select("id,total_kobo,customer_email").eq("id", orderId).single() : await db.from("orders").select("id,total_kobo,customer_email").eq("paystack_reference", data.reference).single();
      if (lookup.data) {
        if (Number(data.amount) !== Number(lookup.data.total_kobo) || data.currency !== "NGN") return new Response("Payment mismatch", { status: 409, headers: corsHeaders });
        const { error } = await db.rpc("finalize_paid_order", { p_order_id: lookup.data.id, p_reference: data.reference });
        if (error) throw error;
      }
    }
    return new Response("ok", { status: 200, headers: corsHeaders });
  } catch (error) { console.error(error); return new Response("Webhook error", { status: 500, headers: corsHeaders }); }
});
