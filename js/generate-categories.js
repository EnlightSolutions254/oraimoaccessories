/* =========================================================
   generate-categories.js
   ---------------------------------------------------------
   Writes one static page per category (e.g. oraimo-earbuds.html) from
   shop.html + products-data.js, with its own title, heading, intro,
   products and structured data, so each category can rank in search.

   Run from the js/ folder after editing products or shop.html:
     node generate-categories.js

   A new category needs a `slug` in products-data.js and an intro below.
   ========================================================= */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SITE_ROOT = path.join(__dirname, "..");
const sandbox = { document: { addEventListener() {} }, URLSearchParams };
vm.createContext(sandbox);
["config.js", "icons.js", "products-data.js", "app.js"].forEach((f) =>
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), sandbox, { filename: f })
);
const { CONFIG, DATA, productCard, productPhotoPath, categoryUrl, fmtKES } = vm.runInContext(
  "({CONFIG:ORAIMO_CONFIG, DATA:ORAIMO_DATA, productCard, productPhotoPath, categoryUrl, fmtKES})", sandbox);

const INTROS = {
  powerbanks: "Power banks from 10,000mAh for your pocket to 50,000mAh for several days away from a socket. Choose built-in cables, a digital display, magnetic wireless charging or fast charging up to 85W.",
  smartwatches: "Oraimo smart watches with touch displays, AI watch faces and long battery life. Several models also track heart rate and blood oxygen.",
  earbuds: "Oraimo wireless earbuds for music, calls and commuting. Pick a simple everyday pair, or go for Active Noise Cancellation to block out the noise around you.",
  openear: "Open-ear earbuds let you hear traffic and people around you while you listen. They have a secure fit that suits workouts, commutes and long calls.",
  headphones: "Over-ear Oraimo BoomPop headphones with long battery life. BoomPop Lite plays for up to 65 hours, and BoomPop Pro adds Active Noise Cancellation with up to 82 hours.",
  neckbands: "Oraimo wireless neckbands that stay around your neck between calls. Necklace Lite plays for 30 hours, and Necklace 5 adds Active Noise Cancellation and vibration alerts.",
  earphones: "Affordable wired Oraimo earphones, charging cables and plugs, including Type-C and Lightning options.",
  chargers: "Oraimo wall chargers from a compact 10W plug to a 130W charger for laptops. The GaN models give fast charging in a small size.",
  carchargers: "Charge on the road with an Oraimo dual USB car charger that delivers up to 15.5W.",
  powerstations: "Backup power for your devices from Oraimo, with 15W Type-C charging.",
  datacables: "Oraimo charging and data cables, including USB-C to USB-C, a 3-in-1 cable, braided 100W cables and one with a live power display.",
  speakers: "Portable Oraimo Bluetooth speakers. SpaceBox Active suits a room, and Boom Speaker is built for parties and outdoor hangouts.",
  mifi: "Get online anywhere with an Oraimo MiFi. It supports all networks, reaches speeds of up to 150Mbps and has a 2920mAh battery.",
  grooming: "Oraimo trimmers, hair clippers, a portable shaver and a sonic electric toothbrush for grooming at home.",
  lifestyle: "Useful Oraimo products for home and travel, including a thermos cup, emergency lights, a garment steamer and a steam iron.",
  homeappliances: "Oraimo home appliances, including the CyberVac cordless stick vacuum with a 500W motor and electric brush.",
};
const HEADINGS = { grooming: "Grooming Products", lifestyle: "Lifestyle Products" };

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TEMPLATE = fs.readFileSync(path.join(SITE_ROOT, "shop.html"), "utf8");
function swap(html, from, to) {
  if (!(from instanceof RegExp ? from.test(html) : html.includes(from))) throw new Error("shop.html changed, can't find: " + from);
  return html.replace(from, () => to);
}

DATA.categories.forEach((cat) => {
  const intro = INTROS[cat.key];
  if (!intro || !cat.slug) throw new Error("Add a slug and an intro for category: " + cat.key);
  // Same order as the "Popular" sort that the page uses when it loads.
  const products = DATA.products.filter((p) => p.category === cat.key)
    .sort((a, b) => (b.popular === true) - (a.popular === true));
  const heading = "Oraimo " + (HEADINGS[cat.key] || cat.name);
  const from = fmtKES(Math.min(...products.map((p) => p.price)));
  const url = CONFIG.domain + "/" + categoryUrl(cat.key);
  const title = `${heading} in Nairobi, Kenya — from ${from}`;
  const desc = `${intro.split(". ")[0].replace(/\.$/, "")}. Prices from ${from}. Order on WhatsApp from our Mfangano Street shop.`;

  let html = TEMPLATE;
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  html = swap(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  html = swap(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  html = swap(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  ['property="og:', 'name="twitter:'].forEach((p) => {
    html = swap(html, new RegExp(`<meta ${p}title" content="[^"]*">`), `<meta ${p}title" content="${esc(title)}">`);
    html = swap(html, new RegExp(`<meta ${p}description" content="[^"]*">`), `<meta ${p}description" content="${esc(desc)}">`);
  });

  const breadcrumb = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [["Home", "/home"], ["Shop", "/shop"], [cat.name, "/" + categoryUrl(cat.key)]]
      .map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: CONFIG.domain + u })),
  };
  const itemList = {
    "@context": "https://schema.org", "@type": "ItemList", name: heading,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem", position: i + 1, url: CONFIG.domain + "/product-" + p.slug, name: p.name,
    })),
  };
  html = swap(html, "</head>", [breadcrumb, itemList].map((d) => `<script type="application/ld+json">${JSON.stringify(d)}</script>`).join("\n") + "\n</head>");

  html = swap(html, /<body/, `<body data-category="${cat.key}"`);
  html = swap(html, /<h1 class="sr-only">[^<]*<\/h1>\s*/, "");
  html = swap(html, /<!-- intro -->[\s\S]*?<!-- \/intro -->/,
    `<div class="breadcrumbs"><a href="home">Home</a> / <a href="shop">Shop</a> / <span>${esc(cat.name)}</span></div>
  <h1 class="category-title">${esc(heading)}</h1>
  <p class="category-intro">${esc(intro)}</p>`);
  html = swap(html, /(<span class="results-count" id="results-count">)[^<]*/,
    `<span class="results-count" id="results-count">${products.length} product${products.length === 1 ? "" : "s"}`);
  html = swap(html, /<div class="product-grid" id="shop-grid">[\s\S]*?<\/div>\s*<div class="pagination"/,
    `<div class="product-grid" id="shop-grid">${products.slice(0, 12).map(productCard).join("")}\n      </div>\n      <div class="pagination"`);
  fs.writeFileSync(path.join(SITE_ROOT, categoryUrl(cat.key) + ".html"), html);
});
console.log(`Generated ${DATA.categories.length} category pages`);
