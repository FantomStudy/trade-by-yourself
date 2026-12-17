import { api } from "../../instance";

import type { ToggleProductResponse } from "./toggle-product";

/** Продлить активное объявление ещё на 30 дней (доступно за 7 дней до окончания срока). */
export const extendProduct = async (productId: number) =>
  api<ToggleProductResponse>(`/product/extend/${productId}`, {
    method: "POST",
  });
