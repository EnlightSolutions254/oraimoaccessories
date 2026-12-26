/* =========================================================
   generate-products.js
   ---------------------------------------------------------
   Generates one real, static HTML file per product (e.g.
   product-boom-speaker.html) from product.html + products-data.js,
   so Google (and anyone viewing "page source") sees the actual
   product name, price, description and specs immediately —
   instead of an empty template that only fills in via JavaScript.

   WHY THIS EXISTS:
   Google Search Console showed 71 product pages stuck as
   "Discovered - currently not indexed" because product.html is a
   single shared template — the real content only appears after
   JavaScript runs. This script pre-renders that content into each
   product's own file, while leaving all interactive behaviour
   (cart, gallery, tabs, related products, wishlist) exactly as-is,
   powered by the same app.js/config.js/products-data.js.

   HOW TO USE:
   1. From the js/ folder, run:  node generate-products.js
   2. It writes product-<slug>.html files straight into the repo root
      (one level up from js/, alongside product.html, shop.html, etc).
   3. Re-run any time you add/edit products in products-data.js, then
      git add / commit / push as usual.

   No products-data.js edits are needed — this script only reads
   that file, it never writes to it.
   ========================================================= */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = __dirname;                    // .../js  (config.js, icons.js, products-data.js live here)
const SITE_ROOT = path.join(ROOT, "..");   // repo root (product.html and all generated pages live here)
const OUT_DIR = SITE_ROOT;

/* ---------- 1. Load ORAIMO_CONFIG, ICONS/icon(), ORAIMO_DATA ---------- */
function loadInSandbox(files, capture) {
  const sandbox = {};
  vm.createContext(sandbox);
  files.forEach((f) => {
    const code = fs.readFileSync(path.join(ROOT, f), "utf8");
    vm.runInContext(code, sandbox, { filename: f });
  });
  // Top-level `const`/`let` in a vm context don't attach to the sandbox
  // object the way `var`/function declarations do — explicitly pull the
  // named bindings out so they're reachable from Node afterwards.
  const captured = {};
  capture.forEach((name) => {
    captured[name] = vm.runInContext(name, sandbox);
  });
  return captured;
}

const sandbox = loadInSandbox(["config.js", "icons.js", "products-data.js"], ["ORAIMO_CONFIG", "ORAIMO_DATA", "icon"]);
const ORAIMO_CONFIG = sandbox.ORAIMO_CONFIG;
const ORAIMO_DATA = sandbox.ORAIMO_DATA;
const icon = sandbox.icon;

if (!ORAIMO_CONFIG || !ORAIMO_DATA) {
  console.error("Could not load ORAIMO_CONFIG / ORAIMO_DATA — check config.js and products-data.js are present.");
  process.exit(1);
}

/* ---------- 2. Helpers (mirrors app.js logic exactly) ---------- */
function fmtKES(n) {
  return "KES " + Number(n).toLocaleString("en-KE", { maximumFractionDigits: 0 });
}
function productPhotoPath(p) {
  return "images/products/" + p.category + "/" + p.slug + ".webp";
}
function productPhotoSrcset(p) {
  const base = "images/products/" + p.category + "/" + p.slug;
  return base + "-480w.webp 480w, " + base + "-800w.webp 800w, " + base + ".webp 1200w";
}
const PRODUCT_PHOTO_SIZES = "(min-width:1024px) 288px, (min-width:640px) 30vw, 46vw";
function byId(id) {
  return ORAIMO_DATA.products.find((p) => p.id === id);
}
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function truncate(str, max) {
  if (str.length <= max) return str;
  const cut = str.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")) + "…";
}
function categoryUrl(key) {
  return "oraimo-" + ORAIMO_DATA.categories.find((c) => c.key === key).slug;
}
function productUrl(slug) {
  // Clean, extension-less URL — matches the site's existing style
  // (home, shop, about, contact...) rather than /product?slug=X.
  return ORAIMO_CONFIG.domain + "/product-" + slug;
}

/* ---------- 3. Load + lightly patch the shared template ---------- */
let TEMPLATE = fs.readFileSync(path.join(SITE_ROOT, "product.html"), "utf8");

