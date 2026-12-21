import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js";
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js";
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  getDocs,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB8PwxfF48wti6OJJJiKU-hcDQci3h2EIk",
  authDomain: "ninth-territory-398913.firebaseapp.com",
  projectId: "ninth-territory-398913",
  storageBucket: "ninth-territory-398913.firebasestorage.app",
  messagingSenderId: "1039043044554",
  appId: "1:1039043044554:web:29e6ceb8a0b154589a8033",
  measurementId: "G-5MNXTE1PE1",
};

// Optional: Paste your reCAPTCHA v3 Site Key from Firebase Console -> App Check
// to enforce App Check tokens on Firestore writes.
const APP_CHECK_SITE_KEY = "";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

if (APP_CHECK_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(APP_CHECK_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}

isAnalyticsSupported()
  .then((supported) => {
    if (supported) getAnalytics(app);
  })
  .catch(() => {});

// IMPORTANT: Replace this with your WhatsApp number including country code, digits only.
// Example for India: 919876543210
const WHATSAPP_NUMBER = "919539040769";
const GOOGLE_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbyWv4S6XZK25P4sC7o6qI6QqNKmwU_nis12G-rMTGcXi8J-tOdKJ_wPvPYpI5kCTowQ/exec";

const fallbackProducts = [
  {
    id: "handwash",
    name: "Rose & Aloe Hand Wash",
    category: "personal-care",
    tag: "PERSONAL CARE",
    price: 99,
    originalPrice: 120,
    discountLabel: "18% OFF",
    desc: "A gentle everyday hand wash with a fresh, uplifting fragrance.",
    images: [
      "assets/Modern Hand Wash Splash Advertisement.png",
      "assets/Modern Hand Wash Advertisement.png",
    ],
  },
  {
    id: "dishwash",
    name: "Fresh Dish Wash",
    category: "household-essentials",
    tag: "HOUSEHOLD",
    price: 149,
    originalPrice: 180,
    discountLabel: "17% OFF",
    desc: "Helps lift everyday dirt and leaves clothes feeling fresh.",
    images: [
      "assets/Modern Anti-Bacterial Lemon Dishwash Ad.png",
      "assets/Modern Dish Wash Lemon Freshness.png",
      "assets/Nila Homeware Sparkling Kitchen Essentials-1.png",
    ],
  },
  {
    id: "clothwash",
    name: "Fresh Linen Cloth Wash",
    category: "home-care",
    tag: "HOME CARE",
    price: 149,
    originalPrice: 185,
    discountLabel: "19% OFF",
    desc: "Helps lift everyday dirt and leaves clothes feeling fresh.",
    images: [
      "assets/a_clean_product_shot_of_the_same_bottle_on_a_white.png",
      "assets/Modern Pure Wash Detergent Advertisement.png",
      "assets/Fresh Laundry Care Essentials-5.png",
      "assets/Modern Pure Wash Detergent Bottle.png",
    ],
  },
  {
    id: "phenyl",
    name: "Pine Disinfectant",
    category: "home-care",
    tag: "HOME CARE",
    price: 110,
    originalPrice: 135,
    discountLabel: "19% OFF",
    desc: "A crisp pine fragrance for routine cleaning around the home.",
    images: [
      "assets/Modern Toilet Cleaner Product Poster.png",
      "assets/Modern Phenyl_ Powerful Cleaning.png",
    ],
  },
  {
    id: "toiletcleaner",
    name: "Power Toilet Cleaner",
    category: "cleaning-products",
    tag: "CLEANING",
    price: 95,
    originalPrice: 120,
    discountLabel: "21% OFF",
    desc: "A practical bathroom-cleaning essential for your home.",
    images: [
      "assets/Modern Toilet Cleaner Product Poster.png",
      "assets/toiletcleaner-2.png",
    ],
  },
];

const PLACEHOLDER_PRODUCT_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Crect width='400' height='300' fill='%23edf5e9'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%234f9b68' font-family='sans-serif' font-size='20' font-weight='bold'%3EETHIKAAM%3C/text%3E%3C/svg%3E";

const CATEGORY_LABELS = {
  all: "All products",
  "home-care": "Home Care",
  "household-essentials": "Household Essentials",
  "personal-care": "Personal Care",
  "daily-needs": "Daily Needs",
  "cleaning-products": "Cleaning Products",
  // Preserved aliases for existing Firestore category values
  wash: "Washing",
  surface: "Surface Care",
  bathroom: "Bathroom",
};

const PLANNED_CATEGORIES = [
  { key: "home-care", label: "Home Care", aliases: ["surface"] },
  { key: "household-essentials", label: "Household Essentials", aliases: [] },
  { key: "personal-care", label: "Personal Care", aliases: ["wash"] },
  { key: "daily-needs", label: "Daily Needs", aliases: [] },
  { key: "cleaning-products", label: "Cleaning Products", aliases: ["bathroom"] },
];

function normalizeCategoryKey(rawCategory) {
  return String(rawCategory || "home-care")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
}

let products = [];
let quantities = {};
let selectedProducts = {};
let selectedCoords = null;
const money = (n) => "₹" + Number(n).toFixed(2);
const grid = document.getElementById("productGrid");
const orderLines = document.getElementById("orderLines");
const filtersContainer = document.getElementById("filters");

// Meta Pixel ecommerce tracking helpers (deduplicated per visit / order session).
// Purchase is intentionally NOT auto-fired when WhatsApp opens; only fire after a confirmed purchase.
const META_CURRENCY = "INR";
const viewedProductIds = new Set();
const addedToCartProductIds = new Set();
const trackedLeadOrderIds = new Set();
let checkoutInitiated = false;
let productViewObserver = null;

function getChosenProducts() {
  return products.filter((p) => p.inStock !== false && quantities[p.id] > 0);
}

function trackMetaEvent(eventName, params = {}, eventId = "") {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return false;
  }
  try {
    if (eventId) {
      window.fbq("track", eventName, params, { eventID: eventId });
    } else {
      window.fbq("track", eventName, params);
    }
    return true;
  } catch (err) {
    console.warn(`Meta Pixel ${eventName} tracking skipped:`, err);
    return false;
  }
}

function trackViewContent(p) {
  if (!p || !p.id || viewedProductIds.has(p.id)) return false;
  viewedProductIds.add(p.id);
  return trackMetaEvent("ViewContent", {
    content_ids: [String(p.id)],
    content_name: String(p.name),
    content_category: formatCategoryLabel(p.category),
    content_type: "product",
    value: Number(p.price),
    currency: META_CURRENCY,
  });
}

function trackAddToCart(p, qty = 1) {
  if (!p || !p.id || addedToCartProductIds.has(p.id)) return false;
  addedToCartProductIds.add(p.id);
  const unitPrice = Number(p.price);
  return trackMetaEvent("AddToCart", {
    content_ids: [String(p.id)],
    content_name: String(p.name),
    content_category: formatCategoryLabel(p.category),
    content_type: "product",
    contents: [
      {
        id: String(p.id),
        quantity: qty,
        item_price: unitPrice,
      },
    ],
    value: Number((unitPrice * qty).toFixed(2)),
    currency: META_CURRENCY,
  });
}

