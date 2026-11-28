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
  document.getElementById("locationStatus").textContent = "Location added ✓";
  document.getElementById("mapWrap").hidden = false;
  document.getElementById("mapFrame").src =
    `https://maps.google.com/maps?q=${lat},${lng}&z=16&output=embed`;
  document.getElementById("openMap").href =
    `https://www.google.com/maps?q=${lat},${lng}`;
}
document.getElementById("locateBtn").addEventListener("click", () => {
  const status = document.getElementById("locationStatus");
  if (!navigator.geolocation) {
    status.textContent = "Location not supported";
    return;
  }
  status.textContent = "Finding location…";
  navigator.geolocation.getCurrentPosition(
    (pos) => setLocation(pos.coords.latitude, pos.coords.longitude),
    () => {
      status.textContent = "Could not access location";
      showToast("Please allow location access in your browser.");
    },
    { enableHighAccuracy: true, timeout: 12000 },
  );
});
document.getElementById("clearLocation").addEventListener("click", () => {
  selectedCoords = null;
  document.getElementById("mapWrap").hidden = true;
  document.getElementById("locationStatus").textContent = "Not added yet";
  document.getElementById("mapFrame").src = "";
});
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2800);
}

document
  .getElementById("checkoutForm")
  .addEventListener("submit", async (e) => {
    e.preventDefault();

    const chosen = products.filter((p) => quantities[p.id] > 0);

    if (!chosen.length) {
      showToast("Please add at least one product.");
      document.getElementById("catalogue").scrollIntoView();
      return;
    }

    const name = document.getElementById("customerName").value.trim();
    const phone = document.getElementById("customerPhone").value.trim();
    const address = document.getElementById("customerAddress").value.trim();

    if (!name || !address) {
      showToast("Please enter your name and delivery address.");
      return;
    }

    if (!selectedCoords) {
      showToast("Please add your current delivery location.");
      return;
    }

    if (!GOOGLE_SCRIPT_URL) {
      showToast("Google Sheets URL is missing.");
      return;
    }

    if (WHATSAPP_NUMBER.includes("X")) {
      showToast("Please add your WhatsApp number.");
      return;
    }

    const total = chosen.reduce(
      (sum, p) => sum + p.price * quantities[p.id],
      0,
    );

    // Prepare order data for Google Sheets.
    const orderData = {
      name: name,
      phone: phone || "Not provided",
      address: address,

      products: chosen.map((p) => ({
        id: p.id,
        name: p.name,
        quantity: quantities[p.id],
        price: p.price,
        lineTotal: p.price * quantities[p.id],
      })),

      total: total,
      latitude: selectedCoords.lat,
      longitude: selectedCoords.lng,
      mapUrl: `https://www.google.com/maps?q=${selectedCoords.lat},${selectedCoords.lng}`,
    };

    // Prepare WhatsApp message.
    const itemText = chosen
      .map(
        (p) =>
          `• ${p.name} — ${quantities[p.id]} × ${money(p.price)} = ${money(p.price * quantities[p.id])}`,
      )
      .join("\n");

    const locationText = `\nGoogle Maps location: ${orderData.mapUrl}`;

    const message =
      `Hello Nila Homeware Plus! I would like to place an order.\n\n` +
      `CUSTOMER DETAILS\n` +
      `Name: ${name}\n` +
      `Contact number: ${phone || "Not provided"}\n` +
      `Delivery address: ${address}${locationText}\n\n` +
      `ORDER DETAILS\n${itemText}\n\n` +
      `Subtotal: ${money(total)}\n\n` +
      `Please confirm availability and delivery charges. Thank you!`;

    const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    if (submitBtn?.disabled) return;
    if (submitBtn) submitBtn.disabled = true;

    // Open WhatsApp tab before the asynchronous request.
    const whatsappTab = window.open("about:blank", "_blank");

    showToast("Saving your order...");

    try {
      // Save order in Google Sheets.
      // no-cors does not allow us to read Google's response.
      await fetch(GOOGLE_SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify(orderData),
      });

      // Continue to WhatsApp.
      if (whatsappTab) {
        whatsappTab.location.href = whatsappUrl;
      } else {
        window.location.href = whatsappUrl;
      }

      showToast("Opening WhatsApp...");
    } catch (error) {
      console.error("Order saving error:", error);

      if (whatsappTab) {
        whatsappTab.location.href = whatsappUrl;
      } else {
        window.location.href = whatsappUrl;
      }

      showToast("Could not confirm order saving. Please contact us.");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

document.getElementById("year").textContent = new Date().getFullYear();
renderProducts();
renderOrder();
