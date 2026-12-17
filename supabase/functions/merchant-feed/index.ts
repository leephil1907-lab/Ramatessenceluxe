import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.8";
import { corsHeaders } from "../_shared/cors.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const xml = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

Deno.serve(async (request) => {
  if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  try {
    const { data: products, error } = await db.from("products").select("id,slug,name,brand,category,description,price_kobo,currency,image_url,stock_qty,active,seo_title").eq("active", true);
    if (error) throw error;
    const base = (Deno.env.get("SITE_URL") || new URL(request.url).origin).replace(/\/$/, "");
    const items = (products || []).map(product => `<item><g:id>${xml(product.id)}</g:id><g:title>${xml(product.seo_title || product.name)}</g:title><g:description>${xml(product.description)}</g:description><g:link>${xml(`${base}/product.html?id=${encodeURIComponent(product.slug)}`)}</g:link><g:image_link>${xml(product.image_url)}</g:image_link><g:availability>${Number(product.stock_qty) > 0 ? "in stock" : "out of stock"}</g:availability><g:price>${(Number(product.price_kobo) / 100).toFixed(2)} NGN</g:price><g:condition>new</g:condition><g:brand>${xml(product.brand)}</g:brand><g:product_type>${xml(product.category)}</g:product_type></item>`).join("");
    const feed = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Ramat Essence Luxe</title><link>${xml(base)}</link><description>Original branded perfumes from Ramat Essence Luxe.</description>${items}</channel></rss>`;
    return new Response(feed, { headers: { ...corsHeaders, "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  } catch (error) { console.error(error); return new Response("Feed unavailable", { status: 500, headers: { ...corsHeaders, "Content-Type": "text/plain" } }); }
});