function trackInitiateCheckout() {
  if (checkoutInitiated) return false;
  const chosen = getChosenProducts();
  if (!chosen.length) return false;

  checkoutInitiated = true;
  const contents = chosen.map((p) => ({
    id: String(p.id),
    quantity: Number.parseInt(quantities[p.id], 10),
    item_price: Number(p.price),
  }));
  const total = Number(
    contents
      .reduce((sum, item) => sum + item.item_price * item.quantity, 0)
      .toFixed(2),
  );
  const numItems = contents.reduce((sum, item) => sum + item.quantity, 0);

  return trackMetaEvent("InitiateCheckout", {
    content_ids: contents.map((item) => item.id),
    contents,
    num_items: numItems,
    value: total,
    currency: META_CURRENCY,
  });
}

function trackLead(orderId, orderItems, total) {
  if (!orderId || trackedLeadOrderIds.has(orderId)) return false;
  trackedLeadOrderIds.add(orderId);
  return trackMetaEvent(
    "Lead",
    {
      content_ids: orderItems.map((item) => item.id),
      content_name: orderItems.map((item) => item.name).join(", "),
      contents: orderItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        item_price: item.price,
      })),
      num_items: orderItems.reduce((sum, item) => sum + item.quantity, 0),
      value: total,
      currency: META_CURRENCY,
    },
    `lead_${orderId}`,
  );
}

function observeProductCardViews() {
  if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
    return;
  }
  if (!productViewObserver) {
    productViewObserver = new window.IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.4) return;
          const card = entry.target;
          if (card.hidden) return;
          const product = products.find((item) => item.id === card.dataset.id);
          if (product) trackViewContent(product);
          productViewObserver.unobserve(card);
        });
      },
      { threshold: 0.4 },
    );
  }

  products.forEach((p) => {
    const card = grid.querySelector(`.product-card[data-id="${CSS.escape(p.id)}"]`);
    if (!card) return;
    if (card.hidden || viewedProductIds.has(p.id)) {
      productViewObserver.unobserve(card);
    } else {
      productViewObserver.observe(card);
    }
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function extractProductImages(data) {
  const candidates = [];
  if (Array.isArray(data.images)) {
    data.images.forEach((item) => {
      if (typeof item === "string" && item.trim()) candidates.push(item.trim());
      else if (item && typeof item.url === "string" && item.url.trim()) {
        candidates.push(item.url.trim());
      }
    });
  }
  if (Array.isArray(data.imageUrls)) {
    data.imageUrls.forEach((u) => {
      if (typeof u === "string" && u.trim()) candidates.push(u.trim());
    });
  }
  if (typeof data.imageUrl === "string" && data.imageUrl.trim()) {
    candidates.push(data.imageUrl.trim());
  }
  if (typeof data.image === "string" && data.image.trim()) {
    candidates.push(data.image.trim());
  }

  const unique = [...new Set(candidates)];
  return unique.length ? unique : [PLACEHOLDER_PRODUCT_IMAGE];
}

function normalizeProductPricing(rawData = {}, sellingPrice = 0) {
  const price = Number(sellingPrice);
  const rawOriginal = Number(
    rawData.originalPrice ?? rawData.mrp ?? rawData.compareAtPrice,
  );
  const rawPct = Number(rawData.discountPercent ?? rawData.discountPct);
  const rawAmount = Number(rawData.discountAmount ?? rawData.savings);

  let originalPrice = null;
  if (Number.isFinite(rawOriginal) && rawOriginal > price) {
    originalPrice = Number(rawOriginal.toFixed(2));
  } else if (Number.isFinite(rawAmount) && rawAmount > 0) {
    originalPrice = Number((price + rawAmount).toFixed(2));
  } else if (Number.isFinite(rawPct) && rawPct > 0 && rawPct < 95) {
    originalPrice = Number((price / (1 - rawPct / 100)).toFixed(2));
  }

  let discountAmount = 0;
  if (originalPrice !== null && originalPrice > price) {
    discountAmount = Number((originalPrice - price).toFixed(2));
  } else if (Number.isFinite(rawAmount) && rawAmount > 0) {
    discountAmount = Number(rawAmount.toFixed(2));
  }

  const discountPercent =
    originalPrice !== null && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : Number.isFinite(rawPct) && rawPct > 0 && rawPct < 100
        ? Math.round(rawPct)
        : 0;

  const explicitLabel = String(
    rawData.discountLabel ?? rawData.offerLabel ?? "",
  ).trim();
  const discountLabel =
    explicitLabel || (discountPercent > 0 ? `${discountPercent}% OFF` : "");

  return {
    originalPrice,
    discountAmount,
    discountPercent,
    discountLabel,
  };
}

function normalizeFirestoreProduct(docSnap) {
  const data = docSnap.data() || {};
  if (data.active === false) return null;

  const price = Number(data.price);
  if (!Number.isFinite(price) || price <= 0) return null;

  const hasZeroStock =
    (typeof data.stock === "number" && data.stock <= 0) ||
    (typeof data.stockQty === "number" && data.stockQty <= 0) ||
    (typeof data.stockCount === "number" && data.stockCount <= 0);
  const inStock =
    data.inStock !== false &&
    data.outOfStock !== true &&
    !hasZeroStock;

  const category = normalizeCategoryKey(data.category || "home-care");
  const tag = String(data.tag || formatCategoryLabel(category) || "ETHIKAAM")
    .trim()
    .toUpperCase();

  return {
    id: String(data.id || docSnap.id),
    name: String(data.name || "Everyday Essential").trim(),
    category,
    tag,
    price,
    ...normalizeProductPricing(data, price),
    inStock,
    desc: String(data.description ?? data.desc ?? "").trim(),
    images: extractProductImages(data),
    sortOrder: Number.isFinite(Number(data.sortOrder ?? data.order))
      ? Number(data.sortOrder ?? data.order)
      : Number.MAX_SAFE_INTEGER,
  };
}

function formatCategoryLabel(category) {
  if (CATEGORY_LABELS[category]) return CATEGORY_LABELS[category];
  return category.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderUpcomingCategories(activeCategories) {
  const upcomingEl = document.getElementById("upcomingCategories");
  if (!upcomingEl) return;

  const activeSet = new Set(activeCategories);
  const upcoming = PLANNED_CATEGORIES.filter(
    (cat) =>
      !activeSet.has(cat.key) &&
      !cat.aliases.some((alias) => activeSet.has(alias)),
  ).map((cat) => cat.label);

  upcoming.push("More Coming Soon");
  upcomingEl.textContent = "";
  const label = document.createElement("strong");
  label.textContent = "Expanding soon: ";
  upcomingEl.appendChild(label);
  upcomingEl.appendChild(document.createTextNode(upcoming.join(" · ")));
  upcomingEl.hidden = false;
}

function renderCategoryFilters() {
  if (!filtersContainer) return;
  const activeBefore =
    filtersContainer.querySelector(".filter.active")?.dataset.filter || "all";
  const categories = ["all", ...new Set(products.map((p) => p.category).filter(Boolean))];
  const nextActive = categories.includes(activeBefore) ? activeBefore : "all";

  filtersContainer.innerHTML = categories
    .map(
      (cat) =>
        `<button type="button" class="filter${cat === nextActive ? " active" : ""}" data-filter="${escapeHtml(cat)}">${escapeHtml(formatCategoryLabel(cat))}</button>`,
    )
    .join("");

  renderUpcomingCategories(categories);
}

function wireProductCarousel(card, p) {
  const track = card.querySelector(".product-gallery-track");
  if (!track || p.images.length <= 1) return;

  const dots = [...card.querySelectorAll(".image-dots button")];
  const statusEl = card.querySelector(".carousel-status");
  const prevBtn = card.querySelector('[data-carousel-dir="-1"]');
  const nextBtn = card.querySelector('[data-carousel-dir="1"]');

  let rafId = 0;
  let settleTimer = 0;
  let pendingIndex = null;
  let lastSettledIndex = 0;
  let activeIndex = 0;
  let pointerStartX = 0;
  let pointerStartY = 0;

  const setActiveDot = (index) => {
    if (index === activeIndex) return;
    activeIndex = index;
    dots.forEach((dot, i) => {
      const isCurrent = i === index;
      dot.classList.toggle("active", isCurrent);
      dot.setAttribute("aria-current", isCurrent ? "true" : "false");
    });
  };

  const getNearestIndex = () => {
    const slideWidth = track.clientWidth || 1;
    return Math.max(
      0,
      Math.min(p.images.length - 1, Math.round(track.scrollLeft / slideWidth)),
    );
  };

  const scrollToSlide = (targetIndex) => {
    const count = p.images.length;
    const normalized = ((targetIndex % count) + count) % count;
    pendingIndex = normalized;
    setActiveDot(normalized);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    track.scrollTo({
      left: normalized * track.clientWidth,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  const handleSettle = () => {
    const settled = pendingIndex !== null ? pendingIndex : getNearestIndex();
    pendingIndex = null;
    setActiveDot(settled);
    if (settled !== lastSettledIndex) {
      lastSettledIndex = settled;
      if (statusEl) {
        statusEl.textContent = `Image ${settled + 1} of ${p.images.length}`;
      }
    }
  };

  track.addEventListener("pointerdown", (e) => {
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
  });

  track.addEventListener("pointerup", (e) => {
    if (
      Math.abs(e.clientX - pointerStartX) > 8 ||
      Math.abs(e.clientY - pointerStartY) > 8
    ) {
      card.dataset.suppressClick = "1";
      setTimeout(() => delete card.dataset.suppressClick, 120);
    }
  });

  track.addEventListener(
    "scroll",
    () => {
      if (pendingIndex !== null) return;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        setActiveDot(getNearestIndex());
      });
    },
    { passive: true },
  );

  if ("onscrollend" in window) {
    track.addEventListener("scrollend", handleSettle);
  } else {
    track.addEventListener(
      "scroll",
      () => {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(handleSettle, 140);
      },
      { passive: true },
    );
  }

  prevBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    trackViewContent(p);
    const base = pendingIndex !== null ? pendingIndex : getNearestIndex();
    scrollToSlide(base - 1);
  });

  nextBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    trackViewContent(p);
    const base = pendingIndex !== null ? pendingIndex : getNearestIndex();
    scrollToSlide(base + 1);
  });

  dots.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      trackViewContent(p);
      scrollToSlide(Number(btn.dataset.image));
    });
  });
}

