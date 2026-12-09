import { useMutation, useQueryClient } from "@tanstack/react-query";

import { moderateProduct } from "@/api/requests";

export const useModerateProductMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      status,
      reason,
    }: {
      productId: number;
      reason?: string;
      status: "APPROVED" | "DENIDED";
    }) => moderateProduct(productId, status, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["productsToModerate"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      queryClient.invalidateQueries({ queryKey: ["admin-user-products"] });
      queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
      queryClient.invalidateQueries({ queryKey: ["user", "current"] });
    },
  });
};
