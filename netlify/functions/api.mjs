import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

export const config = { path: ["/api/*", "/img/*"] };

const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });
const S = () => getStore("tosin");
const I = () => getStore("tosin-images");
const sec = () => process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || "";
const sig = (e) => crypto.createHmac("sha256", sec()).update(String(e)).digest("hex");
const same = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const authed = (r) => {
  const [e, s] = (r.headers.get("authorization") || "").replace("Bearer ", "").split(".");
  return !!sec() && !!e && !!s && +e > Date.now() && same(s, sig(e));
};
const get = async (k, d) => (await S().get(k, { type: "json" })) ?? d;
const put = (k, v) => S().setJSON(k, v);
const DEF = { whatsapp: "", email: "", pickup: "", cur: "USD", policy: "", ship: 0, freeOver: 0 };
const digits = (s) => String(s || "").replace(/\D/g, "");
const fm = (n, c) => { try { return new Intl.NumberFormat("en", { style: "currency", currency: c }).format(n); } catch { return c + " " + Number(n).toFixed(2); } };

function orderText(o, origin) {
  return [
    `New order ${o.no}`,
    `Name: ${o.name}`,
    `Phone: ${o.phone}`,
    o.email ? `Email: ${o.email}` : null,
    `Type: ${o.method === "pickup" ? "Pickup" : "Drop-off delivery"}`,
    o.method === "pickup" ? null : `Address: ${o.addr}`,
    "",
    "Items:",
    ...o.items.map((i) => `- ${i.n} (${i.o}) x${i.q} = ${fm(i.p * i.q, o.cur)}`),
    "",
    `Subtotal: ${fm(o.sub, o.cur)}`,
    `Delivery: ${o.ship ? fm(o.ship, o.cur) : "Free"}`,
    `Total: ${fm(o.total, o.cur)}`,
    o.note ? `Note: ${o.note}` : null,
    "",
    `Track: ${origin}/track?no=${o.no}`,
  ].filter((x) => x !== null).join("\n");
}