function buildProductCard(p) {
  const isOutOfStock = p.inStock === false;
  const card = document.createElement("article");
  card.className = isOutOfStock
    ? "product-card is-out-of-stock"
    : "product-card";
  card.dataset.id = p.id;
  card.dataset.category = p.category;

  const hasMultipleImages = p.images.length > 1;
  const safeName = escapeHtml(p.name);
  const safeTag = escapeHtml(p.tag);
  const safeDesc = escapeHtml(p.desc);
  const safeId = escapeHtml(p.id);

  const pricing = normalizeProductPricing(p, p.price);
  const hasOriginalPrice =
    Number.isFinite(pricing.originalPrice) && pricing.originalPrice > Number(p.price);
  const hasDiscountAmount =
    Number.isFinite(pricing.discountAmount) && pricing.discountAmount > 0;
  const hasDiscountLabel = Boolean(pricing.discountLabel);
  const showDiscountRow = hasDiscountLabel || hasDiscountAmount;
  const safeDiscountLabel = escapeHtml(
    pricing.discountLabel || (hasDiscountAmount ? "DISCOUNT" : ""),
  );

  card.innerHTML = `
    <div class="product-image"${hasMultipleImages ? ` role="region" aria-roledescription="carousel" aria-label="${safeName} images"` : ""}>
      <div class="card-badges">
        <span class="category-pill">${safeTag}</span>
        <span class="stock-badge"${isOutOfStock ? "" : " hidden"}>OUT OF STOCK</span>
      </div>

      ${
        hasMultipleImages
          ? `<div class="carousel-controls">
              <button type="button" class="carousel-btn prev" data-carousel-dir="-1" aria-label="Previous ${safeName} image">‹</button>
              <button type="button" class="carousel-btn next" data-carousel-dir="1" aria-label="Next ${safeName} image">›</button>
            </div>`
          : ""
      }

      <div class="product-gallery-track" tabindex="0" role="group" aria-label="${safeName} gallery">
        ${p.images
          .map(
            (imgSrc, i) => `
          <div class="product-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${p.images.length}">
            <img
              src="${escapeHtml(imgSrc)}"
              alt="${safeName}${hasMultipleImages ? ` view ${i + 1}` : ""}"
              loading="lazy"
              decoding="async"
            />
          </div>
        `,
          )
          .join("")}
      </div>

      ${hasMultipleImages ? `<p class="visually-hidden carousel-status" role="status" aria-live="polite"></p>` : ""}

      ${
        hasMultipleImages
          ? `<div class="image-dots" aria-label="Choose product image">
              ${p.images
                .map(
                  (_, i) => `
                <button type="button"
                  class="${i === 0 ? "active" : ""}"
                  aria-current="${i === 0 ? "true" : "false"}"
                  aria-label="View ${safeName} image ${i + 1}"
                  data-image="${i}">
                </button>
              `,
                )
                .join("")}
            </div>`
          : ""
      }
    </div>

    <div class="product-info">
      <div class="product-title-row">
        <h3>${safeName}</h3>
        <div class="price-block">
          <span class="price">${money(p.price)}</span>
          ${hasOriginalPrice ? `<s class="original-price"><span class="visually-hidden">Original price: </span>${money(pricing.originalPrice)}</s>` : ""}
        </div>
      </div>

      ${
        showDiscountRow
          ? `<div class="discount-row">
              ${safeDiscountLabel ? `<span class="discount-badge">${safeDiscountLabel}</span>` : ""}
              ${hasDiscountAmount ? `<span class="discount-amount">Save ${money(pricing.discountAmount)}</span>` : ""}
            </div>`
          : ""
      }

      <div class="product-desc-wrap">
        <p class="product-desc" id="desc-${safeId}">${safeDesc}</p>
        <button
          type="button"
          class="read-more-btn"
          aria-expanded="false"
          aria-controls="desc-${safeId}"
          hidden
        >Read more</button>
      </div>

      <div class="product-bottom" hidden>
        <span class="qty-label">QUANTITY</span>

        <div class="qty-control">
          <button type="button" data-change="-1" aria-label="Decrease ${safeName} quantity">−</button>
          <span id="qty-${safeId}">0</span>
          <button type="button" class="plus" data-change="1" aria-label="Increase ${safeName} quantity">+</button>
        </div>
      </div>

      <div class="select-hint"${isOutOfStock ? " hidden" : ""}>
        Click to select
      </div>

      <div class="out-of-stock-hint"${isOutOfStock ? "" : " hidden"}>
        Out of stock
      </div>
    </div>
  `;

  const readMoreBtn = card.querySelector(".read-more-btn");
  const descEl = card.querySelector(".product-desc");
  if (readMoreBtn && descEl) {
    readMoreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isExpanded = descEl.classList.toggle("is-expanded");
      readMoreBtn.setAttribute("aria-expanded", String(isExpanded));
      readMoreBtn.textContent = isExpanded ? "Show less" : "Read more";
    });
  }

  // Clicking the card selects or deselects it without interfering with swipes or buttons.
  card.addEventListener("click", (e) => {
    if (card.dataset.suppressClick === "1") {
      delete card.dataset.suppressClick;
      return;
    }
    if (
      e.target.closest(".qty-control") ||
      e.target.closest(".image-dots") ||
      e.target.closest(".carousel-controls") ||
      e.target.closest(".read-more-btn")
    ) {
      return;
    }

    trackViewContent(p);
    if (p.inStock === false) {
      showToast(`${p.name} is currently out of stock.`);
      return;
    }

    const wasSelected = Boolean(selectedProducts[p.id]);
    selectedProducts[p.id] = !wasSelected;
    quantities[p.id] = selectedProducts[p.id] ? 1 : 0;

    if (!wasSelected && selectedProducts[p.id]) {
      trackAddToCart(p, 1);
    }

    updateProductCard(p.id);
    renderOrder();
  });

  // Quantity controls.
  card.querySelectorAll("[data-change]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      changeQty(p.id, Number(btn.dataset.change));
    });
  });

  wireProductCarousel(card, p);

  return card;
}

