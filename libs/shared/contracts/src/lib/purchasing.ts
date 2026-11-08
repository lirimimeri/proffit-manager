import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const amount = { maxDecimalPlaces: 3, allowNaN: false, allowInfinity: false };

/** One line of a new order: a product the organization buys from that supplier, by its name. */
export class CreatePurchaseOrderLine {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsNumber(amount)
  @Min(0.001)
  @Max(100_000)
  orderedQty!: number;
}

/**
 * Body of `POST /api/purchase-orders`. Units and prices come from the organization's own prices for that
 * supplier, never from the client. Responds with the new `PurchaseOrder` from `@pm/models`.
 */
export class CreatePurchaseOrder {
  /** The supplier's slug (`Supplier.id`). */
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  supplierId!: string;

  /** Expected delivery day as a label, e.g. "14 Tet" (dates are display labels until the calendar exists). */
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  date!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @ValidateNested({ each: true })
  @Type(() => CreatePurchaseOrderLine)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  lines!: CreatePurchaseOrderLine[];
}

/** What arrived for one order line, in the order's line order. */
export class ReceivePurchaseOrderLine {
  @IsNumber(amount)
  @Min(0)
  @Max(100_000)
  receivedQty!: number;

  /** Price per unit on the supplier's invoice. */
  @IsNumber({ maxDecimalPlaces: 4, allowNaN: false, allowInfinity: false })
  @Min(0.0001)
  @Max(100_000)
  invoicePrice!: number;

  @IsBoolean()
  damaged!: boolean;
}

/** Body of `POST /api/purchase-orders/:ref/receive`. Responds with the received `PurchaseOrder`. */
export class ReceivePurchaseOrder {
  /** One entry per order line, same order. */
  @ValidateNested({ each: true })
  @Type(() => ReceivePurchaseOrderLine)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  lines!: ReceivePurchaseOrderLine[];

  /** File name of the invoice photo (the upload itself comes with file storage). */
  @IsOptional()
  @IsString()
  @MaxLength(255)
  invoicePhoto?: string;
}