export default async (req) => {
  try {
    const u = new URL(req.url), p = u.pathname, m = req.method;

    if (p.startsWith("/img/")) {
      const r = await I().getWithMetadata(p.slice(5), { type: "arrayBuffer" });
      if (!r) return new Response("Not found", { status: 404 });
      return new Response(r.data, { headers: { "content-type": r.metadata?.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
    }

    if (p === "/api/products") return J(await get("products", []));
    if (p === "/api/settings") return J({ ...DEF, ...(await get("settings", {})) });

    if (p === "/api/order" && m === "POST") {
      const b = await req.json();
      const prods = await get("products", []);
      const st = { ...DEF, ...(await get("settings", {})) };
      if (!digits(st.whatsapp)) return J({ error: "The store is not accepting orders yet. Please try again later." }, 503);
      const name = String(b.name || "").trim().slice(0, 80), phone = digits(b.phone);
      const method = b.method === "pickup" ? "pickup" : "delivery";
      const addr = String(b.addr || "").trim().slice(0, 300);
      if (!name || phone.length < 7) return J({ error: "Enter your name and a valid WhatsApp number with country code." }, 400);
      if (method === "delivery" && addr.length < 5) return J({ error: "Enter your delivery address." }, 400);
      let sub = 0; const items = [];
      for (const it of b.items || []) {
        const pr = prods.find((x) => x.id === it.id);
        const o = pr && pr.opts.find((x) => x.l === it.o);
        const q = Math.min(20, Math.max(1, parseInt(it.q) || 1));
        if (!pr || !o || pr.out) return J({ error: `${pr ? pr.name : "An item"} is no longer available.` }, 400);
        items.push({ n: pr.name, o: o.l, q, p: o.p }); sub += o.p * q;
      }
      if (!items.length) return J({ error: "Your cart is empty." }, 400);
      const ship = method === "pickup" ? 0 : st.freeOver > 0 && sub >= st.freeOver ? 0 : Number(st.ship) || 0;
      const o = {
        id: crypto.randomUUID(), no: "TE-" + crypto.randomBytes(3).toString("hex").toUpperCase(), at: Date.now(), status: "pending",
        name, phone, email: String(b.email || "").trim().slice(0, 120), method, addr: method === "pickup" ? "" : addr,
        note: String(b.note || "").trim().slice(0, 300), items, sub, ship, total: sub + ship, cur: st.cur || "USD",
      };
      const orders = await get("orders", []); orders.unshift(o); await put("orders", orders);
      return J({ no: o.no, wa: digits(st.whatsapp), text: orderText(o, u.origin) });
    }

    if (p === "/api/track") {
      const no = (u.searchParams.get("no") || "").trim().toUpperCase(), ph = digits(u.searchParams.get("phone"));
      const o = (await get("orders", [])).find((x) => x.no === no);
      if (!o || ph.length < 7 || o.phone.slice(-9) !== ph.slice(-9)) return J({ error: "We could not find an order with those details." }, 404);
      const st = { ...DEF, ...(await get("settings", {})) };
      const { id, ...pub } = o;
      return J({ ...pub, pickupAddr: st.pickup });
    }

    if (p === "/api/admin/login" && m === "POST") {
      const { password } = await req.json();
      if (!process.env.ADMIN_PASSWORD || !same(password || "", process.env.ADMIN_PASSWORD)) return J({ error: "Incorrect password" }, 401);
      const e = Date.now() + 432e5;
      return J({ token: e + "." + sig(e) });
    }

    if (p.startsWith("/api/admin/")) {
      if (!authed(req)) return J({ error: "Unauthorized" }, 401);
      const a = p.slice(11);
      if (a === "orders") return J(await get("orders", []));
      const b = m === "POST" ? await req.json() : {};
      if (a === "order" || a === "approve") {
        const o = await get("orders", []); const x = o.find((i) => i.id === b.id);
        if (!x) return J({ error: "Order not found" }, 404);
        if (a === "order") x.status = b.status;
        else {
          x.status = x.status === "pending" ? "approved" : x.status;
          x.appr = { dur: String(b.dur || "").slice(0, 80), date: String(b.date || "").slice(0, 10), time: String(b.time || "").slice(0, 5), note: String(b.note || "").slice(0, 300), at: Date.now() };
        }
        await put("orders", o); return J(x);
      }
      if (a === "product") {
        const n = b.product, pr = await get("products", []);
        n.id = n.id || crypto.randomUUID().slice(0, 8);
        n.opts = (n.opts || []).map((o) => ({ l: String(o.l), p: Number(o.p) })).filter((o) => o.l && o.p > 0);
        if (!n.name || !n.opts.length) return J({ error: "Name and at least one option are required." }, 400);
        const i = pr.findIndex((x) => x.id === n.id);
        if (i < 0) pr.unshift(n); else pr[i] = n;
        await put("products", pr); return J(n);
      }
      if (a === "delete") { await put("products", (await get("products", [])).filter((x) => x.id !== b.id)); return J({ ok: 1 }); }
      if (a === "image") {
        const k = crypto.randomUUID();
        await I().set(k, new Uint8Array(Buffer.from(b.data, "base64")).buffer, { metadata: { type: b.type || "image/jpeg" } });
        return J({ key: k });
      }
      if (a === "settings") {
        await put("settings", { whatsapp: digits(b.whatsapp), email: String(b.email || ""), pickup: String(b.pickup || ""), cur: (String(b.cur || "USD").replace(/[^a-z]/gi, "").toUpperCase().slice(0, 3)) || "USD", policy: String(b.policy || ""), ship: Number(b.ship) || 0, freeOver: Number(b.freeOver) || 0 });
        return J({ ok: 1 });
      }
    }
    return J({ error: "Not found" }, 404);
  } catch (e) {
    return J({ error: "Server error" }, 500);
  }
};
