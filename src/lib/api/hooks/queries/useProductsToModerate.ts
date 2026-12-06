import type { ModerationFilter } from "@/types";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getProductsToModerate } from "@/api/requests";

export const useProductsToModerate = (
  filter: ModerationFilter = "MODERATE",
  page: number = 1,
  limit: number = 10,
  search: string = "",
) => {
  return useQuery({
    queryKey: ["productsToModerate", filter, page, limit, search],
    queryFn: () => getProductsToModerate(filter, page, limit, search),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
};
