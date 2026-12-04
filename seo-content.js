"use strict";

// SEO / content helpers for server-rendered store and deal pages.
// Everything here is display-only: it never changes stored data or URLs (slugs).
// All copy is built from real offer data; nothing is invented (no fake dates, ratings or usage counts).

const AFFILIATE_HOSTS = /(?:^|\.)(?:kqzyfj|anrdoezrs|jdoqocy|dpbolvw|tkqlhce|awin1|shareasale|sjv|pxf|avantlink|linksynergy|go2cloud|clickbank|impact|partnerstack|tapfiliate|refersion|rstyle|skimresources)\./i;
const SECOND_LEVEL_SUFFIXES = new Set(["co", "com", "net", "org", "gov", "edu", "ac"]);

const RETAIL_CATEGORY_RULES = [
  ["Beauty & Personal Care", /beauty|cosmetic|skincare|skin care|makeup|fragrance|perfume|shampoo|salon|lash|nail|\bwig|hair/],
  ["Sports & Outdoors", /bike|cycling|crossbow|hunting|camping|outdoor|golf|fishing|archery|kayak|\bski\b|skiing|tactical|camo/],
  ["Fashion & Accessories", /fashion|apparel|clothing|shirt|dress|shoes?\b|sneaker|handbag|backpack|jewel|watch(?:es)?\b|sunglass|lingerie/],
  ["Health & Wellness", /supplement|vitamin|protein|wellness|fitness|workout|yoga|cbd|nutrition/],
  ["Home & Garden", /furniture|garden|kitchen|bedding|mattress|decor|home goods|candle|cookware|rug/],
  ["Pets", /\bpets?\b|dog|cat food|reptile|aquarium/],
  ["Electronics", /phone|laptop|camera|drone|headphone|speaker|charger|battery|monitor|gadget|smart home/],
  ["Food & Drink", /coffee|\btea\b|snack|gourmet|wine|chocolate|spice|meal kit/],
  ["Toys & Kids", /\btoys?\b|kids|baby|lego|puzzle|collectible|funko/],
];
const SAAS_SIGNALS = /\bai\b|software|saas|\bapp\b|platform|automation|\bapi\b|plugin|wordpress|\bseo\b|email|crm|hosting|domain|\bvpn\b|proxy|\/mo\b|\/month|per month|subscription|\bplan\b|lifetime deal/;

