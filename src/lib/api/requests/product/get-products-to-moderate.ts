import type { ModerationFilter, ModerationProductsResponse } from "@/types";

import { api } from "../../instance";

export const getProductsToModerate = async (
  filter: ModerationFilter = "MODERATE",
  page: number = 1,
  limit: number = 10,
  search: string = "",
) =>
  api<ModerationProductsResponse>("/admin/moderation/products", {
    query: {
      filter,
      page,
      limit,
      ...(search.trim() ? { search: search.trim() } : {}),
    },
  });