function updateProductCard(id) {
  const card = grid.querySelector(`.product-card[data-id="${CSS.escape(id)}"]`);
  if (!card) return;

  const product = products.find((item) => item.id === id);
  const isOutOfStock = product?.inStock === false;
  const isSelected = !isOutOfStock && Boolean(selectedProducts[id]);

  card.classList.toggle("is-out-of-stock", isOutOfStock);
  card.classList.toggle("selected", isSelected);

  const stockBadge = card.querySelector(".stock-badge");
  const bottom = card.querySelector(".product-bottom");
  const hint = card.querySelector(".select-hint");
  const outOfStockHint = card.querySelector(".out-of-stock-hint");
  const qtyEl = card.querySelector(`#qty-${CSS.escape(id)}`);

  if (stockBadge) stockBadge.hidden = !isOutOfStock;
  if (bottom) bottom.hidden = isOutOfStock || !isSelected;
  if (hint) hint.hidden = isOutOfStock || isSelected;
  if (outOfStockHint) outOfStockHint.hidden = !isOutOfStock;
  if (qtyEl) qtyEl.textContent = isOutOfStock ? 0 : quantities[id];
}

let descResizeObserver = null;

function syncDescriptionToggle(card) {
  const desc = card?.querySelector(".product-desc");
  const btn = card?.querySelector(".read-more-btn");
  if (!desc || !btn || card.hidden) return;

  if (desc.classList.contains("is-expanded")) {
    btn.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    btn.textContent = "Show less";
    return;
  }

  // Only show the Read more toggle when text overflows the 3-line clamp.
  const overflows = desc.scrollHeight > desc.clientHeight + 2;
  btn.hidden = !overflows;
  btn.setAttribute("aria-expanded", "false");
  btn.textContent = "Read more";
}

function syncDescriptionToggles() {
  if (!grid || typeof grid.querySelectorAll !== "function") return;
  const cards = grid.querySelectorAll(".product-card");
  if (typeof cards?.forEach === "function") {
    cards.forEach((card) => syncDescriptionToggle(card));
  }
}

function ensureDescriptionResizeObserver() {
  if (
    descResizeObserver ||
    typeof ResizeObserver !== "function" ||
    !grid
  ) {
    return;
  }
  descResizeObserver = new ResizeObserver(() => {
    syncDescriptionToggles();
  });
  descResizeObserver.observe(grid);
}

function renderProducts(filter = "all", rebuild = false) {
  if (rebuild) {
    productViewObserver?.disconnect();
    grid.innerHTML = "";
  }

  if (!grid.children.length) {
    const fragment = document.createDocumentFragment();
    products.forEach((p) => {
      fragment.appendChild(buildProductCard(p));
    });
    grid.appendChild(fragment);
  }

  products.forEach((p) => {
    const card = grid.querySelector(`.product-card[data-id="${CSS.escape(p.id)}"]`);
    if (!card) return;
    card.hidden = !(filter === "all" || p.category === filter);
    updateProductCard(p.id);
  });

  ensureDescriptionResizeObserver();
  syncDescriptionToggles();
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(syncDescriptionToggles);
  }
  observeProductCardViews();
  observeScrollReveals();
}

if (typeof document !== "undefined" && document.fonts?.ready?.then) {
  document.fonts.ready.then(() => {
    syncDescriptionToggles();
  });
}

let scrollRevealObserver = null;

function observeScrollReveals() {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    typeof document.querySelectorAll !== "function"
  ) {
    return;
  }

  const supportsScrollDriven =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("(animation-timeline: view()) and (animation-range: entry)");
  const prefersMotion = window.matchMedia?.(
    "(prefers-reduced-motion: no-preference)",
  )?.matches;

  if (
    supportsScrollDriven ||
    !prefersMotion ||
    !("IntersectionObserver" in window)
  ) {
    return;
  }

  document.documentElement?.classList?.add("has-scroll-reveal");

  if (!scrollRevealObserver) {
    scrollRevealObserver = new window.IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          scrollRevealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.12 },
    );
  }

  document
    .querySelectorAll(
      ".section-heading, .product-card, .step-card, .info-panel, .faq-item, .site-footer",
    )
    .forEach((el) => {
      if (el.hidden || el.classList.contains("is-revealed")) return;
      el.setAttribute("data-reveal", "");
      scrollRevealObserver.observe(el);
    });
}

async function loadProducts() {
  grid.innerHTML =
    '<div class="products-loading" role="status">Loading available products…</div>';

  let loaded = [];
  try {
    const snapshot = await getDocs(collection(db, "products"));
    loaded = snapshot.docs
      .map(normalizeFirestoreProduct)
      .filter(Boolean)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    console.warn("Could not load products from Firestore, using fallback catalog:", error);
  }

  products = (loaded.length ? loaded : fallbackProducts).map((p) => ({
    ...p,
    ...normalizeProductPricing(p, p.price),
  }));
  quantities = Object.fromEntries(
    products.map((p) => [p.id, p.inStock === false ? 0 : quantities[p.id] || 0]),
  );
  selectedProducts = Object.fromEntries(
    products.map((p) => [p.id, p.inStock !== false && quantities[p.id] > 0]),
  );

  renderCategoryFilters();
  const activeFilter =
    filtersContainer?.querySelector(".filter.active")?.dataset.filter || "all";
  renderProducts(activeFilter, true);
  renderOrder();
}

function changeQty(id, delta) {
  const product = products.find((item) => item.id === id);
  if (product?.inStock === false) {
    quantities[id] = 0;
    selectedProducts[id] = false;
    updateProductCard(id);
    renderOrder();
    if (delta > 0) showToast(`${product.name} is currently out of stock.`);
    return;
  }

  const prevQty = quantities[id] || 0;
  quantities[id] = Math.max(0, prevQty + delta);
  selectedProducts[id] = quantities[id] > 0;

  if (prevQty === 0 && quantities[id] > 0 && product) {
    trackViewContent(product);
    trackAddToCart(product, quantities[id]);
  }

  updateProductCard(id);
  renderOrder();
}

