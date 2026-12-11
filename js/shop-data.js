// Bandal Market's catalog, orders and rules, with no page around them.
//
// The page (script.js) and the action bridge (bridge/bridge-actions.js, which runs in a
// hidden frame with no page) both import this module, so a courier asking whether an
// order is ready sees exactly what the customer sees. Reservations are kept in this
// site's own localStorage, which the bridge frame can read too, because it is the same
// origin. In a test, or a browser that blocks storage, they are kept in memory.

export const PRODUCTS = [
  {id: "sourdough", name: "Country sourdough loaf", priceKrw: 7500, weightKg: 0.8, stock: 12,
    note: "Baked this morning. Wrapped in paper."},
  {id: "butter", name: "Sea-salt cultured butter", priceKrw: 9800, weightKg: 0.3, stock: 8,
    note: "Chilled. Bring a cool bag for a long trip."},
  {id: "strawberries", name: "Strawberry box, 500 g", priceKrw: 12900, weightKg: 0.7, stock: 6,
    note: "From the hillside farms. Chilled."},
  {id: "tofu", name: "Handmade tofu, 2 blocks", priceKrw: 4500, weightKg: 0.9, stock: 10,
    note: "Made at 5 a.m. Keep chilled."},
  {id: "sprouts", name: "Bean sprouts, 300 g", priceKrw: 2200, weightKg: 0.4, stock: 14,
    note: "Packed in a breathable bag."},
  {id: "citrus", name: "Citrus crate, 5 kg", priceKrw: 32000, weightKg: 5.2, stock: 3,
    note: "Heavy: let the courier know."},
];

/** Orders that are already packed or on their way, for anyone to look up by code. */
export const DEMO_ORDERS = [
  {code: "BM-2041", status: "Packed and ready", weightKg: 2.4, items: "Sourdough loaf, butter, strawberries",
    readyAt: "09:20 today", demo: true},
  {code: "BM-2088", status: "Packing", weightKg: 1.3, items: "Tofu, bean sprouts",
    readyAt: "about 11:00 today", demo: true},
  {code: "BM-1997", status: "Collected", weightKg: 6.1, items: "Citrus crate, sourdough loaf",
    readyAt: "collected at 08:40 today", demo: true},
];

/** Facts that also appear in the page's HTML. */
export const PAGE_FACTS = {
  about: "A small morning market on Bandal Lane: bread, dairy, tofu, sprouts and whatever the hillside farms sent that day.",
  hours: "Open every day 07:00 to 19:00. The collection counter closes at 18:30.",
  phone: "02-555-0177",
  address: "7 Bandal Lane, Riverside, Hanbit City",
  pickupNote: "Order here, and collect at the counter, or ask the courier to collect it for you.",
  deliveryPartnerName: "Dalbit Express",
  deliveryPartnerUrl: "https://piaryyoon-ux.github.io/dalbit-express/",
  networkPath: "bandal_market",
  sharedWithCallers: "Whether an order is packed and ready, its weight and its items. No customer names, phone numbers or addresses.",
};

const STORAGE_KEY = "bandal_market_orders_v1";

/** Reservations kept in memory when the browser has no usable storage. */
let memoryOrders = [];

/**
 * Format an amount the way the page shows it.
 *
 * :param amountKrw: Whole won.
 * :return: The text, such as "₩7,500".
 */
export function won(amountKrw) {
  return `₩${Number(amountKrw).toLocaleString("en-US")}`;
}

/**
 * :param date: A Date.
 * :return: The local time as HH:MM on a 24-hour clock.
 */
export function clockText(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * :param date: A Date.
 * :return: The local date, such as "Fri, Dec 11, 2026".
 */
export function dateLabel(date) {
  return date.toLocaleDateString("en-US", {weekday: "short", month: "short", day: "numeric", year: "numeric"});
}

/**
 * :param id: A product id.
 * :return: The product, or undefined.
 */
export function product(id) {
  return PRODUCTS.find((entry) => entry.id === id);
}

/**
 * Check a phone number the shop can call back on.
 *
 * :param phone: The contact number as the visitor typed it.
 * :return: A problem to show, or an empty string when the number is usable.
 */
export function checkPhone(phone) {
  const digits = String(phone || "").replace(/[\s-]/g, "");
  if (!/^0\d{8,10}$/.test(digits)) {
    return "Give a phone number we can call, with digits and dashes only, such as 010-1234-5678.";
  }
  return "";
}

/**
 * :return: The reservations this origin holds, newest last. Demo orders are not here.
 */
export function storedOrders() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) {
      return [...memoryOrders];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [...memoryOrders];
  }
}

/**
 * Keep one reservation for this origin, so the page and the bridge frame both see it.
 *
 * :param order: The reservation to keep.
 */
export function storeOrder(order) {
  const orders = storedOrders();
  orders.push(order);
  memoryOrders = orders;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch (error) {
    // Storage is optional: the reservation still lives in this page's memory.
  }
}

/**
 * Look up one order by its code, from the orders kept here and the demo orders.
 *
 * :param code: The order code, such as BM-2041.
 * :return: {ok: true, order}, or {ok: false, reason, field}. An order never carries a
 *   customer's name, phone number or address.
 */
export function findOrder(code) {
  const wanted = String(code || "").trim().toUpperCase();
  if (!/^BM-\d{4}$/.test(wanted)) {
    return {ok: false, field: "code", reason: "Give the order code as it appears on the receipt, such as BM-2041."};
  }
  const own = storedOrders().find((order) => order.code === wanted);
  if (own) {
    return {
      ok: true,
      order: {
        code: own.code,
        status: own.status,
        weightKg: own.weightKg,
        items: own.items,
        readyAt: own.readyAt,
        demo: false,
      },
    };
  }
  const demo = DEMO_ORDERS.find((order) => order.code === wanted);
  if (demo) {
    return {
      ok: true,
      order: {
        code: demo.code,
        status: demo.status,
        weightKg: demo.weightKg,
        items: demo.items,
        readyAt: demo.readyAt,
        demo: true,
      },
    };
  }
  return {
    ok: false,
    field: "code",
    reason: `No order with the code ${wanted}. Check it, or call the shop on ${PAGE_FACTS.phone}.`,
  };
}
