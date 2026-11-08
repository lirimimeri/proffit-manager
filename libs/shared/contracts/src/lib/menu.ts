import { IsBoolean, IsNumber, IsOptional, Max, Min } from 'class-validator';

/** Body of `PATCH /api/menu/items/:id`. Responses are `MenuItem` from `@pm/models`. */
export class MenuItemPatch {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @Min(0.01)
  @Max(10_000)
  price?: number;

  @IsOptional()
  @IsBoolean()
  inPriceReview?: boolean;
}
