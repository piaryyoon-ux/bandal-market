// Registers Bandal Market's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
import { App } from "./script.js";

/**
 * Describes the shop page's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readState());
    actions.register(SiteActions.checkOrder());
    actions.register(SiteActions.reserveOrder());
  }

  /**
   * Describe the read that returns today's catalog, stock and the page's facts.
   *
   * :return: The action definition.
   */
  static readState() {
    return {
      name: "get_shop_state",
      description: "Read today's products with prices, weights and what is left in stock, the shop's facts (hours, phone, address, collection counter, the delivery partner's link), the demo order codes and the orders reserved in this browser. Call it before answering a stock, price, weight, hours or order question, and again in each turn that needs current numbers.",
      effect: "read",
      inputSchema: {type: "object", properties: {}, additionalProperties: false},
      execute: SiteActions.readStatePage,
    };
  }

  /**
   * :return: A fresh copy of the page state.
   */
  static readStatePage() {
    return App.page.getState();
  }

  /**
   * Describe the read that looks up one order.
   *
   * :return: The action definition.
   */
  static checkOrder() {
    return {
      name: "check_order",
      description: "Look up one order by its code, such as BM-2041. Returns its status (packing, packed and ready, or collected), the items, the total weight and when it will be ready, or ok false when no order has that code. Never guess a code. This read is also what a courier's agent calls to know whether an order is ready to collect.",
      effect: "read",
      inputSchema: 
        {
          type: "object",
          additionalProperties: false,
          required: ["code"],
          properties: {
            code: {type: "string", maxLength: 12, description: "The order code, such as BM-2041."},
          },
        },
      execute: SiteActions.checkOrderPage,
    };
  }

  /**
   * :param args: The validated code.
   * :return: {ok: true, order} or a refusal.
   */
  static checkOrderPage(args) {
    return App.page.checkOrder(args);
  }

  /**
   * Describe the irreversible reservation the visitor must confirm.
   *
   * :return: The action definition.
   */
  static reserveOrder() {
    return {
      name: "reserve_order",
      description: "Reserve one product for collection at the counter. Ask for the visitor's name and a contact phone, and how many they want; use a product id and today's stock from website_get_shop_state. The browser asks the visitor to confirm, and the dialog shows item, weight, total and who it is for. The site refuses more than today's stock, a bad phone and a name that is too short. Returns the order code and when it will be ready. No payment is taken.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["productId", "quantity", "customerName", "phone"],
        properties: {
          productId: {type: "string", enum: App.productIds(), description: "Product id from website_get_shop_state."},
          quantity: {type: "integer", minimum: 0, maximum: 50, description: "How many of that item, as the visitor asks."},
          customerName: {type: "string", maxLength: 120, description: "The name for the order."},
          phone: {type: "string", maxLength: 30, description: "The contact phone the visitor gave, digits and dashes."},
        },
      },
      execute: SiteActions.reserve,
    };
  }

  /**
   * :param args: The validated, visitor-confirmed reservation arguments.
   * :return: The order, or a refusal.
   */
  static reserve(args) {
    return App.page.reserve(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
