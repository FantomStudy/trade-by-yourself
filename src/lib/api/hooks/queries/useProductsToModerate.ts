import type { ModerationFilter } from "@/types";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getProductsToModerate } from "@/api/requests";

export const useProductsToModerate = (
  filter: ModerationFilter = "ALL",
  page: number = 1,
  limit: number = 10,
) => {
  return useQuery({
    queryKey: ["productsToModerate", filter, page, limit],
    queryFn: () => getProductsToModerate(filter, page, limit),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
};
