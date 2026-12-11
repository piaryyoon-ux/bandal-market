// Bandal Market — the page's own state and rendering.
//
// The page's forms, buttons and the assistant all call the methods on App.page. The
// catalog, orders and look-ups come from js/shop-data.js, which the action bridge also
// uses. site-actions.js wraps these methods as website_* tools; site.js mounts the
// assistant.
import {
  PRODUCTS, DEMO_ORDERS, PAGE_FACTS,
  won, clockText, dateLabel, product, checkPhone, storedOrders, storeOrder, findOrder,
} from "./js/shop-data.js";

/**
 * The Bandal Market page object: one instance, created at load, exported as App.page.
 */
export class App {
  /** The single page object. The forms, the actions module and site.js share it. */
  static page = null;

  /** The catalog, for the actions module's schemas. */
  static PRODUCTS = PRODUCTS;

  /** A clock the tests can pin. */
  static clock = () => new Date();

  static now() {
    return App.clock();
  }

  static productIds() {
    return PRODUCTS.map((entry) => entry.id);
  }

  static won = won;

  constructor() {
    // Stock lives with the page. A reservation takes from it.
    this.stock = {};
    for (const entry of PRODUCTS) {
      this.stock[entry.id] = entry.stock;
    }
    // Reservations made in this origin, from storage, so a reload keeps them.
    this.orders = storedOrders();
    this.nextNumber = 3001;
    this.renderFacts();
    this.renderProducts();
    this.renderChoices();
    this.wireForms();
  }

  /**
   * :param id: A product id.
   * :return: What is left in stock.
   */
  stockOf(id) {
    return this.stock[id] || 0;
  }

  /**
   * Render the facts the page and the state reader share.
   */
  renderFacts() {
    document.getElementById("about-note").textContent = PAGE_FACTS.about;
    document.getElementById("hours-note").textContent = PAGE_FACTS.hours;
    document.getElementById("contact-note").textContent =
      `${PAGE_FACTS.address}. Phone ${PAGE_FACTS.phone}.`;
    document.getElementById("pickup-note").textContent = PAGE_FACTS.pickupNote;
    document.getElementById("agents-note").textContent =
      "The public files carry CORS headers, so every site whose agent asks may read them.";
    document.getElementById("network-url").textContent = PAGE_FACTS.networkPath;
    const before = document.createElement("span");
    before.textContent = "Want it brought to your door? ";
    const after = document.createElement("span");
    after.textContent = " prices the delivery, and you book it on their page.";
    document.getElementById("partner-note").replaceChildren(
      before,
      App.link(PAGE_FACTS.deliveryPartnerUrl, PAGE_FACTS.deliveryPartnerName),
      after,
    );
  }

  /**
   * :param href: The address.
   * :param text: The link's text.
   * :return: An anchor element.
   */
  static link(href, text) {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.textContent = text;
    return anchor;
  }

  /**
   * Show the catalog with today's stock.
   */
  renderProducts() {
    const rows = document.getElementById("product-rows");
    rows.replaceChildren();
    for (const entry of PRODUCTS) {
      const row = rows.insertRow();
      row.insertCell().textContent = entry.name;
      row.insertCell().textContent = won(entry.priceKrw);
      row.insertCell().textContent = `${entry.weightKg} kg`;
      row.insertCell().textContent = String(this.stockOf(entry.id));
      row.insertCell().textContent = entry.note;
    }
  }

  /**
   * Fill the product select from the catalog.
   */
  renderChoices() {
    document.getElementById("product-select").replaceChildren(
      ...PRODUCTS.map((entry) => new Option(`${entry.name} · ${won(entry.priceKrw)}`, entry.id)),
    );
  }

  /**
   * Connect the page's own forms to the same operations the assistant calls.
   */
  wireForms() {
    document.getElementById("reserve-form").addEventListener("submit", this.onReserveSubmit.bind(this));
    document.getElementById("order-form").addEventListener("submit", this.onOrderSubmit.bind(this));
  }

  /**
   * Handle the reservation form.
   *
   * :param event: The submit event.
   */
  onReserveSubmit(event) {
    event.preventDefault();
    const result = this.reserve({
      productId: document.getElementById("product-select").value,
      quantity: Number(document.getElementById("quantity").value),
      customerName: document.getElementById("customer-name").value,
      phone: document.getElementById("customer-phone").value,
    });
    document.getElementById("reserve-status").textContent = result.ok ? "" : result.reason;
  }

  /**
   * Handle the order look-up form.
   *
   * :param event: The submit event.
   */
  onOrderSubmit(event) {
    event.preventDefault();
    const result = this.checkOrder({code: document.getElementById("order-code").value});
    document.getElementById("order-status").textContent = result.ok ? "" : result.reason;
  }