function updateBuyNowBar(count, total) {
  if (!buyNowBar) return;
  if (buyNowCount) {
    buyNowCount.textContent = `${count} ${count === 1 ? "item" : "items"} selected`;
  }
  if (buyNowTotal) {
    buyNowTotal.textContent = money(total);
  }
  const isStackedMobile =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 800px)")?.matches;
  const shouldHideForFormView = isStackedMobile && isCheckoutFormInView;
  const shouldShow =
    count > 0 && !checkoutForm?.hidden && !shouldHideForFormView;
  buyNowBar.hidden = !shouldShow;
}

function renderOrder() {
  const chosen = getChosenProducts();
  const count = chosen.reduce((sum, p) => sum + quantities[p.id], 0);
  const total = chosen.reduce((sum, p) => sum + p.price * quantities[p.id], 0);
  document.getElementById("itemCount").textContent =
    `${count} ${count === 1 ? "item" : "items"}`;
  document.getElementById("orderTitle").textContent = count
    ? "Your selected items"
    : "Start your order";
  document.getElementById("orderTotal").textContent = money(total);
  updateBuyNowBar(count, total);

  if (!chosen.length) {
    orderLines.innerHTML =
      '<div class="empty-state"><span>＋</span><p>Your basket is waiting.</p><small>Select products from the catalogue to get started.</small></div>';
    return;
  }

  orderLines.querySelector(".empty-state")?.remove();

  const chosenIds = new Set(chosen.map((p) => p.id));
  orderLines.querySelectorAll(".order-line").forEach((line) => {
    if (!chosenIds.has(line.dataset.id)) {
      line.remove();
    }
  });

  chosen.forEach((p) => {
    let line = orderLines.querySelector(`.order-line[data-id="${CSS.escape(p.id)}"]`);
    const qty = quantities[p.id];
    const lineTotal = money(p.price * qty);
    const safeName = escapeHtml(p.name);
    const safeId = escapeHtml(p.id);
    const safeThumb = escapeHtml(p.images[0]);

    if (!line) {
      line = document.createElement("div");
      line.className = "order-line";
      line.dataset.id = p.id;
      line.innerHTML = `
        <div class="checkout-item-left">
          <img class="checkout-thumb" src="${safeThumb}" alt="">
          <div>
            <div class="checkout-item-name">${safeName}</div>
            <small>${money(p.price)} each</small>
          </div>
        </div>
        <div class="checkout-controls">
          <button type="button" data-order-change="-1" data-id="${safeId}" aria-label="Decrease ${safeName} quantity">−</button>
          <span class="order-line-qty">${qty}</span>
          <button type="button" data-order-change="1" data-id="${safeId}" aria-label="Increase ${safeName} quantity">+</button>
        </div>
        <strong class="order-line-total">${lineTotal}</strong>
      `;
      line
        .querySelectorAll("[data-order-change]")
        .forEach((btn) =>
          btn.addEventListener("click", () =>
            changeQty(btn.dataset.id, Number(btn.dataset.orderChange)),
          ),
        );
      orderLines.appendChild(line);
    } else {
      line.querySelector(".order-line-qty").textContent = qty;
      line.querySelector(".order-line-total").textContent = lineTotal;
    }
  });
}
document.getElementById("filters").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-filter]");
  if (!btn) return;
  document
    .querySelectorAll(".filter")
    .forEach((b) => b.classList.toggle("active", b === btn));
  renderProducts(btn.dataset.filter);
});
function setLocation(lat, lng) {
  selectedCoords = { lat, lng };
  const embedUrl = `https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`;
  const mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;

  document.getElementById("locationStatus").textContent = "Location added ✓";
  document.getElementById("locateBtn").innerHTML =
    "<span>◎</span> Change location";
  document.getElementById("mapWrap").hidden = false;
  document.getElementById("mapFrame").src = embedUrl;
  document.getElementById("openMap").href = mapsUrl;

  const dialogStatus = document.getElementById("dialogLocationStatus");
  const dialogLocate = document.getElementById("dialogLocateBtn");
  const dialogMapWrap = document.getElementById("dialogMapWrap");
  const dialogMapFrame = document.getElementById("dialogMapFrame");
  const dialogOpenMap = document.getElementById("dialogOpenMap");
  const dialogConfirmBtn = document.getElementById("dialogConfirmOrderBtn");
  if (dialogStatus) dialogStatus.textContent = "Location added ✓";
  if (dialogLocate) {
    dialogLocate.innerHTML = "<span>◎</span> Re-detect current location";
  }
  if (dialogMapWrap) dialogMapWrap.hidden = false;
  if (dialogMapFrame) dialogMapFrame.src = embedUrl;
  if (dialogOpenMap) dialogOpenMap.href = mapsUrl;
  if (dialogConfirmBtn) dialogConfirmBtn.disabled = false;
}

function clearLocationState() {
  selectedCoords = null;
  document.getElementById("mapWrap").hidden = true;
  document.getElementById("locationStatus").textContent = "Not added yet";
  document.getElementById("locateBtn").innerHTML =
    "<span>◎</span> Use my current location";
  document.getElementById("mapFrame").src = "";

  const dialogStatus = document.getElementById("dialogLocationStatus");
  const dialogLocate = document.getElementById("dialogLocateBtn");
  const dialogMapWrap = document.getElementById("dialogMapWrap");
  const dialogMapFrame = document.getElementById("dialogMapFrame");
  const dialogOpenMap = document.getElementById("dialogOpenMap");
  const dialogConfirmBtn = document.getElementById("dialogConfirmOrderBtn");
  if (dialogStatus) dialogStatus.textContent = "Not added yet";
  if (dialogLocate) {
    dialogLocate.innerHTML = "<span>◎</span> Use my current location";
  }
  if (dialogMapWrap) dialogMapWrap.hidden = true;
  if (dialogMapFrame) dialogMapFrame.src = "";
  if (dialogOpenMap) dialogOpenMap.removeAttribute("href");
  if (dialogConfirmBtn) dialogConfirmBtn.disabled = true;
}

function parseLocationInput(raw) {
  const value = String(raw || "").trim();
  if (!value) {
    return { error: "Paste a Google Maps link or latitude, longitude." };
  }
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(value)) {
    return {
      error:
        "Please open that short link in your browser and paste the full Google Maps URL or coordinates (e.g. 11.6854, 76.1320).",
    };
  }

  const patterns = [
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/,
  ];

  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return { lat, lng };
      }
    }
  }

  return {
    error:
      "Could not read coordinates. Paste a Google Maps link or enter latitude, longitude (e.g. 11.6854, 76.1320).",
  };
}

function requestCurrentLocation(statusEl, onSuccess) {
  if (!navigator.geolocation) {
    if (statusEl) statusEl.textContent = "Location not supported";
    showToast("Location is not supported by this browser.");
    return;
  }
  if (statusEl) statusEl.textContent = "Finding location…";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      setLocation(pos.coords.latitude, pos.coords.longitude);
      onSuccess?.();
    },
    () => {
      if (statusEl) statusEl.textContent = "Could not access location";
      showToast("Please allow location access in your browser.");
    },
    { enableHighAccuracy: true, timeout: 12000 },
  );
}

document.getElementById("locateBtn").addEventListener("click", () => {
  trackInitiateCheckout();
  if (selectedCoords) {
    openLocationDialog("edit");
  } else {
    requestCurrentLocation(document.getElementById("locationStatus"));
  }
});

