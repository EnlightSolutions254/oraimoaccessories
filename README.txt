ORAIMO SHOP MFANGANO — SEO / INDEXING FIX
==========================================
(Deploy flow: GitHub repo -> Cloudflare Pages, auto-deploys on push)

WHAT THIS FIXES
----------------
Google Search Console showed 71 product pages stuck as "Discovered —
currently not indexed." The cause: product.html is one shared template,
and the real product name/price/description only appeared after
JavaScript ran — so Google's first look at every product page saw the
same near-empty content.

This package gives you a real, separate HTML file for each of your 73
products, with the actual name/price/description/specs baked directly
into the page. Your cart, WhatsApp checkout, gallery, and everything
else keeps working exactly as before — only the underlying content
visibility changes.

WHAT'S IN THIS FOLDER
----------------------
product-pages/        -> 73 files (product-<slug>.html) to add to your repo
app.js, app_min.js    -> updated so every product link on your site
                          points to the new clean URLs
shop.html             -> updated so its structured data uses the new URLs
sitemap.xml           -> updated with the new URLs
_redirects            -> your existing rules + 73 new ones forwarding
                          old /product?slug=X links to the new
                          /product-X URLs (important — your Google
                          Merchant Center's 77 approved products still
                          point to the old links)
_headers              -> your existing rules + one new rule so
                          /product-* pages get the same cache behavior
                          as the rest of your HTML pages
generate-products.js  -> the script that built all this — keep it for
                          next time you add a product

STEP BY STEP (GitHub -> Cloudflare Pages)
-------------------------------------------
1. Open your local clone of the GitHub repo on your computer (the
   folder you normally edit before pushing).

2. Copy in the new product pages:
   - Copy every file from product-pages/ into your repo's root folder
     (same place home.html, shop.html, product.html already live).
   - These are NEW files — nothing to overwrite here.

3. Replace 4 existing files with the updated versions from this
   package (same filenames, so copying over will just overwrite them):
   - app.js
   - app_min.js
   - shop.html
   - sitemap.xml
   Leave your existing product.html as-is — it's still used as the
   template and isn't replaced.

4. Replace _redirects and _headers:
   - The _redirects and _headers files in this package are already
     MERGED with the ones you shared (your existing "/" -> shop.html
     rewrite, "/index.html" -> /home redirect, and all your cache
     rules are preserved — the 73 new product redirects and one new
     "/product-*" cache rule were added on top, nothing was removed).
   - Just replace your repo's _redirects and _headers with these two
     files directly.

5. Review the changes:
     git status
     git diff
   You should see: 73 new product-*.html files, and app.js, app_min.js,
   shop.html, sitemap.xml, _redirects modified/added.

6. Commit and push as usual:
     git add .
     git commit -m "Pre-render product pages for SEO indexing"
     git push
   Cloudflare Pages will pick this up automatically and deploy it.

7. Once deployed, spot-check 2-3 product URLs directly in your browser
   (e.g. oraimoshopmfangano.co.ke/product-boom-speaker) to confirm they
   load correctly with the real product showing.

AFTER DEPLOYING
-----------------
1. In Google Search Console, go to Sitemaps and re-submit sitemap.xml
   (or just wait — Google checks it periodically).
2. Use URL Inspection -> Request Indexing on 5-10 of your best-selling
   product pages to speed things up rather than waiting for the full
   crawl cycle.
3. Give it 2-4 weeks and watch the "Page indexing" report — the
   "Discovered — currently not indexed" number should start dropping
   as "Indexed" rises.

ADDING NEW PRODUCTS LATER
----------------------------
Whenever you add a new product to products-data.js:
1. Run:  node generate-products.js
2. Copy the new file(s) from the fresh dist/ folder into your repo.
3. Add a matching line to _redirects if you ever change that product's
   slug (not needed for brand-new products).
4. Commit and push as usual.