  /**
   * Check a reservation without changing anything. The confirmation dialog calls this
   * first, so a dialog never offers a reservation the shop would refuse.
   *
   * :param args: productId, quantity, customerName and phone.
   * :return: {ok: true, details, product, quantity, totalKrw}, or a refusal.
   */
  checkReservation(args) {
    const entry = product(args.productId);
    if (!entry) {
      return {ok: false, field: "productId", reason: "Choose one of today's products."};
    }
    const quantity = Number(args.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9) {
      return {ok: false, field: "quantity", reason: "Choose between 1 and 9 of the same item."};
    }
    const left = this.stockOf(entry.id);
    if (quantity > left) {
      return {ok: false, field: "quantity", reason: `Only ${left} ${entry.name} left today. Choose fewer, or another item.`};
    }
    const name = String(args.customerName || "").trim();
    if (name.length < 2) {
      return {ok: false, field: "customerName", reason: "Give the name we should put on the order, at least two letters."};
    }
    if (name.length > 80) {
      return {ok: false, field: "customerName", reason: "Keep the name to 80 characters or fewer."};
    }
    const phoneProblem = checkPhone(args.phone);
    if (phoneProblem) {
      return {ok: false, field: "phone", reason: phoneProblem};
    }
    const totalKrw = entry.priceKrw * quantity;
    const weightKg = Math.round(entry.weightKg * quantity * 10) / 10;
    return {
      ok: true,
      product: entry,
      quantity: quantity,
      totalKrw: totalKrw,
      weightKg: weightKg,
      details: {
        "Item": `${entry.name} × ${quantity}`,
        "Weight": `${weightKg} kg`,
        "Total": won(totalKrw),
        "Name and phone": `${name}, ${String(args.phone).trim()}`,
        "Collection": `Counter, ${PAGE_FACTS.address}`,
      },
    };
  }

  /**
   * Reserve items for collection. Changes the page state and shows the order code.
   *
   * :param args: productId, quantity, customerName and phone.
   * :return: {ok: true, order}, or a refusal.
   */
  reserve(args) {
    const checked = this.checkReservation(args);
    if (!checked.ok) {
      return checked;
    }
    const entry = checked.product;
    const now = App.now();
    const order = {
      code: `BM-${this.nextNumber}`,
      productId: entry.id,
      items: `${entry.name} × ${checked.quantity}`,
      quantity: checked.quantity,
      customerName: String(args.customerName).trim(),
      phone: String(args.phone).trim(),
      totalKrw: checked.totalKrw,
      total: won(checked.totalKrw),
      weightKg: checked.weightKg,
      status: "Packing",
      readyAt: `about 40 minutes (${clockText(new Date(now.getTime() + 40 * 60000))} today)`,
      createdAt: `${dateLabel(now)} ${clockText(now)}`,
    };
    this.nextNumber += 1;
    this.stock[entry.id] = this.stockOf(entry.id) - checked.quantity;
    this.orders.push(order);
    storeOrder(order);
    this.renderProducts();
    this.renderReceipt(order);
    return {ok: true, order: order};
  }

  /**
   * Look up one order by its code.
   *
   * :param args: code.
   * :return: {ok: true, order}, or a refusal.
   */
  checkOrder(args) {
    const found = findOrder(args.code);
    if (found.ok) {
      this.renderOrder(found.order);
    }
    return found;
  }

  /**
   * Show a reservation receipt.
   *
   * :param order: The order from reserve().
   */
  renderReceipt(order) {
    document.getElementById("receipt-code").textContent = order.code;
    const rows = [];
    for (const [label, value] of [
      ["Item", order.items],
      ["Ready", order.readyAt],
      ["Weight", `${order.weightKg} kg`],
      ["Total", order.total],
      ["Collection", PAGE_FACTS.address],
    ]) {
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value;
      rows.push(term, detail);
    }
    document.getElementById("receipt-details").replaceChildren(...rows);
    document.getElementById("receipt").hidden = false;
  }

  /**
   * Show an order's state in the look-up panel.
   *
   * :param order: The order from findOrder().
   */
  renderOrder(order) {
    document.getElementById("order-heading-result").textContent = `${order.code} · ${order.status}`;
    document.getElementById("order-detail").textContent = `${order.items} · ${order.weightKg} kg · ready ${order.readyAt}`;
    document.getElementById("order-meta").textContent = order.demo
      ? "This is a demo order published on the page."
      : "This order was reserved in this browser.";
    document.getElementById("order-result").hidden = false;
  }

  /**
   * Describe the shop's data and state for the assistant.
   *
   * :return: Plain JSON: products with stock, hours, facts, demo codes and orders here.
   */
  getState() {
    const now = App.now();
    return {
      now: {clock: clockText(now), today: dateLabel(now)},
      products: PRODUCTS.map((entry) => ({
        id: entry.id,
        name: entry.name,
        price: won(entry.priceKrw),
        priceKrw: entry.priceKrw,
        weightKg: entry.weightKg,
        inStock: this.stockOf(entry.id),
        note: entry.note,
      })),
      facts: {
        about: PAGE_FACTS.about,
        hours: PAGE_FACTS.hours,
        phone: PAGE_FACTS.phone,
        address: PAGE_FACTS.address,
        pickup: PAGE_FACTS.pickupNote,
        deliveryPartner: {name: PAGE_FACTS.deliveryPartnerName, url: PAGE_FACTS.deliveryPartnerUrl},
        sharedWithCallers: PAGE_FACTS.sharedWithCallers,
      },
      demoOrders: DEMO_ORDERS.map((order) => `${order.code} (${order.status})`),
      ordersHere: this.orders.map((order) => ({
        code: order.code,
        items: order.items,
        status: order.status,
        readyAt: order.readyAt,
      })),
    };
  }
}

App.page = new App();
