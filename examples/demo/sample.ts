export const vars = {
  source: "Shopify",
  since: new Date("2026-12-22T12:00:00Z"),
  affected: ["stg_shopify__orders", "fct_orders"],
  job: "shopify_orders_load",
  error: "401 Unauthorized",
} as const;
