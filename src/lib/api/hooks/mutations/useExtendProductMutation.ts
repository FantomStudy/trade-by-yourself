import { useMutation, useQueryClient } from "@tanstack/react-query";

import { extendProduct } from "@/api/requests";
import { CURRENT_USER_QUERY_KEY } from "../queries/useCurrentUser";
import { USER_INFO_QUERY_KEY } from "../queries/useUserInfo";

export const useExtendProductMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: extendProduct,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["currentUserProducts"] });
      void queryClient.invalidateQueries({ queryKey: ["product"] });
      const userId = queryClient.getQueryData<{ id?: number }>(CURRENT_USER_QUERY_KEY)?.id;
      if (userId) {
        void queryClient.invalidateQueries({ queryKey: USER_INFO_QUERY_KEY(userId) });
      }
    },
  });
};
