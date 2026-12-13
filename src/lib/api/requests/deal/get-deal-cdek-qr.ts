import type { DealCdekQrResponse } from "@/types";

import { api } from "@/api/instance";

/** Живой QR и трек из CDEK по сохранённому orderUuid сделки (участник сделки). */
export const getDealCdekQr = async (dealId: number) =>
  api<DealCdekQrResponse>(`/deals/${dealId}/cdek-qr`);

/** Живой QR и трек из CDEK по сделке для администратора/модератора. */
export const getAdminDealCdekQr = async (dealId: number) =>
  api<DealCdekQrResponse>(`/admin/deals/${dealId}/cdek-qr`);
