import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { json, options } from "../_shared/cors.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await request.json();
    const { order_id, checkout_token, file_name, mime_type, content_base64 } = body;
    if (!order_id || !checkout_token || !file_name || !content_base64) return json({ error: "Order, checkout token and evidence file are required." }, 400);
    if (String(content_base64).length > 7000000) return json({ error: "Evidence file is too large." }, 413);
    const { data: order, error: orderError } = await db.from("orders").select("id,order_number,payment_method,payment_status").eq("id", order_id).eq("checkout_token", checkout_token).single();
    if (orderError || !order) return json({ error: "Order not found." }, 404);
    if (order.payment_method !== "bank_transfer") return json({ error: "This order is not a bank-transfer order." }, 400);
    if (order.payment_status === "paid") return json({ error: "This order is already marked paid." }, 409);
    const extension = String(file_name).split(".").pop()?.replace(/[^a-z0-9]/gi, "") || "file";
    const path = `${order.order_number}/${crypto.randomUUID()}.${extension}`;
    const bytes = Uint8Array.from(atob(content_base64), character => character.charCodeAt(0));
    const upload = await db.storage.from("bank-evidence").upload(path, bytes, { contentType: mime_type || "application/octet-stream", upsert: false });
    if (upload.error) throw upload.error;
    const { error: updateError } = await db.from("orders").update({ bank_transfer_evidence_path: path, payment_status: "awaiting_verification" }).eq("id", order.id);
    if (updateError) throw updateError;
    await db.from("order_events").insert({ order_id: order.id, event_type: "bank_evidence_submitted", metadata: { path, file_name } });
    return json({ ok: true, payment_status: "awaiting_verification" });
  } catch (error) { console.error(error); return json({ error: error instanceof Error ? error.message : "Unable to submit transfer evidence." }, 500); }
});