// The template's inline script reads the slug from the query string and
// then re-builds pageUrl as "/product?slug=" + p.slug. Since generated
// pages carry the real slug baked in and use clean URLs, patch both:
TEMPLATE = TEMPLATE.replace(
  'var slug = qs("slug");',
  "// slug is baked in per generated file (see generate-products.js)\n  var slug = \"__SLUG__\";"
);
TEMPLATE = TEMPLATE.replace(
  'var pageUrl = ORAIMO_CONFIG.domain + "/product?slug=" + p.slug;',
  'var pageUrl = ORAIMO_CONFIG.domain + "/product-" + p.slug;'
);

// The static <head> below already contains the correct JSON-LD, so remove
// the script's duplicate runtime-injected Product + BreadcrumbList blocks
// (avoids shipping the same structured data twice on generated pages).
TEMPLATE = TEMPLATE.replace(
  /\n  var ldjson = document\.createElement\("script"\);[\s\S]*?document\.head\.appendChild\(ldjson\);\n/,
  "\n"
);
TEMPLATE = TEMPLATE.replace(
  /\n  var breadcrumbJson = document\.createElement\("script"\);[\s\S]*?document\.head\.appendChild\(breadcrumbJson\);\n/,
  "\n"
);

/* ---------- 4. Per-product page builder ---------- */
function buildProductPage(p) {
  let html = TEMPLATE.replace("__SLUG__", p.slug);

  const title = `${p.name} — ${ORAIMO_CONFIG.businessName}`;
  const rawDesc = `${p.description} Order genuine ${p.name} in Kenya, checkout on WhatsApp.`;
  const desc = truncate(rawDesc, 160);
  const url = productUrl(p.slug);
  const photo = productPhotoPath(p);
  const photoAbs = ORAIMO_CONFIG.domain + "/" + photo;

  /* ---- <head>: title / meta / canonical / OG / Twitter ---- */
  html = html.replace(
    "<title>Product — Oraimo shop Mfangano street, Nairobi</title>",
    `<title>${escapeHtml(title)}</title>`
  );
  html = html.replace(
    /<meta name="description" content="[^"]*">/,
    `<meta name="description" content="${escapeHtml(desc)}">`
  );
  html = html.replace(
    /<link rel="canonical" href="[^"]*">/,
    `<link rel="canonical" href="${url}">`
  );
  html = html.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escapeHtml(title)}">`);
  html = html.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escapeHtml(desc)}">`);
  html = html.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  html = html.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${photoAbs}">`);
  html = html.replace(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${escapeHtml(p.name)}">`);
  html = html.replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${escapeHtml(title)}">`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${escapeHtml(desc)}">`);
  html = html.replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${photoAbs}">`);

  /* ---- Static JSON-LD (Product + BreadcrumbList) baked into <head> ---- */
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    image: photoAbs,
    brand: { "@type": "Brand", name: "Oraimo" },
    description: p.description,
    category: p.categoryName,
    url: url,
    aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: p.reviews },
    offers: {
      "@type": "Offer",
      priceCurrency: "KES",
      price: p.price,
      url: url,
      availability: p.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: ORAIMO_CONFIG.domain + "/home" },
      { "@type": "ListItem", position: 2, name: "Shop", item: ORAIMO_CONFIG.domain + "/shop" },
      { "@type": "ListItem", position: 3, name: p.categoryName, item: ORAIMO_CONFIG.domain + "/" + categoryUrl(p.category) },
      { "@type": "ListItem", position: 4, name: p.name, item: url },
    ],
  };
  const jsonLdBlock =
    `<script type="application/ld+json">${JSON.stringify(productJsonLd)}</script>\n` +
    `<script type="application/ld+json">${JSON.stringify(breadcrumbJsonLd)}</script>\n</head>`;
  html = html.replace("</head>", jsonLdBlock);

  /* ---- Visible content baked in (JS still re-applies the same values on load) ---- */

  // Breadcrumbs
  html = html.replace(
    '<div class="breadcrumbs" id="pd-breadcrumbs"><a href="home">Home</a> / <a href="shop">Shop</a> / <span>Product</span></div>',
    `<div class="breadcrumbs" id="pd-breadcrumbs"><a href="home">Home</a> / <a href="shop">Shop</a> / <a href="${categoryUrl(p.category)}">${escapeHtml(p.categoryName)}</a> / <span>${escapeHtml(p.name)}</span></div>`
  );

  // Gallery main image (front view)
  html = html.replace(
    '<div class="pd-gallery-main" id="pd-gallery-main"></div>',
    `<div class="pd-gallery-main ${p.gradient}" id="pd-gallery-main">${icon(p.icon)}<img class="product-photo" id="pd-main-photo" src="${photo}" alt="${escapeHtml(p.name)}" loading="eager" decoding="async" style="object-position:50% 42%;transform:scale(1);" onerror="this.remove()"></div>`
  );

  // Category link
  html = html.replace(
    '<a href="#" class="pd-cat-link" id="pd-cat-link">Category</a>',
    `<a href="${categoryUrl(p.category)}" class="pd-cat-link" id="pd-cat-link">${escapeHtml(p.categoryName)}</a>`
  );

  // Title
  html = html.replace(
    '<h1 class="pd-title" id="pd-title">Product name</h1>',
    `<h1 class="pd-title" id="pd-title">${escapeHtml(p.name)}</h1>`
  );

  // Rating + SKU
  html = html.replace(
    '<div class="product-rating" id="pd-rating"></div>',
    `<div class="product-rating" id="pd-rating">${icon("star")} ${p.rating} <span style="color:var(--stone-light)">(${p.reviews} reviews)</span></div>`
  );
  html = html.replace('<span id="pd-sku"></span>', `<span id="pd-sku">${escapeHtml(p.sku)}</span>`);

  // Price row
  html = html.replace('<span class="pd-price" id="pd-price"></span>', `<span class="pd-price" id="pd-price">${fmtKES(p.price)}</span>`);
  html = html.replace(
    '<span class="old-price" id="pd-oldprice"></span>',
    `<span class="old-price" id="pd-oldprice">${p.oldPrice ? fmtKES(p.oldPrice) : ""}</span>`
  );

  // Stock badge
  html = html.replace(
    '<span class="stock-badge" id="pd-stock"></span>',
    `<span class="stock-badge" id="pd-stock">${p.stock > 0 ? "In stock — " + p.stock + " left" : "Out of stock"}</span>`
  );

  // Description
  html = html.replace(
    '<p class="pd-desc" id="pd-desc" style="margin-top:16px;"></p>',
    `<p class="pd-desc" id="pd-desc" style="margin-top:16px;">${escapeHtml(p.description)}</p>`
  );

  // Features list
  const featuresHtml = (p.features || []).map((f) => `<li>${icon("check")} <span>${escapeHtml(f)}</span></li>`).join("");
  html = html.replace('<ul class="pd-features" id="pd-features"></ul>', `<ul class="pd-features" id="pd-features">${featuresHtml}</ul>`);

  // Spec table
  const specRows = Object.keys(p.specifications || {})
    .map((k) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(p.specifications[k])}</td></tr>`)
    .join("");
  html = html.replace('<table class="spec-table" id="pd-spec-table"></table>', `<table class="spec-table" id="pd-spec-table">${specRows}</table>`);

  // Full description (Description tab)
  const fullDesc = `${p.description} Backed by genuine Oraimo quality and ${ORAIMO_CONFIG.warranty.short.toLowerCase()}, with nationwide delivery across Kenya.`;
  html = html.replace(
    '<p id="pd-full-desc" style="max-width:700px;"></p>',
    `<p id="pd-full-desc" style="max-width:700px;">${escapeHtml(fullDesc)}</p>`
  );

  return html;
}

/* ---------- 5. Run ---------- */
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

let count = 0;
ORAIMO_DATA.products.forEach((p) => {
  const html = buildProductPage(p);
  fs.writeFileSync(path.join(OUT_DIR, `product-${p.slug}.html`), html, "utf8");
  count++;
});

console.log(`Generated ${count} product pages directly into the repo root (${SITE_ROOT})`);