function createSeoContent({ isUsableCouponCode, hideCouponValue, getOfferLogoHost }) {
  const squash = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const collapse = (value) => String(value || "").replace(/\s+/g, " ").trim();
  const brandNameCache = new Map();

  function hostOf(value) {
    try {
      return new URL(String(value || "")).hostname.toLowerCase().replace(/^www\./, "");
    } catch {
      return "";
    }
  }

  function siteLabel(host) {
    const parts = String(host || "").toLowerCase().replace(/^www\./, "").split(".").filter(Boolean);
    if (parts.length <= 1) return parts[0] || "";
    let end = parts.length - 1; // drop TLD
    if (parts.length >= 3 && SECOND_LEVEL_SUFFIXES.has(parts[end - 1])) end -= 1; // e.g. .co.uk
    return parts[end - 1] || parts[0];
  }

  /** The merchant's real domain (ignores affiliate-network redirect hosts). */
  function merchantDomain(offer) {
    const source = hostOf(offer?.sourceUrl);
    const link = hostOf(offer?.link);
    if (source) return source;
    if (link && !AFFILIATE_HOSTS.test(link)) return link;
    return link || String(getOfferLogoHost(offer || {}) || "");
  }

  function brandToken(rawBrand) {
    const raw = String(rawBrand || "").replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/.*$/, "").trim();
    return /\.[a-z]{2,}$/i.test(raw) ? siteLabel(raw) : raw;
  }

  function findCasedName(token, texts) {
    const target = squash(token);
    if (target.length < 3) return "";
    let best = "";
    for (const text of texts) {
      const words = collapse(text).split(" ").map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter(Boolean);
      for (let size = 1; size <= 4; size += 1) {
        for (let start = 0; start + size <= words.length; start += 1) {
          const phrase = words.slice(start, start + size).join(" ");
          if (squash(phrase) !== target) continue;
          const isLower = phrase === phrase.toLowerCase();
          const isUpper = phrase === phrase.toUpperCase() && phrase.length > 4;
          if (isLower) continue;
          if (!best || (isUpper === false && best === best.toUpperCase())) best = phrase;
        }
      }
    }
    return best;
  }

  function titleCaseLabel(label) {
    return String(label || "")
      .split(/[-_\s]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  /** Human brand name for display ("ravincrossbows.com" -> "Ravin Crossbows"). Never used for slugs. */
  function displayBrandName(rawBrand, offers = [], preferredName = "") {
    // A name is "intentionally styled" when it has spaces or capitals beyond the first letter
    // (e.g. "Boogzel Apparel", "TreasureHunter3D"). "Ravincrossbows" (auto-capitalized domain) is not.
    const isStyled = (name) => name && !/\.[a-z]{2,}$/i.test(name) && (/\s/.test(name) || /[A-Z]/.test(name.slice(1)));
    const preferred = collapse(preferredName);
    if (isStyled(preferred)) return preferred;
    const raw = collapse(rawBrand);
    if (isStyled(raw)) return raw;
    const cacheKey = `${raw}|${offers.length}|${offers[0]?.id || ""}`;
    if (brandNameCache.has(cacheKey)) return brandNameCache.get(cacheKey);
    const token = brandToken(raw || preferred);
    const texts = [];
    offers.slice(0, 25).forEach((offer) => {
      texts.push(offer.sourceTitle, offer.title, offer.review, String(offer.sourceDescription || "").slice(0, 400));
    });
    const name = findCasedName(token, texts) || titleCaseLabel(token) || raw || "This Store";
    brandNameCache.set(cacheKey, name);
    if (brandNameCache.size > 5000) brandNameCache.clear();
    return name;
  }

  function formatDiscount(value) {
    const text = collapse(value).replace(/\s*\n\s*/g, " ");
    if (!text) return "";
    return text
      .toLowerCase()
      .replace(/(^|\s)([a-z])/g, (match, space, letter) => `${space}${letter.toUpperCase()}`)
      .replace(/\b(To|On|At|With|For|Of|And)\b/g, (word) => word.toLowerCase())
      .replace(/^([a-z])/, (letter) => letter.toUpperCase())
      .replace(/\/Mo\b/g, "/mo")
      .replace(/\/Month\b/g, "/month")
      .replace(/\/Year\b/g, "/year");
  }

  /** A clean, human discount label, or "" when the stored value is not a real discount (e.g. "GREATOFFER"). */
  function cleanDiscount(offer) {
    const stored = collapse(offer?.discount);
    if (stored && /\d|free/i.test(stored) && stored.length <= 40) return formatDiscount(stored);
    const corpus = `${offer?.title || ""} ${offer?.review || ""}`;
    const match = corpus.match(/(?:up to\s+)?(?:\d{1,3}\s?%|[$€£]\s?\d+(?:[.,]\d+)?)\s*off/i) || corpus.match(/free shipping/i);
    return match ? formatDiscount(match[0]) : "";
  }

  function discountScore(label) {
    const text = String(label || "").toLowerCase();
    const percent = text.match(/(\d+(?:\.\d+)?)\s*%/);
    if (percent) return Number(percent[1]) * 100;
    const amount = text.match(/[$£€]\s*(\d+(?:[.,]\d+)?)/);
    if (amount && /off/.test(text)) return Number(amount[1].replace(",", "."));
    return text.includes("free") ? 20 : 0;
  }

  function isSavingLabel(label) {
    return /%|[$€£]\s?\d+.*off|free shipping/i.test(String(label || ""));
  }

  function stripHype(text) {
    return collapse(String(text || "")
      .replace(/[!¡]+/g, "")
      .replace(/\s*[–—-]\s*no code needed/gi, "")
      .replace(/\b(?:shop\s*&\s*save now|shop now|hurry|don'?t miss out|act fast)\b\.?/gi, "")
      .replace(/\bmassive\s+/gi, "")
      .replace(/\s+([,.])/g, "$1"))
      .replace(/[\s,;:–—-]+$/, "");
  }

  function truncateWords(text, max) {
    const value = collapse(text);
    if (value.length <= max) return value;
    const cut = value.slice(0, max + 1);
    const sentenceEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    if (sentenceEnd > max * 0.6) return cut.slice(0, sentenceEnd + 1).trim();
    return cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max).replace(/[\s,;:–—-]+$/, "").trim();
  }

  function looksLikeOfferTitle(text) {
    return /\d+\s*%|[$€£]\s?\d|\boff\b|\bsave\b|\bsaving|\bfree\b|\bdiscount|\bdeal\b|\bcoupon|\bpromo|\bbogo\b|\bsale\b/i.test(text);
  }

  /** True when a title ends "... at Some Other Store" (a data-entry error copied from another store's offer). */
  function mentionsOtherStore(title, brand, offer) {
    const match = String(title || "").match(/\bat\s+([A-Z][\w'&.\s-]{2,40})$/);
    if (!match) return false;
    const named = squash(match[1]);
    const known = [brand, offer?.brand, siteLabel(merchantDomain(offer || {}))].map(squash).filter(Boolean);
    return !known.some((value) => named.includes(value.slice(0, 5)) || value.includes(named.slice(0, 5)));
  }

  /** Unique, descriptive headline for one offer (used for H2 on store pages and H1/title on deal pages). */
  function offerHeadline(offer, brand) {
    const hasCode = isUsableCouponCode(offer?.code);
    const discount = cleanDiscount(offer);
    const rawTitle = stripHype(hideCouponValue(collapse(offer?.title), offer));
    const sameAsPageTitle = rawTitle && squash(rawTitle) === squash(offer?.sourceTitle);
    if (rawTitle && !sameAsPageTitle && looksLikeOfferTitle(rawTitle) && rawTitle.length <= 110 && squash(rawTitle) !== squash(discount)
      && !mentionsOtherStore(rawTitle, brand, offer)) {
      return truncateWords(rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1), 100);
    }
    if (hasCode) return discount ? `${brand} Promo Code: ${discount}` : `${brand} Promo Code`;
    return discount ? `${brand} Deal: ${discount}` : `${brand} Special Offer`;
  }

  function isLikelyEnglish(text) {
    const value = String(text || "");
    if (/[àâãäåèêëìîïòôõöùûüăđơưñçß]/i.test(value) && !/\b(the|and|with|for|your)\b/i.test(value)) return false;
    return !/\b(?:und|der|die|das|avec|pour|les|des|para|los|las|con|nuestro|nuestra|ihre|unsere)\b/i.test(value) || /\b(the|and|with|for|your)\b.*\b(the|and|with|for|your)\b/i.test(value);
  }

  /** Cleaned official description text (from the merchant's own site metadata), or "". */
  function sourceSentence(offer, maxLength = 240) {
    const text = collapse(hideCouponValue(offer?.sourceDescription || "", offer, "the coupon"));
    if (text.length < 40 || !isLikelyEnglish(text)) return "";
    if (squash(text) === squash(offer?.title)) return "";
    return truncateWords(text, maxLength);
  }

  /** skipText: text already shown elsewhere on the page (e.g. the store intro), so it is not repeated per card. */
  function offerSummary(offer, brand, domain, skipText = "") {
    const hasCode = isUsableCouponCode(offer?.code);
    const discount = cleanDiscount(offer);
    const rawSource = sourceSentence(offer, 200);
    const skip = squash(skipText).slice(0, 80);
    const source = rawSource && skip && squash(rawSource).slice(0, 80) === skip ? "" : rawSource;
    const action = hasCode
      ? `Click Get Code to reveal and copy the code, then paste it at checkout on ${domain || brand}${discount ? ` to claim ${discount}` : ""}.`
      : `Click Get Deal to shop this ${brand} offer${discount ? ` (${discount})` : ""} on ${domain || "the official website"}. No promo code is needed.`;
    return [source, action].filter(Boolean).join(" ");
  }

  function storeCorpus(items) {
    return items.map((offer) => `${offer.brand || ""} ${offer.sourceTitle || ""} ${offer.title || ""} ${offer.sourceDescription || ""} ${offer.link || ""}`).join(" ").toLowerCase();
  }

  /** Corrects obviously wrong default categories (e.g. an e-bike shop filed as "AI Tools & SaaS"). */
  function displayCategory(category, items = []) {
    const current = collapse(category);
    const isDefault = !current || /^other$/i.test(current) || /^ai tools & saas$/i.test(current);
    if (!isDefault) return current;
    const corpus = storeCorpus(items);
    const retail = RETAIL_CATEGORY_RULES.find(([, pattern]) => pattern.test(corpus));
    if (/^ai tools & saas$/i.test(current)) {
      if (retail && !SAAS_SIGNALS.test(corpus)) return retail[0];
      return current;
    }
    if (retail) return retail[0];
    if (SAAS_SIGNALS.test(corpus)) return "Software & Online Services";
    return "Online Shopping";
  }

  function bestOffer(items) {
    return [...items]
      .map((offer) => ({ offer, label: cleanDiscount(offer) }))
      .sort((a, b) => discountScore(b.label) - discountScore(a.label))[0] || { offer: items[0], label: "" };
  }

  function monthYear(date = new Date()) {
    return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }

  function storeSourceDescription(items, storeRecord = {}) {
    const manual = collapse(storeRecord.merchandiseDescription || storeRecord.aboutStore || "");
    if (manual.length >= 40 && !/\b(?:coupon codes?|promo codes?)\b.*\b(?:verified|updated|save)\b/i.test(manual)) return truncateWords(manual, 600);
    for (const offer of items) {
      const sentence = sourceSentence(offer, 360);
      if (sentence) return sentence;
    }
    const recordDescription = collapse(storeRecord.description || "");
    if (recordDescription.length >= 40 && isLikelyEnglish(recordDescription)) return truncateWords(recordDescription, 360);
    return "";
  }

  const plural = (count, singular, pluralForm) => `${count} ${count === 1 ? singular : pluralForm}`;

  /** "3 promo codes and 2 deals" / "1 deal" (never mentions a zero count). */
  function offerMix(codeCount, dealCount) {
    const parts = [];
    if (codeCount) parts.push(plural(codeCount, "promo code", "promo codes"));
    if (dealCount) parts.push(plural(dealCount, "deal", "deals"));
    return parts.join(" and ") || "offers";
  }

  /** "up to 25% off" from "25% Off" or "Up to 25% Off". */
  function upTo(label) {
    const text = String(label || "").toLowerCase();
    return /^up to\s/.test(text) ? text : `up to ${text}`;
  }

  function getLabel(label) {
    return String(label || "").replace(/^Up to\s/, "up to ");
  }

  function storeContent(group, storeRecord = {}) {
    const items = group.items || [];
    const brand = displayBrandName(group.brand, items, storeRecord.name);
    const domain = merchantDomain(items.find((offer) => offer.sourceUrl) || items[0] || {});
    const codeCount = items.filter((offer) => isUsableCouponCode(offer.code)).length;
    const dealCount = items.length - codeCount;
    const best = bestOffer(items);
    const bestLabel = isSavingLabel(best.label) ? best.label : "";
    const category = displayCategory(storeRecord.category || items.find((offer) => offer.category)?.category || "", items);
    const source = storeSourceDescription(items, storeRecord);
    const period = monthYear();
    const countsSentence = items.length > 1
      ? `AloCoupon currently lists ${plural(items.length, "offer", "offers")} for ${brand}: ${offerMix(codeCount, dealCount)}${bestLabel ? `, with savings of ${upTo(bestLabel)}` : ""}.`
      : `AloCoupon currently lists 1 ${codeCount ? "promo code" : "deal"} for ${brand}${bestLabel ? `: ${getLabel(bestLabel).toLowerCase()}` : ""}.`;
    const intro = source
      ? `${source} ${countsSentence}`
      : `Shop ${brand}${domain ? ` at ${domain}` : ""} for less. ${countsSentence}`;
    const about = source
      ? `${source}`
      : `${brand} is an online store${domain ? ` at ${domain}` : ""}${category ? ` in the ${category} category` : ""}.`;

    const customTitle = collapse(storeRecord.metaTitle);
    const isAutoTitle = !customTitle || /coupons,? (?:and )?promo codes(?: & deals)?$/i.test(customTitle) || /\| AloCoupon$/i.test(customTitle) && /coupons and promo codes/i.test(customTitle);
    const titleOptions = [
      bestLabel ? `${brand} Coupon Codes: ${bestLabel} – ${period}` : "",
      `${brand} Promo Codes & Coupons – ${period}`,
      `${brand} Coupon Codes & Deals`,
    ].filter(Boolean);
    const metaTitle = isAutoTitle ? (titleOptions.find((option) => option.length <= 62) || titleOptions[titleOptions.length - 1]) : customTitle;

    const customDescription = collapse(storeRecord.metaDescription);
    const isAutoDescription = !customDescription || customDescription.length > 170 || customDescription.length < 50
      || (source && squash(source).startsWith(squash(customDescription).slice(0, 60)))
      || squash(storeRecord.description || "").startsWith(squash(customDescription).slice(0, 60));
    const descriptionLead = bestLabel
      ? `Get ${getLabel(bestLabel)} at ${brand} with ${offerMix(codeCount, dealCount)} for ${period}.`
      : `Save at ${brand} with ${offerMix(codeCount, dealCount)} for ${period}.`;
    const metaDescription = isAutoDescription
      ? truncateWords(`${descriptionLead}${source ? ` ${source}` : ` Shop ${domain || brand} and pay less.`}`, 158)
      : customDescription;

    return { brand, domain, codeCount, dealCount, bestLabel, bestOffer: best.offer, category, source, intro, about, countsSentence, metaTitle, metaDescription, period };
  }

  function storeFaq(group, content) {
    const items = group.items || [];
    const { brand, domain, codeCount, dealCount, bestLabel, bestOffer: best, source } = content;
    const shipping = items.some((offer) => /free shipping/i.test(`${offer.discount} ${offer.title} ${offer.review}`));
    const faqs = [
      {
        question: `How do I use ${/^[aeiou]/i.test(brand) ? "an" : "a"} ${brand} promo code?`,
        answer: codeCount
          ? `Pick one of the ${codeCount} ${brand} promo ${codeCount === 1 ? "code" : "codes"} on this page and click Get Code. The code is revealed and copied, and ${domain || `the ${brand} website`} opens in a new tab. Add items to your cart, paste the code into the promo code box at checkout, and check that the discount is applied before you pay.`
          : `There is no ${brand} promo code listed right now, but you can still save with ${dealCount} ${dealCount === 1 ? "deal" : "deals"}. Click Get Deal to open the offer on ${domain || `the ${brand} website`}. No code is needed.`,
      },
      {
        question: `What is the best ${brand} coupon right now?`,
        answer: bestLabel
          ? `The biggest saving listed for ${brand} right now is ${getLabel(bestLabel).toLowerCase()}${best ? ` (${offerHeadline(best, brand)})` : ""}. This page has ${offerMix(codeCount, dealCount)} for ${brand} in total.`
          : `This page has ${offerMix(codeCount, dealCount)} for ${brand}. Open each one to see its current terms on ${domain || `the ${brand} website`}.`,
      },
      {
        question: `Why is my ${brand} promo code not working?`,
        answer: `Promo codes can be limited to certain products, need a minimum order value, exclude items already on sale, or have ended. Check the spelling, make sure your cart meets the offer terms, and try another ${brand} code from this page if one is not accepted.`,
      },
    ];
    if (shipping) {
      faqs.push({
        question: `Does ${brand} offer free shipping?`,
        answer: `Yes. At least one ${brand} offer on this page includes free shipping. Check the offer details for any minimum order or region rules.`,
      });
    }
    faqs.push({
      question: `Can I use more than one ${brand} promo code per order?`,
      answer: `Most stores, including ${brand}, accept one promo code per order. Use the code with the biggest saving for your cart and compare the final total before you pay.`,
    });
    if (source) {
      faqs.push({ question: `What does ${brand} sell?`, answer: source });
    }
    return faqs;
  }

  function dealContent(offer, brand) {
    const discount = cleanDiscount(offer);
    const domain = merchantDomain(offer);
    const headline = offerHeadline(offer, brand);
    const hasCode = isUsableCouponCode(offer?.code);
    const summary = offerSummary(offer, brand, domain);
    const titleBase = headline.toLowerCase().includes(String(brand).toLowerCase()) ? headline : `${brand}: ${headline}`;
    const metaTitle = titleBase.length <= 50 ? `${titleBase} | AloCoupon` : truncateWords(titleBase, 62);
    const metaDescription = truncateWords(`${hasCode ? `${brand} promo code` : `${brand} deal`}${discount ? `: ${discount}` : ""}. ${summary}`, 158);
    return { discount, domain, headline, h1: titleBase, summary, metaTitle, metaDescription, hasCode };
  }

  return {
    displayBrandName,
    merchantDomain,
    cleanDiscount,
    discountScore,
    offerHeadline,
    offerSummary,
    displayCategory,
    storeContent,
    storeFaq,
    dealContent,
    sourceSentence,
    monthYear,
  };
}

module.exports = { createSeoContent };
