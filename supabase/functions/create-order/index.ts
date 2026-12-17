import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { json, options } from "../_shared/cors.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(url, serviceKey);

function orderNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  const random = crypto.randomUUID().split("-")[0].toUpperCase();
  return `REL-${date}-${random}`;
}

Deno.serve(async (request) => {
  const preflight = options(request); if (preflight) return preflight;
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await request.json();
    const customer = body.customer || {};
    const items = Array.isArray(body.items) ? body.items : [];
    if (!customer.name || !customer.email || !customer.phone || !body.address || !body.delivery_zone || !items.length) return json({ error: "Customer, address, delivery area and items are required." }, 400);
    if (!["paystack", "bank_transfer"].includes(body.payment_method)) return json({ error: "Choose a supported payment method." }, 400);

    const ids = items.map((item: { product_id: string }) => item.product_id).filter(Boolean);
    const { data: products, error: productError } = await db.from("products").select("id,sku,name,brand,size_ml,price_kobo,stock_qty,active").in("id", ids).eq("active", true);
    if (productError) throw productError;
    if (!products || products.length !== ids.length) return json({ error: "One or more products are unavailable." }, 409);

    const settingsResult = await db.from("store_settings").select("value").eq("key", "delivery").eq("is_public", true).maybeSingle();
    if (settingsResult.error) throw settingsResult.error;
    const zones = Array.isArray(settingsResult.data?.value?.zones) ? settingsResult.data.value.zones : [];
    const zone = zones.find((entry: { name: string }) => entry.name === body.delivery_zone);
    if (!zone) return json({ error: "That delivery area is not currently supported." }, 400);

    let subtotal = 0;
    const lineItems = [];
    for (const requested of items) {
      const product = products.find((entry: { id: string }) => entry.id === requested.product_id);
      const quantity = Math.max(1, Math.floor(Number(requested.quantity || 1)));
      if (!product || quantity > product.stock_qty) return json({ error: `${product?.name || "A product"} does not have enough stock.` }, 409);
      const lineTotal = product.price_kobo * quantity;
      subtotal += lineTotal;
      lineItems.push({ product_id: product.id, product_name: product.name, product_brand: product.brand, product_sku: product.sku, product_size_ml: product.size_ml, unit_price_kobo: product.price_kobo, quantity, line_total_kobo: lineTotal });
    }
    const deliveryFee = Number(zone.fee_kobo || 0);
    const total = subtotal + deliveryFee;
    const reference = orderNumber();
    const checkoutToken = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const { data: order, error: orderError } = await db.from("orders").insert({ order_number: reference, checkout_token: checkoutToken, customer_name: String(customer.name).trim(), customer_email: String(customer.email).trim().toLowerCase(), customer_phone: String(customer.phone).trim(), delivery_zone: zone.name, delivery_address: String(body.address).trim(), customer_note: body.notes ? String(body.notes).trim() : null, subtotal_kobo: subtotal, delivery_fee_kobo: deliveryFee, total_kobo: total, payment_method: body.payment_method }).select("id,order_number,checkout_token,total_kobo,payment_method,payment_status,order_status").single();
    if (orderError) throw orderError;
    const { error: itemError } = await db.from("order_items").insert(lineItems.map(item => ({ ...item, order_id: order.id })));
    if (itemError) throw itemError;
    await db.from("order_events").insert({ order_id: order.id, event_type: "order_created", note: "Order created from storefront", metadata: { payment_method: body.payment_method } });
    return json({ ...order, delivery_fee_kobo: deliveryFee, subtotal_kobo: subtotal, total_kobo: total });
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : "Unable to create order." }, 500);
  }
});
