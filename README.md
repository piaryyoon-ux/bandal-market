# Bandal Market

A small morning market in Hanbit City, published as an **open agentic website**. This is
the partner site for [Dalbit Express](https://piaryyoon-ux.github.io/dalbit-express/), both
entries in the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/).

**Live site:** https://piaryyoon-ux.github.io/bandal-market/

## What it does

- Shows what came in today, with prices, weights and what is left after reservations.
- Reserves an item for collection and gives an order code. The reservation is
  `irreversible`, so the browser asks the visitor first and the dialog shows the item,
  weight, total and who it is for.
- Looks up an order code: packing, packed and ready, or collected.

## Why it is agentic

Two agents on two sites talk to each other, in both directions, after a consent card:

1. **Bandal Market → Dalbit Express.** A visitor asks what delivery would cost; this
   shop's agent asks Dalbit's published network for a price for the order's weight and the
   visitor's area. Dalbit's action bridge shares `quote_delivery` with every site.
2. **Dalbit Express → Bandal Market.** A courier's agent asks whether an order is packed
   and ready, and how heavy it is, before sending a rider. Dalbit's front agent calls this
   shop's network; this shop's bridge shares `check_order` with
   `https://piaryyoon-ux.github.io` only, and the reply carries no customer name, phone
   number or address.

That is the shape of a real pickup: the shop says when the parcel is ready, the courier
says what it costs, and neither side needs the other's private data or a shared server.

Reservations are kept in this origin's `localStorage`, so the page and the bridge frame on
the same origin see the same orders.

## Run it locally

```shell
python3 -m http.server 8081 --directory .
```

or `node skills/agentify-website/scripts/serve_site.mjs . --port 8081` from a clone of
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), which
also sends the CORS headers the bridge needs.

## Check and test it

```shell
node skills/agentify-website/scripts/build_network.mjs \
  <this folder>/bandal_market.hocon --manifest <this folder>/agent-manifest.json --check
node --test "<this folder>/tests/*.test.mjs"
```

11 tests, run against the real runtime with a scripted model.

The page, the network and the tests follow the same
[MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
layout as Dalbit Express; see that repository's README for the full description.

## Limits

- Fictional shop and fictional stock. No payment, no real reservation.
- The runtime lives for the life of the page; nothing is scheduled or stored server-side.
- One `write` action would run without a dialog in this runtime. This site has none: its
  only change, `reserve_order`, is `irreversible` and always asks.

## License

MIT. The browser runtime in `runtime/` is the nsdeploy runtime (Apache-2.0) as shipped in
the official agentify-website skill; see `runtime/LICENSE.txt`.