document.getElementById("changeLocationBtn")?.addEventListener("click", () => {
  openLocationDialog("edit");
});

document.getElementById("clearLocation").addEventListener("click", () => {
  clearLocationState();
});
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2800);
}

const checkoutForm = document.getElementById("checkoutForm");
const checkoutFeedback = document.getElementById("checkoutFeedback");
const orderConfirmation = document.getElementById("orderConfirmation");
const submitOrderBtn = document.getElementById("submitOrderBtn");
const buyNowBar = document.getElementById("buyNowBar");
const buyNowBtn = document.getElementById("buyNowBtn");
const buyNowCount = document.getElementById("buyNowCount");
const buyNowTotal = document.getElementById("buyNowTotal");
let isCheckoutFormInView = false;

buyNowBtn?.addEventListener("click", () => {
  trackInitiateCheckout();
  const detailTarget = checkoutForm || document.getElementById("order");
  const reducedMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  )?.matches;
  detailTarget?.scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",
    block: "start",
  });
  const nameInput = document.getElementById("customerName");
  if (nameInput) {
    setTimeout(
      () => nameInput.focus({ preventScroll: true }),
      reducedMotion ? 0 : 380,
    );
  }
});

if (
  checkoutForm &&
  typeof window !== "undefined" &&
  "IntersectionObserver" in window
) {
  const checkoutObserver = new window.IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        isCheckoutFormInView =
          entry.isIntersecting && entry.intersectionRatio >= 0.2;
        const chosen = getChosenProducts();
        const count = chosen.reduce((sum, p) => sum + quantities[p.id], 0);
        const total = chosen.reduce(
          (sum, p) => sum + p.price * quantities[p.id],
          0,
        );
        updateBuyNowBar(count, total);
      });
    },
    { threshold: [0, 0.2] },
  );
  checkoutObserver.observe(checkoutForm);
}
const locationDialog = document.getElementById("locationDialog");
const locationDialogTitle = document.getElementById("locationDialogTitle");
const locationDialogDesc = document.getElementById("locationDialogDesc");
const dialogAddressInput = document.getElementById("dialogAddressInput");
const dialogLocateBtn = document.getElementById("dialogLocateBtn");
const dialogLocationStatus = document.getElementById("dialogLocationStatus");
const dialogConfirmOrderBtn = document.getElementById("dialogConfirmOrderBtn");
const dialogSkipOrderBtn = document.getElementById("dialogSkipOrderBtn");
const dialogCloseBtn = document.getElementById("dialogCloseBtn");
const manualLocationDetails = document.getElementById("manualLocationDetails");
const manualLocationInput = document.getElementById("manualLocationInput");
const applyManualLocationBtn = document.getElementById("applyManualLocationBtn");
const manualLocationError = document.getElementById("manualLocationError");
const dialogClearLocationBtn = document.getElementById("dialogClearLocationBtn");

let lastSubmittedAt = 0;
let locationDialogMode = "submit";

function openLocationDialog(mode = "submit") {
  if (!locationDialog) return;
  locationDialogMode = mode;

  const isEdit = mode === "edit";
  if (locationDialogTitle) {
    locationDialogTitle.textContent = isEdit
      ? "Change delivery location"
      : "Select your current location";
  }
  if (locationDialogDesc) {
    locationDialogDesc.textContent = isEdit
      ? "Re-detect your GPS pin, paste a Google Maps link or coordinates, or refine your delivery address."
      : "You haven’t added your current GPS location yet. Detect your location now or enter a Google Maps link so our delivery team can find your address easily.";
  }
  if (dialogConfirmOrderBtn) {
    dialogConfirmOrderBtn.innerHTML = isEdit
      ? "<span>✓</span> Save location"
      : "<span>↗</span> Confirm location &amp; send on WhatsApp";
    dialogConfirmOrderBtn.disabled = !selectedCoords;
  }
  if (dialogSkipOrderBtn) {
    dialogSkipOrderBtn.textContent = isEdit
      ? "Cancel"
      : "Skip location & send on WhatsApp";
  }

  if (dialogAddressInput) {
    dialogAddressInput.value = document
      .getElementById("customerAddress")
      .value.trim();
  }
  if (manualLocationError) manualLocationError.hidden = true;
  if (manualLocationInput) manualLocationInput.value = "";
  if (manualLocationDetails) manualLocationDetails.open = false;

  if (selectedCoords) {
    setLocation(selectedCoords.lat, selectedCoords.lng);
  } else {
    clearLocationState();
  }

  locationDialog.showModal();
}

if (locationDialog) {
  locationDialog.addEventListener("close", () => {
    locationDialog.returnValue = "";
  });

  // Light-dismiss fallback for browsers without closedby="any"
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (event) => {
      const r = locationDialog.getBoundingClientRect();
      return (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    locationDialog.addEventListener("pointerdown", (event) => {
      pressedOutside = outside(event);
    });
    locationDialog.addEventListener("pointerup", (event) => {
      if (pressedOutside && outside(event)) {
        locationDialog.close("dismiss");
      }
      pressedOutside = false;
    });
  }
}

dialogCloseBtn?.addEventListener("click", () => {
  locationDialog?.close("cancel");
});

dialogLocateBtn?.addEventListener("click", () => {
  requestCurrentLocation(dialogLocationStatus, () => {
    dialogConfirmOrderBtn?.focus();
  });
});

dialogClearLocationBtn?.addEventListener("click", () => {
  clearLocationState();
  showToast("Location removed.");
});

function handleApplyManualLocation() {
  if (!manualLocationInput) return;
  const parsed = parseLocationInput(manualLocationInput.value);
  if (parsed.error) {
    if (manualLocationError) {
      setFieldErrorText(manualLocationError, parsed.error);
      manualLocationError.hidden = false;
    }
    manualLocationInput.focus();
    return;
  }

  if (manualLocationError) manualLocationError.hidden = true;
  setLocation(parsed.lat, parsed.lng);
  showToast("Location updated ✓");
  dialogConfirmOrderBtn?.focus();
}

applyManualLocationBtn?.addEventListener("click", handleApplyManualLocation);
manualLocationInput?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleApplyManualLocation();
  }
});

function syncDialogAddressAndProceed(shouldSubmitOrder) {
  const addressInput = document.getElementById("customerAddress");
  if (dialogAddressInput && addressInput) {
    const edited = dialogAddressInput.value.trim();
    if (edited) {
      addressInput.value = edited;
      syncFieldValidity(addressInput, false);
    }
  }
  if (shouldSubmitOrder && !syncFieldValidity(addressInput, true)) {
    dialogAddressInput?.focus();
    showToast("Please enter a valid delivery address (at least 5 characters).");
    return;
  }
  locationDialog?.close("confirm");
  if (shouldSubmitOrder) {
    submitValidatedOrder();
  }
}

dialogConfirmOrderBtn?.addEventListener("click", () => {
  if (!selectedCoords) {
    showToast("Select or enter a location first.");
    return;
  }
  syncDialogAddressAndProceed(locationDialogMode === "submit");
});

dialogSkipOrderBtn?.addEventListener("click", () => {
  if (locationDialogMode === "edit") {
    locationDialog?.close("cancel");
    return;
  }
  syncDialogAddressAndProceed(true);
});

