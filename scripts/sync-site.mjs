// Copies the look of thelabfsj.ca into the CRM, so the two never drift:
//   node scripts/sync-site.mjs <path to a checkout of the website repo>
// It rewrites site/site.css (the website's stylesheets, every rule limited to
// elements inside .site-scope so nothing leaks into the CRM's own screens)
// and copies the photos the CRM's website pages use into public/site/.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";

const website = process.argv[2];
if (!website) {
  console.error("Usage: node scripts/sync-site.mjs <website checkout>");
  process.exit(1);
}

const SCOPE = ".site-scope";
const SHEETS = ["lab.css", "promo-slides.css"];
const PHOTOS = [
  "LAB-LOGO-sm.png",
  "HERO-IMAGE.jpg",
  "boutique-coatings.jpg",
  "boutique-detailing.jpg",
  "boutique-lighting.jpg",
  "boutique-ppf.jpg",
  "boutique-tinting.jpg",
  "bumpers-accessories.jpg",
  "CCV-Reroutes.jpg",
  "detail-floor-after.jpg",
  "detail-floor-before.jpg",
  "detail-trunk-after.jpg",
  "detail-trunk-before.jpg",
  "egr-block-plate.jpg",
  "exhuast-systems.jpg",
  "gridiron-hero.jpg",
  "headlight-restoration.jpg",
  "headrest-after.jpg",
  "headrest-before.jpg",
  "promo-gift-card-mockup.jpg",
  "promo-gridiron.jpg",
  "promo-power.jpg",
  "promo-winter.jpg",
  "sxs-hero-image.jpg",
  "tuning.jpg",
  ...[
    "amex.svg",
    "apple_pay.svg",
    "diners-icon-md.png",
    "discover.png",
    "google_pay.svg",
    "mastercard.svg",
    "shop_pay.webp",
    "visa.svg",
  ].map((icon) => `payment-icons/${icon}`),
];

/** One selector limited to the scope, or null when it styles the whole page. */
const scoped = (selector) => {
  const s = selector.trim();
  if (s === ":root") return SCOPE;
  if (/^(html|body)(:has\(.*\)|\.[\w-]+)?$/.test(s)) return null;
  if (/^(body:has|body\.|\.js\b|\.theme-switching|html:has)/.test(s)) {
    return null;
  }
  // "html .x" outranks ".x" on the website; :not(x) keeps that order here
  const [prefix] = s.match(/^(html body |html |body )/) ?? [""];
  const rank = ":not(x)".repeat(
    prefix.trim().split(" ").filter(Boolean).length,
  );
  return `${SCOPE}${rank} ${s.slice(prefix.length)}`;
};

const transform = (css) => {
  const root = postcss.parse(css);
  root.walkAtRules("view-transition", (rule) => rule.remove());
  root.walkRules((rule) => {
    if (/keyframes$/.test(rule.parent?.name ?? "")) return;
    const kept = rule.selectors.map(scoped).filter(Boolean);
    if (kept.length) rule.selectors = [...new Set(kept)];
    else rule.remove();
  });
  // The website's rem is always 16px; the CRM's grows with the phone's text size
  root.walkDecls((decl) => {
    decl.value = decl.value.replace(
      /(\d*\.?\d+)rem\b/g,
      (_, n) => `${Number((Number(n) * 16).toFixed(3))}px`,
    );
  });
  root.walkAtRules((rule) => {
    if (!rule.nodes?.length && /^(media|supports)$/.test(rule.name)) {
      rule.remove();
    }
  });
  return root.toString();
};

const assets = path.join(website, "src/assets");
const css = SHEETS.map((name) =>
  transform(readFileSync(path.join(assets, "css", name), "utf8")),
).join("\n");
writeFileSync(
  "src/components/atomic-crm/site/site.css",
  `/* Generated from the website by scripts/sync-site.mjs. Do not edit. */\n${css}`,
);

mkdirSync("public/site/payment-icons", { recursive: true });
for (const photo of PHOTOS) {
  copyFileSync(path.join(assets, photo), path.join("public/site", photo));
}
