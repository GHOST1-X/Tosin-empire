const $ = (i) => document.getElementById(i);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let P = [], ST = {}, cart = [], cur = null, opt = null, qty = 1;
try { cart = JSON.parse(localStorage.getItem("te-cart") || "[]"); } catch {}
const save = () => { try { localStorage.setItem("te-cart", JSON.stringify(cart)); } catch {} };
const money = (n) => { try { return new Intl.NumberFormat(undefined, { style: "currency", currency: (ST.cur || "USD").toUpperCase() }).format(n); } catch { return (ST.cur || "") + " " + Number(n).toFixed(2); } };
const find = (id) => P.find((p) => p.id === id);
const low = (p) => Math.min(...p.opts.map((o) => o.p));
const imgTag = (p, lazy) => (p.img ? `<img src="/img/${esc(p.img)}" alt="${esc(p.name)}"${lazy ? ' loading="lazy"' : ""}>` : "");

function card(p) {
  return `<button class="card" data-id="${esc(p.id)}"><div class="img">${imgTag(p, 1)}${p.out ? '<span class="tag">Sold out</span>' : ""}</div><div class="meta"><h3>${esc(p.name)}</h3><p>${esc([p.texture, p.type].filter(Boolean).join(" · "))}</p><div class="price">From ${money(low(p))}</div></div></button>`;
}
function fill(id, label, vals) {
  $(id).innerHTML = `<option value="">${label}</option>` + [...new Set(vals.filter(Boolean))].map((v) => `<option>${esc(v)}</option>`).join("");
}
function render() {
  const t = $("fT").value, k = $("fK").value, s = $("fS").value;
  const r = P.filter((p) => (!t || p.texture === t) && (!k || p.type === k));
  if (s) r.sort((a, b) => (s === "a" ? low(a) - low(b) : low(b) - low(a)));
  $("grid").innerHTML = r.map(card).join("");
  $("soon").hidden = P.length > 0;
  $("tools").hidden = !P.length;
  $("none").hidden = !P.length || r.length > 0;
}
["fT", "fK", "fS"].forEach((i) => ($(i).onchange = render));

$("grid").addEventListener("click", (e) => {
  const c = e.target.closest(".card"); if (!c) return;
  cur = find(c.dataset.id); opt = cur.opts[0].l; qty = 1; drawP(); $("pd").showModal();
});
function drawP() {
  const p = cur, o = p.opts.find((x) => x.l === opt);
  $("pdb").innerHTML = `<div class="img">${imgTag(p)}</div><div class="info"><h2>${esc(p.name)}</h2><p>${esc([p.texture, p.type].filter(Boolean).join(" · "))}</p><p>${esc(p.desc)}</p>
<label>Option</label><div class="opts">${p.opts.map((x) => `<button type="button" data-o="${esc(x.l)}" aria-pressed="${x.l === opt}">${esc(x.l)}</button>`).join("")}</div>
<div class="price" style="font-size:1.4rem;margin:18px 0 4px">${money(o.p)}</div>
<label>Quantity</label><div class="qty"><button type="button" data-q="-1" aria-label="Decrease">−</button><span>${qty}</span><button type="button" data-q="1" aria-label="Increase">+</button></div>
<p style="margin-top:20px">${p.out ? '<button class="btn" disabled>Sold out</button>' : '<button class="btn" type="button" id="add">Add to cart</button>'}</p></div>`;
}
$("pdb").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.o) { opt = b.dataset.o; drawP(); }
  else if (b.dataset.q) { qty = Math.max(1, Math.min(9, qty + +b.dataset.q)); drawP(); }
  else if (b.id === "add") {
    const f = cart.find((x) => x.id === cur.id && x.o === opt);
    if (f) f.q = Math.min(20, f.q + qty); else cart.push({ id: cur.id, o: opt, q: qty });
    $("pd").close(); upd(); $("drawer").classList.add("open");
  }
});
$("pdx").onclick = () => $("pd").close();
$("pd").addEventListener("click", (e) => { if (e.target === $("pd")) $("pd").close(); });