function setCheckoutFeedback(message = "", type = "info", whatsappFallbackUrl = "") {
  if (!checkoutFeedback) return;
  if (!message) {
    checkoutFeedback.hidden = true;
    checkoutFeedback.textContent = "";
    checkoutFeedback.className = "checkout-feedback";
    return;
  }

  checkoutFeedback.hidden = false;
  checkoutFeedback.className = `checkout-feedback is-${type}`;
  checkoutFeedback.textContent = "";

  const msgSpan = document.createElement("span");
  msgSpan.textContent = message;
  checkoutFeedback.appendChild(msgSpan);

  if (whatsappFallbackUrl) {
    const link = document.createElement("a");
    link.href = whatsappFallbackUrl;
    link.target = "_blank";
    link.rel = "noopener";
    link.className = "feedback-wa-link";
    link.textContent = "Send order on WhatsApp instead ↗";
    checkoutFeedback.appendChild(link);
  }
}

function validatePhone(rawPhone) {
  const compact = rawPhone.replace(/[\s\-()]/g, "");
  const digits = compact.replace(/^\+/, "");
  if (!/^\+?\d{10,15}$/.test(compact)) return false;
  if (digits.length < 10 || digits.length > 15) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  return true;
}

function setFieldErrorText(errorEl, message) {
  if (!errorEl) return;
  errorEl.textContent = "";
  if (!message) return;

  const icon = document.createElement("span");
  icon.setAttribute("role", "img");
  icon.setAttribute("aria-label", "Error");
  icon.textContent = "⚠";

  errorEl.appendChild(icon);
  errorEl.appendChild(document.createTextNode(` ${message}`));
}

function syncFieldValidity(el, showErrors = false) {
  if (!el?.matches?.("input, textarea")) return true;
  const value = el.value.trim();
  let errorMsg = "";

  if (el.id === "customerName") {
    if (!value) {
      errorMsg = "Please enter your full name.";
    } else if (value.length < 2 || value.length > 120) {
      errorMsg = "Name must be between 2 and 120 characters.";
    } else if (!/\p{L}/u.test(value)) {
      errorMsg = "Please enter a valid name using letters.";
    }
  } else if (el.id === "customerPhone") {
    if (!value) {
      errorMsg = "Please enter your mobile number.";
    } else if (!validatePhone(value)) {
      errorMsg = "Enter a valid 10 to 15 digit mobile number (e.g. 98765 43210).";
    }
  } else if (el.id === "customerAddress") {
    if (!value) {
      errorMsg = "Please enter your delivery address.";
    } else if (value.length < 5 || value.length > 500) {
      errorMsg = "Include house name, street, or landmark (at least 5 characters).";
    } else if (!/[\p{L}\p{N}]/u.test(value)) {
      errorMsg = "Please enter a valid delivery address.";
    }
  }

  el.setCustomValidity(errorMsg);
  const isInvalid = Boolean(errorMsg) && (showErrors || el.matches(":user-invalid"));
  const errorEl = el.dataset.error ? document.getElementById(el.dataset.error) : null;

  el.setAttribute("aria-invalid", isInvalid ? "true" : "false");
  el.classList.toggle("is-field-invalid", isInvalid);

  if (errorEl) {
    setFieldErrorText(errorEl, isInvalid ? errorMsg : "");
    errorEl.hidden = !isInvalid;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorEl.id);
    if (isInvalid) ids.push(errorEl.id);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  }

  return !errorMsg;
}

checkoutForm.addEventListener("focusin", () => {
  trackInitiateCheckout();
});

checkoutForm.querySelectorAll("input, textarea").forEach((el) => {
  el.setAttribute("aria-invalid", "false");
  el.addEventListener("blur", () => syncFieldValidity(el, true));
  el.addEventListener("input", () => {
    trackInitiateCheckout();
    if (el.getAttribute("aria-invalid") === "true") {
      syncFieldValidity(el, true);
    } else {
      el.setCustomValidity("");
    }
  });
});

document.getElementById("placeAnotherBtn").addEventListener("click", () => {
  products.forEach((p) => {
    quantities[p.id] = 0;
    selectedProducts[p.id] = false;
  });
  addedToCartProductIds.clear();
  checkoutInitiated = false;
  const activeFilter =
    document.querySelector(".filter.active")?.dataset.filter || "all";
  renderProducts(activeFilter);
  renderOrder();

  checkoutForm.reset();
  checkoutForm.querySelectorAll("input, textarea").forEach((el) => {
    el.setCustomValidity("");
    el.setAttribute("aria-invalid", "false");
    el.classList.remove("is-field-invalid");
    if (el.dataset.error) {
      const errEl = document.getElementById(el.dataset.error);
      if (errEl) errEl.hidden = true;
    }
  });

  clearLocationState();

  setCheckoutFeedback("");
  orderConfirmation.hidden = true;
  checkoutForm.hidden = false;
  document.getElementById("catalogue").scrollIntoView();
});

function validateCheckoutInputs() {
  const chosen = getChosenProducts();
  if (!chosen.length) {
    setCheckoutFeedback(
      "Please add at least one product before placing your order.",
      "error",
    );
    showToast("Please add at least one product.");
    document.getElementById("catalogue").scrollIntoView();
    return false;
  }

  const nameInput = document.getElementById("customerName");
  const phoneInput = document.getElementById("customerPhone");
  const addressInput = document.getElementById("customerAddress");

  const validName = syncFieldValidity(nameInput, true);
  const validPhone = syncFieldValidity(phoneInput, true);
  const validAddress = syncFieldValidity(addressInput, true);

  if (!validName || !validPhone || !validAddress) {
    const firstInvalid = [nameInput, phoneInput, addressInput].find(
      (el) => el.getAttribute("aria-invalid") === "true",
    );
    firstInvalid?.focus();
    setCheckoutFeedback("Please fix the highlighted customer details.", "error");
    showToast("Please check your name, mobile number, and address.");
    return false;
  }

  if (Date.now() - lastSubmittedAt < 5000) {
    setCheckoutFeedback(
      "Please wait a few seconds before submitting another order.",
      "error",
    );
    return false;
  }

  return true;
}

