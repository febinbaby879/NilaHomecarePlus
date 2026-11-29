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

const products = [
  {
    id: "handwash",
    name: "Rose & Aloe Hand Wash",
    category: "wash",
    tag: "HAND CARE",
    price: 99,
    desc: "A gentle everyday hand wash with a fresh, uplifting fragrance.",
    images: [
      "assets/Modern Hand Wash Splash Advertisement.png",
      "assets/Modern Hand Wash Advertisement.png",
    ],
  },
  {
    id: "dishwash",
    name: "Fresh Dish Wash",
    category: "wash",
    tag: "LAUNDRY",
    price: 149,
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
    category: "wash",
    tag: "LAUNDRY",
    price: 149,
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
    category: "surface",
    tag: "HOME CARE",
    price: 110,
    desc: "A crisp pine fragrance for routine cleaning around the home.",
    images: [
      "assets/Modern Toilet Cleaner Product Poster.png",
      "assets/Modern Phenyl_ Powerful Cleaning.png",
      "assets/Modern Phenyl_ Powerful Cleaning.png",
    ],
  },
  {
    id: "toiletcleaner",
    name: "Power Toilet Cleaner",
    category: "bathroom",
    tag: "BATHROOM",
    price: 95,
    desc: "A practical bathroom-cleaning essential for your home.",
    images: [
      "assets/Modern Toilet Cleaner Product Poster.png",
      "assets/toiletcleaner-2.png",
    ],
  },
];
const quantities = Object.fromEntries(products.map((p) => [p.id, 0]));
let selectedCoords = null;
const money = (n) => "₹" + n.toFixed(2);
const grid = document.getElementById("productGrid");
const orderLines = document.getElementById("orderLines");
// Track selected products separately from their quantities.
const selectedProducts = Object.fromEntries(products.map((p) => [p.id, false]));
function buildProductCard(p) {
  const card = document.createElement("article");
  card.className = "product-card";
  card.dataset.id = p.id;
  card.dataset.category = p.category;

  card.innerHTML = `
    <div class="product-image">
      <span class="category-pill">${p.tag}</span>

      <img id="image-${p.id}"
        src="${p.images[0]}"
        alt="${p.name}" />

      <div class="image-dots">
        ${p.images
          .map(
            (_, i) => `
          <button type="button"
            class="${i === 0 ? "active" : ""}"
            aria-label="View ${p.name} image ${i + 1}"
            data-image="${i}">
          </button>
        `,
          )
          .join("")}
      </div>
    </div>

    <div class="product-info">
      <div class="product-title-row">
        <h3>${p.name}</h3>
        <span class="price">${money(p.price)}</span>
      </div>

      <p class="product-desc">${p.desc}</p>

      <div class="product-bottom" hidden>
        <span class="qty-label">QUANTITY</span>

        <div class="qty-control">
          <button type="button" data-change="-1" aria-label="Decrease ${p.name} quantity">−</button>
          <span id="qty-${p.id}">0</span>
          <button type="button" class="plus" data-change="1" aria-label="Increase ${p.name} quantity">+</button>
        </div>
      </div>

      <div class="select-hint">
        Click to select
      </div>
    </div>
  `;

  // Clicking the entire card selects or deselects it without rebuilding the grid.
  card.addEventListener("click", (e) => {
    if (e.target.closest(".qty-control") || e.target.closest(".image-dots")) {
      return;
    }

    selectedProducts[p.id] = !selectedProducts[p.id];
    quantities[p.id] = selectedProducts[p.id] ? 1 : 0;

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

  // Image gallery.
  card.querySelectorAll(".image-dots button").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();

      const index = Number(btn.dataset.image);
      document.getElementById(`image-${p.id}`).src = p.images[index];

      card.querySelectorAll(".image-dots button").forEach((b, i) => {
        b.classList.toggle("active", i === index);
      });
    });
  });

  return card;
}

function updateProductCard(id) {
  const card = grid.querySelector(`.product-card[data-id="${id}"]`);
  if (!card) return;

  const isSelected = Boolean(selectedProducts[id]);
  card.classList.toggle("selected", isSelected);

  const bottom = card.querySelector(".product-bottom");
  const hint = card.querySelector(".select-hint");
  const qtyEl = card.querySelector(`#qty-${id}`);

  if (bottom) bottom.hidden = !isSelected;
  if (hint) hint.hidden = isSelected;
  if (qtyEl) qtyEl.textContent = quantities[id];
}

function renderProducts(filter = "all") {
  if (!grid.children.length) {
    const fragment = document.createDocumentFragment();
    products.forEach((p) => {
      fragment.appendChild(buildProductCard(p));
    });
    grid.appendChild(fragment);
  }

  products.forEach((p) => {
    const card = grid.querySelector(`.product-card[data-id="${p.id}"]`);
    if (!card) return;
    card.hidden = !(filter === "all" || p.category === filter);
    updateProductCard(p.id);
  });
}

