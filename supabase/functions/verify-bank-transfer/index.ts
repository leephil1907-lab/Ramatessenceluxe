import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { json, options } from "../_shared/cors.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function assertAdmin(request: Request) {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Authentication required.");
  const { data, error } = await db.auth.getUser(token);
  if (error || data.user?.app_metadata?.role !== "admin") throw new Error("Admin access required.");
  return data.user;
}

Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    await assertAdmin(request);
    const { order_id } = await request.json();
    const { data: order, error } = await db.from("orders").select("id,order_number,payment_method,payment_status").eq("id", order_id).single();
    if (error || !order) return json({ error: "Order not found." }, 404);
    if (order.payment_method !== "bank_transfer") return json({ error: "This is not a bank-transfer order." }, 400);
    if (!["awaiting_verification", "pending"].includes(order.payment_status)) return json({ error: "This transfer is not awaiting verification." }, 409);
    const { error: finalizeError } = await db.rpc("finalize_paid_order", { p_order_id: order.id, p_reference: order.order_number });
    if (finalizeError) throw finalizeError;
    return json({ ok: true, payment_status: "paid" });
  } catch (error) { console.error(error); return json({ error: error instanceof Error ? error.message : "Unable to verify transfer." }, 500); }
});
