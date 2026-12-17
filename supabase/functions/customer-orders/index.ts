import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { json, options } from "../_shared/cors.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Authentication required." }, 401);
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user?.email) return json({ error: "Authentication required." }, 401);
    const orders = await db.from("orders").select("id,order_number,total_kobo,currency,payment_method,payment_status,order_status,delivery_zone,created_at,order_items(product_name,product_brand,product_size_ml,unit_price_kobo,quantity,line_total_kobo)").eq("customer_email", data.user.email.toLowerCase()).order("created_at", { ascending: false });
    if (orders.error) throw orders.error;
    return json({ orders: orders.data || [] });
  } catch (error) { console.error(error); return json({ error: error instanceof Error ? error.message : "Unable to load order history." }, 500); }
});
