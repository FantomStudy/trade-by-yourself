"use client";

import type { DealLogTone } from "@/lib/deal-log";
import type { Deal, DealCdekQrResponse } from "@/types";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Eye, FileText, Package, QrCode, RefreshCw, Truck } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { API_BASE_URL } from "@/api/instance";
import { adminSetDealStatus, getAdminDealCdekQr, getAdminDealLogs, getAdminDeals } from "@/api/requests";
import { Dialog, DialogContent, DialogHeader, DialogTitle, Input, Typography } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { DEAL_STATUS_LABELS, parseDealLog } from "@/lib/deal-log";

import { MobileHeader } from "../_components/admin-sidebar";

const STATUSES = ["CREATED", "PAID", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED", "DISPUTE"];
const STATUS_LABELS = DEAL_STATUS_LABELS;

const STATUS_BADGE_CLASSES: Record<string, string> = {
  CREATED: "bg-gray-100 text-gray-700",
  PAID: "bg-blue-100 text-blue-700",
  SHIPPED: "bg-indigo-100 text-indigo-700",
  DELIVERED: "bg-sky-100 text-sky-700",
  COMPLETED: "bg-emerald-100 text-emerald-700",
  CANCELLED: "bg-rose-100 text-rose-700",
  REFUNDED: "bg-amber-100 text-amber-700",
  DISPUTE: "bg-red-100 text-red-700",
};

/** Классы вынесены статикой: Tailwind не видит классы, собранные конкатенацией. */
const TONE_CLASSES: Record<DealLogTone, { icon: string; dot: string }> = {
  amber: { icon: "bg-amber-100 text-amber-700", dot: "bg-amber-400" },
  blue: { icon: "bg-blue-100 text-blue-700", dot: "bg-blue-400" },
  emerald: { icon: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-400" },
  gray: { icon: "bg-gray-200 text-gray-700", dot: "bg-gray-400" },
  indigo: { icon: "bg-indigo-100 text-indigo-700", dot: "bg-indigo-400" },
  purple: { icon: "bg-purple-100 text-purple-700", dot: "bg-purple-400" },
  rose: { icon: "bg-rose-100 text-rose-700", dot: "bg-rose-400" },
  sky: { icon: "bg-sky-100 text-sky-700", dot: "bg-sky-400" },
};

const ROLE_CLASSES: Record<string, string> = {
  Покупатель: "bg-blue-50 text-blue-700 ring-blue-200",
  Продавец: "bg-purple-50 text-purple-700 ring-purple-200",
  Администратор: "bg-gray-100 text-gray-700 ring-gray-300",
  Участник: "bg-gray-100 text-gray-700 ring-gray-300",
};

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildCdekQrMedia(
  payload: DealCdekQrResponse,
):
  | { kind: "img"; src: string }
  | { kind: "file"; href: string }
  | { kind: "text"; value: string }
  | null {
  const rawUrl = payload.qrCodeUrl?.trim();
  const rawData = payload.qrCodeData?.trim();
  if (rawUrl) {
    const lower = rawUrl.toLowerCase();
    if (lower.endsWith(".pdf") || lower.includes("application/pdf")) {
      return { kind: "file", href: rawUrl };
    }
    return { kind: "img", src: rawUrl };
  }
  if (rawData) {
    if (rawData.startsWith("data:") || rawData.startsWith("http")) {
      if (rawData.toLowerCase().endsWith(".pdf")) {
        return { kind: "file", href: rawData };
      }
      return { kind: "img", src: rawData };
    }
    const isLikelyBase64 = /^[A-Za-z0-9+/=\s]+$/.test(rawData) && rawData.length > 64;
    if (!isLikelyBase64) {
      return { kind: "text", value: rawData };
    }
    return { kind: "img", src: `data:image/png;base64,${rawData}` };
  }
  if (payload.trackNumber?.trim()) {
    return { kind: "text", value: payload.trackNumber.trim() };
  }
  return null;
}

function buildBwipBarcodeUrl(value: string): string {
  const encoded = encodeURIComponent(value.trim());
  return `https://bwipjs-api.metafloor.com/?bcid=code128&text=${encoded}&scale=3&height=15&includetext&guardwhitespace`;
}

function AdminCdekQrBlock({
  deal,
  payload,
  isLoading,
  isError,
  onRefresh,
}: {
  deal: Deal;
  payload?: DealCdekQrResponse;
  isLoading: boolean;
  isError: boolean;
  onRefresh: () => void;
}) {
  const hasOrderUuid = Boolean(deal.cdek?.orderUuid?.trim());
  if (!hasOrderUuid) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-xs text-gray-600">
        Заказ СДЭК для этой сделки ещё не создан (нет <code className="font-mono">orderUuid</code>). Документы и QR-код появятся после регистрации заказа в СДЭК.
      </div>
    );
  }

  const media = payload ? buildCdekQrMedia(payload) : null;

  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
          <QrCode className="h-4 w-4 text-indigo-600" />
          Документы СДЭК и QR / Штрихкод
        </div>
        <Button type="button" variant="outline" onClick={onRefresh} disabled={isLoading}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Обновить из СДЭК
        </Button>
      </div>

      {isLoading && !payload ? (
        <div className="py-4 text-center text-xs text-gray-500">Загрузка QR и документов СДЭК...</div>
      ) : isError && !payload ? (
        <div className="py-3 text-xs text-rose-600">
          Не удалось загрузить QR-код из СДЭК. Вы можете скачать PDF напрямую или нажать «Обновить из СДЭК».
        </div>
      ) : payload ? (
        <div className="space-y-3">
          {media && (
            <div className="flex flex-col items-center justify-center rounded-md border bg-white p-3">
              {media.kind === "file" && (
                <a
                  href={media.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                >
                  Открыть штрихкод СДЭК (файл)
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {media.kind === "img" && (
                <img
                  src={media.src}
                  alt="СДЭК QR / штрихкод"
                  className="max-h-48 w-auto object-contain"
                />
              )}
              {media.kind === "text" && (
                <div className="flex w-full max-w-xs flex-col items-center">
                  <img
                    src={buildBwipBarcodeUrl(media.value)}
                    alt={`Штрихкод ${media.value}`}
                    className="h-auto w-full"
                  />
                  <span className="mt-1 font-mono text-xs text-gray-700">{media.value}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {payload.barcodePdfUrl && (
              <a
                href={`${API_BASE_URL}${payload.barcodePdfUrl}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-xs hover:bg-indigo-50"
              >
                <FileText className="h-3.5 w-3.5" />
                Штрихкод (PDF)
              </a>
            )}
            {payload.waybillPdfUrl && (
              <a
                href={`${API_BASE_URL}${payload.waybillPdfUrl}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-indigo-300 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-xs hover:bg-indigo-50"
              >
                <FileText className="h-3.5 w-3.5" />
                Квитанция / накладная (PDF)
              </a>
            )}
            {payload.trackingUrl && (
              <a
                href={payload.trackingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-xs hover:bg-gray-50"
              >
                <Truck className="h-3.5 w-3.5" />
                Отследить на cdek.ru
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Кем приходится сделке автор записи — так понятно, кто именно что сделал. */
function resolveActorRole(userId: number, deal: Deal | null, fallback: string) {
  if (deal && userId === deal.buyer.id) return "Покупатель";
  if (deal && userId === deal.seller.id) return "Продавец";
  if (fallback === "admin") return "Администратор";
  return "Участник";
}

export default function AdminDealsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  // Ссылки вида /admin/deals?q=123 из карточки пользователя
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearch(q);
  }, []);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [status, setStatus] = useState("CREATED");
  const [isLogsOpen, setIsLogsOpen] = useState(false);

  const { data: deals = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-deals"],
    queryFn: getAdminDeals,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ["admin-deal-logs", selectedDeal?.id],
    queryFn: () => getAdminDealLogs(selectedDeal!.id),
    enabled: isLogsOpen && !!selectedDeal,
  });

  const {
    data: cdekQr,
    isLoading: isCdekQrLoading,
    isError: isCdekQrError,
    refetch: refetchCdekQr,
  } = useQuery({
    queryKey: ["admin-deal-cdek-qr", selectedDeal?.id],
    queryFn: () => getAdminDealCdekQr(selectedDeal!.id),
    enabled: isLogsOpen && !!selectedDeal && Boolean(selectedDeal.cdek?.orderUuid),
    retry: false,
  });

  const updateStatus = useMutation({
    mutationFn: ({ dealId, nextStatus }: { dealId: number; nextStatus: string }) =>
      adminSetDealStatus(dealId, nextStatus),
    onSuccess: (_data, vars) => {
      toast.success("Статус сделки обновлен");
      queryClient.invalidateQueries({ queryKey: ["admin-deals"] });
      queryClient.invalidateQueries({ queryKey: ["admin-sidebar-deals"] });
      queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
      if (selectedDeal && selectedDeal.id === vars.dealId) {
        setSelectedDeal((prev) => (prev ? { ...prev, statusCode: vars.nextStatus } : prev));
        queryClient.invalidateQueries({ queryKey: ["admin-deal-logs", selectedDeal.id] });
      }
    },
    onError: () => toast.error("Не удалось обновить статус сделки"),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...deals].sort((a, b) => b.id - a.id);
    if (!q) return sorted;
    return sorted.filter((d) => {
      return (
        d.id.toString().includes(q) ||
        d.product.id.toString().includes(q) ||
        d.product.name.toLowerCase().includes(q) ||
        d.buyer.id.toString().includes(q) ||
        d.buyer.fullName.toLowerCase().includes(q) ||
        d.seller.id.toString().includes(q) ||
        d.seller.fullName.toLowerCase().includes(q) ||
        d.statusCode.toLowerCase().includes(q) ||
        (STATUS_LABELS[d.statusCode] ?? "").toLowerCase().includes(q) ||
        (d.cdek?.trackNumber ?? "").toLowerCase().includes(q) ||
        (d.cdek?.orderUuid ?? "").toLowerCase().includes(q) ||
        (d.paymentId ?? "").toLowerCase().includes(q) ||
        (d.orderId ?? "").toLowerCase().includes(q)
      );
    });
  }, [deals, search]);

  return (
    <div>
      <MobileHeader title="Сделки" />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Typography variant="h1" className="text-xl font-bold sm:text-2xl">Управление сделками</Typography>
          <Typography className="mt-1 text-gray-600">
            Полная информация по сделкам, финансам, доставке СДЭК, документам с QR и истории событий.
          </Typography>
        </div>
        <Button onClick={() => refetch()}><RefreshCw className="mr-2 h-4 w-4" />Обновить</Button>
      </div>

      <div className="mb-4">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск: ID, товар, покупатель, продавец, статус, трек СДЭК, orderUuid, paymentId"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border bg-white">
        {isLoading ? (
          <div className="p-6 text-sm text-gray-600">Загрузка...</div>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-2 py-2 text-left text-xs font-semibold">ID / Дата</th>
                <th className="px-2 py-2 text-left text-xs font-semibold">Товар</th>
                <th className="px-2 py-2 text-left text-xs font-semibold">Покупатель</th>
                <th className="px-2 py-2 text-left text-xs font-semibold">Продавец</th>
                <th className="px-2 py-2 text-left text-xs font-semibold">Суммы</th>
                <th className="px-2 py-2 text-left text-xs font-semibold">СДЭК / Трек</th>
                <th className="px-2 py-2 text-left text-xs font-semibold">Статус</th>
                <th className="px-2 py-2 text-left text-xs font-semibold">Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((deal) => {
                const badgeClass = STATUS_BADGE_CLASSES[deal.statusCode] ?? "bg-gray-100 text-gray-700";
                return (
                  <tr key={deal.id} className="border-b align-top hover:bg-gray-50">
                    <td className="px-2 py-2 text-xs whitespace-nowrap">
                      <div className="font-semibold text-gray-900">#{deal.id}</div>
                      <div className="text-[11px] text-gray-500">{formatDateTime(deal.createdAt)}</div>
                    </td>
                    <td className="px-2 py-2 text-xs">
                      <Link
                        href={`/product/${deal.product.id}`}
                        target="_blank"
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {deal.product.name}
                      </Link>
                      <div className="text-[11px] text-gray-400">Товар #{deal.product.id}</div>
                    </td>
                    <td className="px-2 py-2 text-xs">
                      <Link
                        href={`/admin/users/${deal.buyer.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {deal.buyer.fullName}
                      </Link>
                      <div className="text-[11px] text-gray-400">ID {deal.buyer.id}</div>
                    </td>
                    <td className="px-2 py-2 text-xs">
                      <Link
                        href={`/admin/users/${deal.seller.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        {deal.seller.fullName}
                      </Link>
                      <div className="text-[11px] text-gray-400">ID {deal.seller.id}</div>
                    </td>
                    <td className="px-2 py-2 text-xs whitespace-nowrap">
                      <div className="font-semibold text-gray-900">{deal.amounts.totalAmount} ₽</div>
                      <div className="text-[11px] text-gray-500">
                        Товар {deal.amounts.productAmount} ₽ · Дост. {deal.amounts.deliveryCost} ₽
                      </div>
                      <div className="text-[11px] text-gray-400">
                        Ком. {deal.amounts.platformFee} ₽ · Продавцу {deal.amounts.sellerAmount} ₽
                      </div>
                    </td>
                    <td className="px-2 py-2 text-xs">
                      {deal.cdek?.trackNumber ? (
                        <div>
                          {deal.cdek.trackingUrl ? (
                            <a
                              href={deal.cdek.trackingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-mono font-medium text-indigo-600 hover:underline"
                            >
                              {deal.cdek.trackNumber}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="font-mono font-medium">{deal.cdek.trackNumber}</span>
                          )}
                        </div>
                      ) : deal.cdek?.orderUuid ? (
                        <span className="text-[11px] text-amber-700">Заказ создан (трек ожидается)</span>
                      ) : (
                        <span className="text-[11px] text-gray-400">Нет заказа СДЭК</span>
                      )}
                      {deal.cdek?.cdekStatus && (
                        <div className="text-[11px] text-gray-500">{deal.cdek.cdekStatus}</div>
                      )}
                      {deal.cdek?.tariffName && (
                        <div className="text-[11px] text-gray-400">{deal.cdek.tariffName}</div>
                      )}
                    </td>
                    <td className="px-2 py-2 text-xs whitespace-nowrap">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${badgeClass}`}>
                        {STATUS_LABELS[deal.statusCode] ?? deal.statusCode}
                      </span>
                      {deal.disputeReason && (
                        <div className="mt-1 text-[11px] text-red-600">Есть спор</div>
                      )}
                    </td>
                    <td className="px-2 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        <select
                          className="rounded border px-2 py-1 text-xs"
                          value={deal.statusCode}
                          onChange={(e) => updateStatus.mutate({ dealId: deal.id, nextStatus: e.target.value })}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>{STATUS_LABELS[s] ?? s}</option>
                          ))}
                        </select>
                        <Button
                          variant="success"
                          onClick={() => {
                            setSelectedDeal(deal);
                            setStatus(deal.statusCode);
                            setIsLogsOpen(true);
                          }}
                          title="Подробности, документы СДЭК и логи"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={isLogsOpen} onOpenChange={setIsLogsOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Сделка #{selectedDeal?.id}{" "}
              {selectedDeal && (
                <span className="ml-2 text-sm font-normal text-gray-500">
                  от {formatDateTime(selectedDeal.createdAt)}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>

          {selectedDeal && (
            <div className="space-y-3">
              {/* Основная информация */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border bg-gray-50 p-3 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-gray-500">Товар</div>
                  <Link
                    href={`/product/${selectedDeal.product.id}`}
                    target="_blank"
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {selectedDeal.product.name}
                  </Link>
                  <div className="text-[11px] text-gray-400">ID товара: {selectedDeal.product.id}</div>
                </div>
                <div>
                  <div className="text-gray-500">Покупатель</div>
                  <Link
                    href={`/admin/users/${selectedDeal.buyer.id}`}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {selectedDeal.buyer.fullName}
                  </Link>
                  <div className="text-[11px] text-gray-400">ID: {selectedDeal.buyer.id}</div>
                </div>
                <div>
                  <div className="text-gray-500">Продавец</div>
                  <Link
                    href={`/admin/users/${selectedDeal.seller.id}`}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {selectedDeal.seller.fullName}
                  </Link>
                  <div className="text-[11px] text-gray-400">ID: {selectedDeal.seller.id}</div>
                </div>
              </div>

              {/* Финансы и платежи */}
              <div className="rounded-lg border bg-white p-3 text-xs">
                <div className="mb-2 font-semibold text-gray-800">Финансы и платежи</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <div>
                    <div className="text-gray-500">Товар</div>
                    <div className="font-semibold">{selectedDeal.amounts.productAmount} ₽</div>
                  </div>
                  <div>
                    <div className="text-gray-500">Доставка</div>
                    <div className="font-semibold">{selectedDeal.amounts.deliveryCost} ₽</div>
                  </div>
                  <div>
                    <div className="text-gray-500">Комиссия</div>
                    <div className="font-semibold">{selectedDeal.amounts.platformFee} ₽</div>
                  </div>
                  <div>
                    <div className="text-gray-500">Продавцу</div>
                    <div className="font-semibold text-emerald-700">{selectedDeal.amounts.sellerAmount} ₽</div>
                  </div>
                  <div>
                    <div className="text-gray-500">Итого с покупателя</div>
                    <div className="font-semibold text-gray-900">{selectedDeal.amounts.totalAmount} ₽</div>
                  </div>
                </div>
                {(selectedDeal.paymentId || selectedDeal.orderId) && (
                  <div className="mt-2 flex flex-wrap gap-3 border-t pt-2 text-[11px] text-gray-500">
                    {selectedDeal.paymentId && (
                      <span>
                        Payment ID: <code className="font-mono text-gray-800">{selectedDeal.paymentId}</code>
                      </span>
                    )}
                    {selectedDeal.orderId && (
                      <span>
                        Order ID: <code className="font-mono text-gray-800">{selectedDeal.orderId}</code>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Хронология дат */}
              <div className="rounded-lg border bg-white p-3 text-xs">
                <div className="mb-2 font-semibold text-gray-800">Даты и этапы</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div>
                    <span className="text-gray-500">Создана: </span>
                    <span className="font-medium">{formatDateTime(selectedDeal.createdAt)}</span>
                  </div>
                  {selectedDeal.paidAt && (
                    <div>
                      <span className="text-gray-500">Оплачена: </span>
                      <span className="font-medium">{formatDateTime(selectedDeal.paidAt)}</span>
                    </div>
                  )}
                  {selectedDeal.shippedAt && (
                    <div>
                      <span className="text-gray-500">Отправлена: </span>
                      <span className="font-medium">{formatDateTime(selectedDeal.shippedAt)}</span>
                    </div>
                  )}
                  {selectedDeal.deliveredAt && (
                    <div>
                      <span className="text-gray-500">Доставлена: </span>
                      <span className="font-medium">{formatDateTime(selectedDeal.deliveredAt)}</span>
                    </div>
                  )}
                  {selectedDeal.payoutAt && (
                    <div>
                      <span className="text-gray-500">Выплата: </span>
                      <span className="font-medium">{formatDateTime(selectedDeal.payoutAt)}</span>
                    </div>
                  )}
                  {selectedDeal.completedAt && (
                    <div>
                      <span className="text-gray-500">Завершена: </span>
                      <span className="font-medium">{formatDateTime(selectedDeal.completedAt)}</span>
                    </div>
                  )}
                  {selectedDeal.cancelledAt && (
                    <div>
                      <span className="text-gray-500">Отменена: </span>
                      <span className="font-medium">{formatDateTime(selectedDeal.cancelledAt)}</span>
                    </div>
                  )}
                  {selectedDeal.refundedAt && (
                    <div>
                      <span className="text-gray-500">Возврат: </span>
                      <span className="font-medium">{formatDateTime(selectedDeal.refundedAt)}</span>
                    </div>
                  )}
                </div>
              </div>

              {selectedDeal.disputeReason && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  <div className="font-semibold">Причина спора:</div>
                  <div className="mt-1">{selectedDeal.disputeReason}</div>
                </div>
              )}

              {/* Доставка СДЭК */}
              <div className="rounded-lg border bg-white p-3 text-xs">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-gray-800">
                  <Package className="h-4 w-4 text-gray-600" />
                  Доставка СДЭК
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-gray-500">Тариф: </span>
                    <span className="font-medium">
                      {selectedDeal.cdek?.tariffName || "—"} (код {selectedDeal.cdek?.tariffCode ?? "—"})
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Способ сдачи: </span>
                    <span className="font-medium">
                      {selectedDeal.cdek?.sellerHandoff === "courier"
                        ? "Курьер"
                        : selectedDeal.cdek?.sellerHandoff === "pvz"
                          ? "ПВЗ"
                          : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Откуда: </span>
                    <span className="font-medium">
                      город #{selectedDeal.cdek?.fromCityCode ?? "—"}
                      {selectedDeal.cdek?.fromPvzCode ? `, ПВЗ ${selectedDeal.cdek.fromPvzCode}` : ""}
                      {selectedDeal.cdek?.fromAddress ? ` (${selectedDeal.cdek.fromAddress})` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Куда: </span>
                    <span className="font-medium">
                      город #{selectedDeal.cdek?.toCityCode ?? "—"}
                      {selectedDeal.cdek?.toPvzCode ? `, ПВЗ ${selectedDeal.cdek.toPvzCode}` : ""}
                      {selectedDeal.cdek?.toAddress ? ` (${selectedDeal.cdek.toAddress})` : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-500">Статус СДЭК: </span>
                    <span className="font-medium">{selectedDeal.cdek?.cdekStatus || "—"}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Трек-номер: </span>
                    {selectedDeal.cdek?.trackNumber ? (
                      <span className="font-mono font-semibold">{selectedDeal.cdek.trackNumber}</span>
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                  {selectedDeal.cdek?.package && (
                    <div>
                      <span className="text-gray-500">Посылка: </span>
                      <span className="font-medium">
                        {selectedDeal.cdek.package.weight ?? "?"} г ·{" "}
                        {selectedDeal.cdek.package.length ?? "?"}×{selectedDeal.cdek.package.width ?? "?"}×
                        {selectedDeal.cdek.package.height ?? "?"} см
                      </span>
                    </div>
                  )}
                  {selectedDeal.cdek?.orderUuid && (
                    <div className="sm:col-span-2">
                      <span className="text-gray-500">Order UUID: </span>
                      <code className="font-mono text-[11px] text-gray-800">{selectedDeal.cdek.orderUuid}</code>
                    </div>
                  )}
                </div>
              </div>

              {/* Документы СДЭК с QR / штрихкодом */}
              <AdminCdekQrBlock
                deal={selectedDeal}
                payload={cdekQr}
                isLoading={isCdekQrLoading}
                isError={isCdekQrError}
                onRefresh={() => refetchCdekQr()}
              />
            </div>
          )}

          <div className="my-3 flex items-center gap-2">
            <select className="rounded border px-2 py-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s] ?? s}</option>
              ))}
            </select>
            <Button
              disabled={!selectedDeal || updateStatus.isPending}
              onClick={() => selectedDeal && updateStatus.mutate({ dealId: selectedDeal.id, nextStatus: status })}
            >
              Сменить статус
            </Button>
          </div>

          <div className="max-h-[360px] space-y-3 overflow-auto rounded-lg border bg-gray-50/50 p-3">
            {logs.length === 0 ? (
              <Typography className="py-6 text-center text-sm text-gray-500">
                Логи по сделке пока отсутствуют
              </Typography>
            ) : (
              <>
                <Typography className="text-xs text-gray-500">
                  История сделки, от последнего события к первому — всего шагов: {logs.length}
                </Typography>
                {logs.map((log, index) => {
                  const parsed = parseDealLog(log.action);
                  const tone = TONE_CLASSES[parsed.tone];
                  const Icon = parsed.icon;
                  const stepNumber = logs.length - index;
                  const role = resolveActorRole(log.userId, selectedDeal, parsed.actor);
                  const uName = log.userName || log.user?.fullName;
                  const uEmail = log.userEmail || log.user?.email;

                  return (
                    <div key={log.id} className="relative flex gap-3">
                      {index < logs.length - 1 && (
                        <span className="absolute top-10 bottom-[-12px] left-[15px] w-px bg-gray-200" aria-hidden />
                      )}
                      <div className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone.icon}`}>
                        <Icon className="h-4 w-4" />
                      </div>

                      <div className="flex-1 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-gray-900">{parsed.title}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${ROLE_CLASSES[role]}`}>
                              {role}
                            </span>
                          </div>
                          <span className="text-[11px] text-gray-400">Шаг {stepNumber} из {logs.length}</span>
                        </div>

                        <p className="mt-1 text-xs leading-relaxed text-gray-600">{parsed.description}</p>

                        <div className="mt-2 text-xs text-gray-500">
                          <span className="font-medium text-gray-800">{uName ?? `Пользователь #${log.userId}`}</span>
                          {uEmail && <span className="ml-1 text-gray-400">{uEmail}</span>}
                          <span className="ml-1 text-gray-400">· ID {log.userId}</span>
                        </div>

                        {parsed.fields.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {parsed.fields.map((field) => (
                              <span
                                key={`${field.label}-${field.value}`}
                                className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700"
                              >
                                <span className="text-gray-500">{field.label}: </span>
                                <span className="font-mono">{field.value}</span>
                              </span>
                            ))}
                          </div>
                        )}

                        <details className="group mt-2">
                          <summary className="cursor-pointer list-none text-[11px] text-gray-400 hover:text-gray-600">
                            Техническая запись #{log.id}
                            {parsed.event ? ` · ${parsed.event}` : ""}
                          </summary>
                          <div className="mt-1 rounded bg-gray-50 p-2 font-mono text-[11px] whitespace-pre-wrap text-gray-600">
                            {log.action}
                          </div>
                        </details>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