async function submitValidatedOrder() {
  if (!validateCheckoutInputs()) return;
  if (submitOrderBtn?.disabled) return;

  const chosen = getChosenProducts();
  const nameInput = document.getElementById("customerName");
  const phoneInput = document.getElementById("customerPhone");
  const addressInput = document.getElementById("customerAddress");

  const name = nameInput.value.trim();
  const phone = phoneInput.value.replace(/[\s\-()]/g, "").trim();
  const address = addressInput.value.trim();

  const orderItems = chosen.map((p) => {
    const qty = Number.parseInt(quantities[p.id], 10);
    const unitPrice = Number(p.price);
    const itemTotal = Number((unitPrice * qty).toFixed(2));
    return {
      id: String(p.id),
      name: String(p.name),
      quantity: qty,
      price: unitPrice,
      lineTotal: itemTotal,
    };
  });

  const total = Number(
    orderItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2),
  );

  const hasValidCoords =
    selectedCoords !== null &&
    typeof selectedCoords.lat === "number" &&
    Number.isFinite(selectedCoords.lat) &&
    typeof selectedCoords.lng === "number" &&
    Number.isFinite(selectedCoords.lng);

  const mapUrl = hasValidCoords
    ? `https://www.google.com/maps?q=${selectedCoords.lat},${selectedCoords.lng}`
    : null;

  const orderRef = doc(collection(db, "orders"));
  let orderId = orderRef.id;

  const coreOrderPayload = {
    customerName: name,
    phoneNumber: phone,
    deliveryAddress: address,
    products: orderItems,
    totalAmount: total,
    orderStatus: "Pending",
    createdAt: serverTimestamp(),
  };

  const firestoreOrder = {
    orderId: orderId,
    ...coreOrderPayload,
    deliveryStatus: "Pending",
    paymentStatus: "Pending",
    ...(hasValidCoords
      ? {
          latitude: selectedCoords.lat,
          longitude: selectedCoords.lng,
          mapUrl: mapUrl,
        }
      : {}),
  };

  const getPayloadTypeSummary = (obj) =>
    Object.fromEntries(
      Object.entries(obj).map(([key, val]) => [
        key,
        Array.isArray(val) ? `array(${val.length})` : val === null ? "null" : typeof val,
      ]),
    );

  const hasUndefinedValue = (val) => {
    if (val === undefined || (typeof val === "number" && Number.isNaN(val))) {
      return true;
    }
    if (Array.isArray(val)) return val.some(hasUndefinedValue);
    if (val && typeof val === "object" && Object.getPrototypeOf(val) === Object.prototype) {
      return Object.values(val).some(hasUndefinedValue);
    }
    return false;
  };

  if (
    hasUndefinedValue(firestoreOrder) ||
    typeof firestoreOrder.totalAmount !== "number" ||
    !Number.isFinite(firestoreOrder.totalAmount) ||
    firestoreOrder.totalAmount <= 0 ||
    !Array.isArray(firestoreOrder.products) ||
    firestoreOrder.products.length === 0
  ) {
    console.error("Order validation failed before Firestore write:", {
      collection: "orders",
      orderId,
      types: getPayloadTypeSummary(firestoreOrder),
      payload: firestoreOrder,
    });
    setCheckoutFeedback(
      "Invalid order details detected. Please review your cart and customer details.",
      "error",
    );
    showToast("Please check your order details and try again.");
    return;
  }

  const sheetPayload = {
    orderId: orderId,
    name: name,
    phone: phone,
    address: address,
    products: orderItems,
    total: total,
    latitude: hasValidCoords ? selectedCoords.lat : "",
    longitude: hasValidCoords ? selectedCoords.lng : "",
    mapUrl: mapUrl || "",
  };

  const buildWhatsappUrl = (id = "") => {
    const itemText = chosen
      .map(
        (p) =>
          `• ${p.name} — ${quantities[p.id]} × ${money(p.price)} = ${money(p.price * quantities[p.id])}`,
      )
      .join("\n");

    const orderIdLine = id ? `Order ID: ${id}\n` : "";
    const locationText = mapUrl ? `\nGoogle Maps location: ${mapUrl}` : "";

    const message =
      `Hello ETHIKAAM (ethikaam.com)! I would like to place an order.\n\n` +
      orderIdLine +
      `CUSTOMER DETAILS\n` +
      `Name: ${name}\n` +
      `Mobile number: ${phone}\n` +
      `Delivery address: ${address}${locationText}\n\n` +
      `ORDER DETAILS\n${itemText}\n\n` +
      `Total amount: ${money(total)}\n\n` +
      `Please confirm availability and delivery charges. Thank you!`;

    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  };

  const canOpenWhatsapp = !WHATSAPP_NUMBER.includes("X");
  if (!canOpenWhatsapp) {
    showToast("Please add your WhatsApp number.");
    return;
  }

  const whatsappUrl = buildWhatsappUrl(orderId);

  if (submitOrderBtn) {
    submitOrderBtn.disabled = true;
    submitOrderBtn.setAttribute("aria-busy", "true");
    submitOrderBtn.textContent = "Opening WhatsApp…";
  }

  lastSubmittedAt = Date.now();
  showToast("Opening WhatsApp...");

  // Open WhatsApp in a new tab synchronously (do not pass "noopener" to window.open
  // since the spec returns null for noopener even when the new tab succeeds).
  let whatsappTab = window.open(whatsappUrl, "_blank");
  if (whatsappTab) {
    whatsappTab.opener = null;
  } else {
    const tempLink = document.createElement("a");
    tempLink.href = whatsappUrl;
    tempLink.target = "_blank";
    tempLink.rel = "noopener";
    tempLink.style.display = "none";
    document.body.appendChild(tempLink);
    tempLink.click();
    tempLink.remove();
  }

  document.getElementById("confirmOrderId").textContent = orderId;
  document.getElementById("confirmOrderSummary").textContent =
    `${chosen.reduce((sum, p) => sum + quantities[p.id], 0)} items · Total ${money(total)} · Status: Pending`;

  const confirmWaLink = document.getElementById("confirmWhatsappLink");
  confirmWaLink.href = whatsappUrl;
  confirmWaLink.hidden = false;

  checkoutForm.hidden = true;
  orderConfirmation.hidden = false;
  setCheckoutFeedback("");
  updateBuyNowBar(0, 0);

  trackInitiateCheckout();
  trackLead(orderId, orderItems, total);

  const sendSheetBackup = async (finalOrderId) => {
    if (!GOOGLE_SCRIPT_URL) return;
    try {
      await fetch(GOOGLE_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify({ ...sheetPayload, orderId: finalOrderId }),
      });
    } catch (sheetErr) {
      console.warn("Google Sheet backup warning:", sheetErr);
    }
  };

  // Save to Firebase Firestore (and optional Google Sheets backup) silently in the background.
  const saveInBackground = async () => {
    let savedOrderId = orderId;
    try {
      try {
        await setDoc(orderRef, firestoreOrder);
      } catch (primaryError) {
        if (primaryError?.code !== "permission-denied") {
          throw primaryError;
        }

        console.warn(
          "Primary Firestore write rejected by security rules; retrying with strict 7-field order schema.",
          {
            code: primaryError.code,
            message: primaryError.message,
            path: `orders/${orderId}`,
            fieldTypes: getPayloadTypeSummary(firestoreOrder),
          },
        );

        const fallbackRef = await addDoc(collection(db, "orders"), coreOrderPayload);
        savedOrderId = fallbackRef.id;
        document.getElementById("confirmOrderId").textContent = savedOrderId;
        confirmWaLink.href = buildWhatsappUrl(savedOrderId);
      }

      await sendSheetBackup(savedOrderId);
    } catch (error) {
      console.error("Background Firestore order saving error:", {
        code: error?.code,
        message: error?.message,
        projectId: firebaseConfig.projectId,
        collection: "orders",
        orderId: savedOrderId,
        fieldTypes: getPayloadTypeSummary(firestoreOrder),
        coreFieldTypes: getPayloadTypeSummary(coreOrderPayload),
        rawError: error,
      });
      await sendSheetBackup(savedOrderId);
    }
  };

  saveInBackground();

  if (submitOrderBtn) {
    submitOrderBtn.disabled = false;
    submitOrderBtn.removeAttribute("aria-busy");
    submitOrderBtn.innerHTML = "<span>↗</span> Send order on WhatsApp";
  }
}

checkoutForm.addEventListener("submit", (e) => {
  e.preventDefault();
  setCheckoutFeedback("");
  trackInitiateCheckout();

  if (!validateCheckoutInputs()) return;

  if (!selectedCoords && locationDialog) {
    openLocationDialog("submit");
    return;
  }

  submitValidatedOrder();
});

document.getElementById("year").textContent = new Date().getFullYear();
observeScrollReveals();
renderOrder();
loadProducts();