function upd() {
  const rows = cart.map((x) => { const p = find(x.id), o = p && p.opts.find((z) => z.l === x.o); return p && o && !p.out ? { p, o, q: x.q } : null; }).filter(Boolean);
  if (P.length) cart = rows.map((r) => ({ id: r.p.id, o: r.o.l, q: r.q }));
  save();
  $("cc").textContent = (P.length ? rows : cart).reduce((s, r) => s + r.q, 0);
  $("dl").innerHTML = rows.length ? rows.map((r, i) => `<div class="line"><div class="th">${imgTag(r.p)}</div><div><b>${esc(r.p.name)}</b><br><small>${esc(r.o.l)} · ${money(r.o.p)}</small><div class="qty"><button data-i="${i}" data-d="-1" aria-label="Decrease">−</button><span>${r.q}</span><button data-i="${i}" data-d="1" aria-label="Increase">+</button></div></div><div class="end"><b>${money(r.o.p * r.q)}</b><button class="link" data-i="${i}" data-d="x">Remove</button></div></div>`).join("") : '<p class="empty">Your cart is empty.</p>';
  const sub = rows.reduce((s, r) => s + r.o.p * r.q, 0);
  $("df").hidden = !rows.length;
  $("sub").textContent = money(sub);
  $("shipnote").textContent = ST.freeOver > 0 ? (sub >= ST.freeOver ? "Free shipping applied." : `Free shipping on orders over ${money(ST.freeOver)}.`) : ST.ship > 0 ? `Shipping: ${money(ST.ship)}.` : "";
}
$("dl").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const i = +b.dataset.i, d = b.dataset.d;
  if (d === "x") cart.splice(i, 1); else { cart[i].q += +d; if (cart[i].q < 1) cart.splice(i, 1); }
  upd();
});
$("openCart").onclick = () => $("drawer").classList.add("open");
$("closeCart").onclick = () => $("drawer").classList.remove("open");
const rowsOf = () => cart.map((x) => { const p = find(x.id), o = p && p.opts.find((z) => z.l === x.o); return p && o && !p.out ? { p, o, q: x.q } : null; }).filter(Boolean);
const method = () => document.querySelector('input[name="dm"]:checked').value;
function odSum() {
  const rows = rowsOf(), sub = rows.reduce((s, r) => s + r.o.p * r.q, 0), m = method();
  const sh = m === "pickup" ? 0 : ST.freeOver > 0 && sub >= ST.freeOver ? 0 : +ST.ship || 0;
  $("osum").innerHTML = rows.map((r) => `<div class="row" style="font-weight:400"><span>${esc(r.p.name)} (${esc(r.o.l)}) × ${r.q}</span><span>${money(r.o.p * r.q)}</span></div>`).join("") + `<div class="row"><span>${m === "pickup" ? "Pickup" : "Delivery"}</span><span>${sh ? money(sh) : "Free"}</span></div><div class="row"><span>Total</span><span>${money(sub + sh)}</span></div>`;
  $("oaddr").hidden = m === "pickup"; $("opick").hidden = m !== "pickup";
  $("opick").textContent = ST.pickup ? "Pickup location: " + ST.pickup : "We will confirm the pickup location on WhatsApp.";
}
$("co").onclick = () => { $("drawer").classList.remove("open"); $("oerr").textContent = ""; odSum(); $("od").showModal(); };
document.querySelectorAll('input[name="dm"]').forEach((r) => (r.onchange = odSum));
$("odx").onclick = () => $("od").close();
$("of").onsubmit = async (e) => {
  e.preventDefault();
  const b = $("place"); b.disabled = true; $("oerr").textContent = "";
  try {
    const r = await fetch("/api/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: cart, name: $("on").value, phone: $("op").value, email: $("oe").value, method: method(), addr: $("oa").value, note: $("onote").value }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Your order could not be placed.");
    try { localStorage.setItem("te-last", JSON.stringify({ no: d.no, phone: $("op").value })); } catch {}
    cart = []; save(); upd(); $("od").close();
    const link = `https://wa.me/${d.wa}?text=${encodeURIComponent(d.text)}`;
    $("okmsg").textContent = `Your order ${d.no} has been placed. Send it to our WhatsApp to confirm payment and delivery.`;
    $("okwa").href = link; $("oktr").href = "/track?no=" + d.no; $("ok").showModal();
    location.href = link;
  } catch (er) { $("oerr").textContent = er.message || "Your order could not be placed. Please try again."; }
  b.disabled = false;
};
$("okx").onclick = () => $("ok").close();

async function init() {
  $("yr").textContent = new Date().getFullYear();
  try {
    [P, ST] = await Promise.all([fetch("/api/products").then((r) => r.json()), fetch("/api/settings").then((r) => r.json())]);
    if (!Array.isArray(P)) P = [];
  } catch { P = []; }
  fill("fT", "All textures", P.map((p) => p.texture)); fill("fK", "All types", P.map((p) => p.type));
  $("contact").textContent = [ST.email, ST.whatsapp ? "WhatsApp: +" + ST.whatsapp : ""].filter(Boolean).join(" · ");
  $("policy").textContent = ST.policy || "";
  render(); upd();
}
init();
