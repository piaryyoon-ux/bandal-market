// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page.
//
// Orders live in this origin's localStorage, so the frame sees the same reservations the
// page shows.
import { findOrder } from "../js/shop-data.js";

/**
 * Shares one read with Dalbit Express: whether an order is packed and ready to collect.
 *
 * The reply carries no customer name, phone number or address, only the code, status,
 * items, weight and when it is ready. Only Dalbit Express may call it.
 */
class BridgeActions {
  /**
   * The courier that collects from this shop.
   */
  static CALLERS = ["https://piaryyoon-ux.github.io"];

  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.checkOrderAction());
  }

  /**
   * Describe the shared order read.
   *
   * :return: The action definition.
   */
  static checkOrderAction() {
    return {
      // The page's own action has the same name and arguments, so the network's
      // instructions fit both.
      name: "check_order",
      description: "Check whether one order is packed and ready for a courier to collect, by its code. Returns the status, the items, the total weight and when it will be ready, or ok false when no order has that code. Changes nothing and returns no customer details.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code"],
        properties: {
          code: {type: "string", maxLength: 12, description: "The order code, such as BM-2041."},
        },
      },
      execute: BridgeActions.checkOrder,
    };
  }

  /**
   * :param args: The validated code.
   * :return: {ok: true, order} or a refusal.
   */
  static checkOrder(args) {
    return findOrder(args.code);
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