function changeQty(id, delta) {
  quantities[id] = Math.max(0, quantities[id] + delta);
  selectedProducts[id] = quantities[id] > 0;

  updateProductCard(id);
  renderOrder();
}

function renderOrder() {
  const chosen = products.filter((p) => quantities[p.id] > 0);
  const count = chosen.reduce((sum, p) => sum + quantities[p.id], 0);
  const total = chosen.reduce((sum, p) => sum + p.price * quantities[p.id], 0);
  document.getElementById("itemCount").textContent =
    `${count} ${count === 1 ? "item" : "items"}`;
  document.getElementById("orderTitle").textContent = count
    ? "Your favourites"
    : "A fresh start";
  document.getElementById("orderTotal").textContent = money(total);

  if (!chosen.length) {
    orderLines.innerHTML =
      '<div class="empty-state"><span>＋</span><p>Your basket is waiting.</p><small>Add a few home-care favourites to get started.</small></div>';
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
    let line = orderLines.querySelector(`.order-line[data-id="${p.id}"]`);
    const qty = quantities[p.id];
    const lineTotal = money(p.price * qty);

    if (!line) {
      line = document.createElement("div");
      line.className = "order-line";
      line.dataset.id = p.id;
      line.innerHTML = `
        <div class="checkout-item-left">
          <img class="checkout-thumb" src="${p.images[0]}" alt="">
          <div>
            <div class="checkout-item-name">${p.name}</div>
            <small>${money(p.price)} each</small>
          </div>
        </div>
        <div class="checkout-controls">
          <button type="button" data-order-change="-1" data-id="${p.id}" aria-label="Decrease ${p.name} quantity">−</button>
          <span class="order-line-qty">${qty}</span>
          <button type="button" data-order-change="1" data-id="${p.id}" aria-label="Increase ${p.name} quantity">+</button>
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
  document.getElementById("locationStatus").textContent = "Location added ✓";
  document.getElementById("mapWrap").hidden = false;
  document.getElementById("mapFrame").src = embedUrl;
  document.getElementById("openMap").href =
    `https://www.google.com/maps?q=${lat},${lng}`;

  const dialogStatus = document.getElementById("dialogLocationStatus");
  const dialogMapWrap = document.getElementById("dialogMapWrap");
  const dialogMapFrame = document.getElementById("dialogMapFrame");
  const dialogConfirmBtn = document.getElementById("dialogConfirmOrderBtn");
  if (dialogStatus) dialogStatus.textContent = "Location added ✓";
  if (dialogMapWrap) dialogMapWrap.hidden = false;
  if (dialogMapFrame) dialogMapFrame.src = embedUrl;
  if (dialogConfirmBtn) dialogConfirmBtn.disabled = false;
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
  requestCurrentLocation(document.getElementById("locationStatus"));
});

document.getElementById("clearLocation").addEventListener("click", () => {
  selectedCoords = null;
  document.getElementById("mapWrap").hidden = true;
  document.getElementById("locationStatus").textContent = "Not added yet";
  document.getElementById("mapFrame").src = "";

  const dialogStatus = document.getElementById("dialogLocationStatus");
  const dialogMapWrap = document.getElementById("dialogMapWrap");
  const dialogMapFrame = document.getElementById("dialogMapFrame");
  const dialogConfirmBtn = document.getElementById("dialogConfirmOrderBtn");
  if (dialogStatus) dialogStatus.textContent = "Not added yet";
  if (dialogMapWrap) dialogMapWrap.hidden = true;
  if (dialogMapFrame) dialogMapFrame.src = "";
  if (dialogConfirmBtn) dialogConfirmBtn.disabled = true;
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
const locationDialog = document.getElementById("locationDialog");
const dialogAddressInput = document.getElementById("dialogAddressInput");
const dialogLocateBtn = document.getElementById("dialogLocateBtn");
const dialogLocationStatus = document.getElementById("dialogLocationStatus");
const dialogConfirmOrderBtn = document.getElementById("dialogConfirmOrderBtn");
const dialogSkipOrderBtn = document.getElementById("dialogSkipOrderBtn");
const dialogCloseBtn = document.getElementById("dialogCloseBtn");

let lastSubmittedAt = 0;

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

function syncDialogAddressAndSubmit() {
  const addressInput = document.getElementById("customerAddress");
  if (dialogAddressInput && addressInput) {
    const edited = dialogAddressInput.value.trim();
    if (edited) {
      addressInput.value = edited;
    }
  }
  if (!syncFieldValidity(addressInput, true)) {
    dialogAddressInput?.focus();
    showToast("Please enter a valid delivery address (at least 5 characters).");
    return;
  }
  locationDialog?.close("confirm");
  submitValidatedOrder();
}

dialogConfirmOrderBtn?.addEventListener("click", () => {
  if (!selectedCoords) {
    showToast("Tap 'Use my current location' first.");
    return;
  }
  syncDialogAddressAndSubmit();
});

dialogSkipOrderBtn?.addEventListener("click", () => {
  syncDialogAddressAndSubmit();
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

checkoutForm.querySelectorAll("input, textarea").forEach((el) => {
  el.setAttribute("aria-invalid", "false");
  el.addEventListener("blur", () => syncFieldValidity(el, true));
  el.addEventListener("input", () => {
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

  selectedCoords = null;
  document.getElementById("mapWrap").hidden = true;
  document.getElementById("locationStatus").textContent = "Not added yet";
  document.getElementById("mapFrame").src = "";

  setCheckoutFeedback("");
  orderConfirmation.hidden = true;
  checkoutForm.hidden = false;
  document.getElementById("catalogue").scrollIntoView();
});

function validateCheckoutInputs() {
  const chosen = products.filter((p) => quantities[p.id] > 0);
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

  const chosen = products.filter((p) => quantities[p.id] > 0);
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
      `Hello Nila Homeware Plus! I would like to place an order.\n\n` +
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

  if (submitOrderBtn) {
    submitOrderBtn.disabled = true;
    submitOrderBtn.setAttribute("aria-busy", "true");
    submitOrderBtn.textContent = "Saving order…";
  }

  setCheckoutFeedback("Saving your order…", "info");
  showToast("Saving your order...");

  const canOpenWhatsapp = !WHATSAPP_NUMBER.includes("X");
  const whatsappTab = canOpenWhatsapp ? window.open("about:blank", "_blank") : null;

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

      // Fallback when Firebase Console rules only whitelist the 7 core fields
      // (customerName, phoneNumber, deliveryAddress, products, totalAmount, orderStatus, createdAt).
      const fallbackRef = await addDoc(collection(db, "orders"), coreOrderPayload);
      orderId = fallbackRef.id;
    }

    lastSubmittedAt = Date.now();
    await sendSheetBackup(orderId);

    const finalWhatsappUrl = buildWhatsappUrl(orderId);
    document.getElementById("confirmOrderId").textContent = orderId;
    document.getElementById("confirmOrderSummary").textContent =
      `${chosen.reduce((sum, p) => sum + quantities[p.id], 0)} items · Total ${money(total)} · Status: Pending`;

    const confirmWaLink = document.getElementById("confirmWhatsappLink");
    if (canOpenWhatsapp) {
      confirmWaLink.href = finalWhatsappUrl;
      confirmWaLink.hidden = false;
    } else {
      confirmWaLink.hidden = true;
    }

    checkoutForm.hidden = true;
    orderConfirmation.hidden = false;
    setCheckoutFeedback("");
    showToast("Order saved! Opening WhatsApp...");

    if (canOpenWhatsapp) {
      if (whatsappTab && !whatsappTab.closed) {
        whatsappTab.location.href = finalWhatsappUrl;
      } else {
        window.location.href = finalWhatsappUrl;
      }
    }
  } catch (error) {
    console.error("Firestore order saving error:", {
      code: error?.code,
      message: error?.message,
      projectId: firebaseConfig.projectId,
      collection: "orders",
      orderId,
      fieldTypes: getPayloadTypeSummary(firestoreOrder),
      coreFieldTypes: getPayloadTypeSummary(coreOrderPayload),
      rawError: error,
    });
    if (whatsappTab && !whatsappTab.closed) {
      whatsappTab.close();
    }

    const reason =
      error?.code === "permission-denied"
        ? "Order saving was blocked by Firestore security rules. Please publish firestore.rules in Firebase Console → Firestore Database → Rules."
        : "Could not save your order right now. Please check your internet connection and try again.";

    setCheckoutFeedback(
      reason,
      "error",
      canOpenWhatsapp ? buildWhatsappUrl() : "",
    );
    showToast("Could not save order. Please try again.");
  } finally {
    if (submitOrderBtn) {
      submitOrderBtn.disabled = false;
      submitOrderBtn.removeAttribute("aria-busy");
      submitOrderBtn.innerHTML = "<span>↗</span> Place order &amp; send on WhatsApp";
    }
  }
}

checkoutForm.addEventListener("submit", (e) => {
  e.preventDefault();
  setCheckoutFeedback("");

  if (!validateCheckoutInputs()) return;

  if (!selectedCoords && locationDialog) {
    if (dialogAddressInput) {
      dialogAddressInput.value = document
        .getElementById("customerAddress")
        .value.trim();
    }
    if (dialogLocationStatus) {
      dialogLocationStatus.textContent = "Not added yet";
    }
    const dialogMapWrap = document.getElementById("dialogMapWrap");
    if (dialogMapWrap) dialogMapWrap.hidden = true;
    if (dialogConfirmOrderBtn) dialogConfirmOrderBtn.disabled = true;

    locationDialog.showModal();
    return;
  }

  submitValidatedOrder();
});

document.getElementById("year").textContent = new Date().getFullYear();
renderProducts();
renderOrder();
