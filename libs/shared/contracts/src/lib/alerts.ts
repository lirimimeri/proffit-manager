// Response of `GET /api/alerts`. Alerts are derived on every read from the organization's data,
// so there is no stored state; `id` is stable per condition so seen/dismissed can be added later.
// Structured data only: the app writes the (Albanian) wording.

/** A product whose price paid moved by at least `PRICE_ALERT_THRESHOLD` within `PRICE_WINDOW_DAYS`. */
export interface PriceAlert {
  kind: 'price';
  /** `price:<productId>` */
  id: string;
  /** The latest price change in the window, ISO 8601. */
  at: string;
  /** `id` is the supplier's slug (`Supplier.id`). */
  supplier: { id: string; name: string };
  product: { name: string; unit: string };
  /** Price paid at the start of the window. */
  oldPrice: number;
  /** Price paid now. */
  newPrice: number;
  /** In percent: 15 = +15 %. */
  changePct: number;
  /** Dishes that use the product, in menu order. */
  dishes: { id: string; name: string }[];
  /**
   * The impact screen shows this product's effect. Until recipes link products it only models olive oil
   * (`MenuItem.oilLitres`), so this is true only for that oil.
   */
  onImpactScreen: boolean;
}

/** One alert. The union grows as stock and tasks move to the API. */
export type AlertDto = PriceAlert;
