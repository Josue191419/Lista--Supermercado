const OFF_API = "https://world.openfoodfacts.org/api/v2/product/";
const PRICES_API = "https://prices.openfoodfacts.org/api/v1/prices";
const REQUEST_TIMEOUT_MS = 10000;

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export async function lookupProduct(code) {
  const fields = "code,product_name_es,product_name,product_name_en,brands,quantity";
  const data = await fetchJson(`${OFF_API}${encodeURIComponent(code)}.json?fields=${fields}`);
  if (data.status !== 1 || !data.product) return null;

  const product = data.product;
  const name = [
    product.product_name_es,
    product.product_name,
    product.product_name_en,
  ].find((value) => typeof value === "string" && value.trim())?.trim()
    || [product.brands, product.quantity].filter(Boolean).join(" ").trim();

  return name ? { name } : null;
}

export async function lookupPrice(code) {
  const url = new URL(PRICES_API);
  url.searchParams.set("product_code", code);
  url.searchParams.set("currency", "CRC");
  url.searchParams.set("location__osm_address_country_code", "CR");
  url.searchParams.set("duplicate_of__isnull", "true");
  url.searchParams.set("order_by", "-date");
  url.searchParams.set("size", "1");

  const data = await fetchJson(url);
  const record = data.items?.find((item) =>
    item.product_code === code
    && item.currency === "CRC"
    && item.location?.osm_address_country_code === "CR"
    && (item.duplicate_of === null || item.duplicate_of === undefined)
    && Number.isFinite(Number(item.price))
    && Number(item.price) > 0
  );
  if (!record) return null;

  return {
    amount: Number(record.price),
    date: record.date ?? "",
    location: record.location.osm_name ?? record.location.osm_display_name ?? "",
  };
}
