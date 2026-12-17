"use client";

import type { ModerationFilter, ModerationProduct, ModerationState } from "@/types";

import { AlertCircle, Check, ChevronLeft, ChevronRight, Clock, Eye, Maximize2, Search, Sparkles, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { api, API_BASE_URL } from "@/lib/api/instance";

import {
  useModerateProductMutation,
  useModerationProduct,
  useProductsToModerate,
} from "@/api/hooks";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Textarea,
  Typography,
} from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { fixMojibake } from "@/lib/fix-mojibake";

import { MobileHeader } from "../_components/admin-sidebar";

// ─── State badge ──────────────────────────────────────────────────────────────

const ModerateBadge = ({
  state,
  reason,
  rejectedManually,
  size = "sm",
}: {
  state: ModerationState;
  reason: string | null;
  rejectedManually?: boolean;
  size?: "sm" | "lg";
}) => {
  const cls =
    size === "lg"
      ? "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium"
      : "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium";
  const iconCls = size === "lg" ? "h-4 w-4" : "h-3 w-3";

  if (state === "DENIDED") {
    return (
      <span className={`${cls} bg-red-100 text-red-700`}>
        <AlertCircle className={iconCls} />
        {rejectedManually ? "Отклонено вручную" : "Отклонено ИИ"}
      </span>
    );
  }
  if (state === "APPROVED" && reason === "Одобрено ИИ автоматически") {
    return (
      <span className={`${cls} bg-green-100 text-green-700`}>
        <Check className={iconCls} />
        Одобрено ИИ
      </span>
    );
  }
  if (state === "APPROVED") {
    return (
      <span className={`${cls} bg-emerald-100 text-emerald-700`}>
        <Check className={iconCls} />
        Одобрено вручную
      </span>
    );
  }
  if (state === "AI_REVIEWED") {
    return (
      <span className={`${cls} bg-blue-100 text-blue-700`}>
        <Clock className={iconCls} />
        После ИИ → Руч. проверка
      </span>
    );
  }
  // MODERATE — new, awaiting AI
  return (
    <span className={`${cls} bg-amber-100 text-amber-700`}>
      <Clock className={iconCls} />
      {size === "lg" ? "Ручная проверка" : "Руч. проверка"}
    </span>
  );
};

// ─── Filter tabs ─────────────────────────────────────────────────────────────

const FILTERS: { value: ModerationFilter; label: string }[] = [
  { value: "MODERATE", label: "На модерации сейчас" },
  { value: "MANUAL", label: "На ручной проверке" },
  { value: "DENIED", label: "Отклонённые ИИ" },
  { value: "DENIED_MANUAL", label: "Отклонено при ручной проверке" },
  { value: "APPROVED_AI", label: "Одобрено ИИ" },
  { value: "APPROVED_MANUAL", label: "Одобрено после ручной проверки" },
];

// ─── Lightbox ─────────────────────────────────────────────────────────────────

const Lightbox = ({
  images,
  initialIndex,
  alt,
  onClose,
}: {
  images: string[];
  initialIndex: number;
  alt: string;
  onClose: () => void;
}) => {
  const [idx, setIdx] = useState(initialIndex);
  const [mounted, setMounted] = useState(false);
  const total = images.length;

  const prev = useCallback(() => setIdx((i) => (i === 0 ? total - 1 : i - 1)), [total]);
  const next = useCallback(() => setIdx((i) => (i === total - 1 ? 0 : i + 1)), [total]);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "ArrowLeft") { e.stopPropagation(); prev(); }
      if (e.key === "ArrowRight") { e.stopPropagation(); next(); }
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [onClose, prev, next]);

  if (!mounted) return null;

  const src = images[idx];

  return createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 99999 }}>

      {/* Backdrop — covers everything including the dialog */}
      <div
        style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.92)", cursor: "zoom-out" }}
        onClick={onClose}
      />

      {/* Image */}
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
        <img
          key={src}
          alt={alt}
          style={{ maxHeight: "90vh", maxWidth: "90vw", borderRadius: 8, objectFit: "contain", boxShadow: "0 25px 50px rgba(0,0,0,0.5)" }}
          src={src}
        />
      </div>

      {/* Counter */}
      {total > 1 && (
        <div style={{ position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)", background: "rgba(0,0,0,0.6)", color: "#fff", borderRadius: 999, padding: "4px 12px", fontSize: 14, pointerEvents: "none", whiteSpace: "nowrap" }}>
          {idx + 1} / {total}
        </div>
      )}

      {/* Close */}
      <button
        style={{ position: "absolute", top: 16, right: 16, background: "rgba(0,0,0,0.6)", border: "none", borderRadius: 999, padding: 8, cursor: "pointer", color: "#fff", display: "flex" }}
        type="button"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
      >
        <X style={{ width: 24, height: 24 }} />
      </button>

      {/* Prev */}
      {total > 1 && (
        <button
          style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.6)", border: "none", borderRadius: 999, padding: 12, cursor: "pointer", color: "#fff", display: "flex" }}
          type="button"
          onClick={(e) => { e.stopPropagation(); prev(); }}
        >
          <ChevronLeft style={{ width: 28, height: 28 }} />
        </button>
      )}

      {/* Next */}
      {total > 1 && (
        <button
          style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", background: "rgba(0,0,0,0.6)", border: "none", borderRadius: 999, padding: 12, cursor: "pointer", color: "#fff", display: "flex" }}
          type="button"
          onClick={(e) => { e.stopPropagation(); next(); }}
        >
          <ChevronRight style={{ width: 28, height: 28 }} />
        </button>
      )}
    </div>,
    document.body,
  );
};

// ─── Detail dialog ────────────────────────────────────────────────────────────

const ProductDetailDialog = ({
  productId,
  open,
  onOpenChange,
  onApprove,
  onReject,
  isActing,
}: {
  productId: number | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onApprove: (id: number) => void;
  onReject: (id: number) => void;
  isActing: boolean;
}) => {
  const { data: product, isLoading } = useModerationProduct(open ? productId : null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setCurrentImageIndex(0);
    setLightboxOpen(false);
  }, [product?.id]);

  const resolveImage = useCallback((url?: string | null) => {
    if (!url) return "";
    return url.startsWith("/admin/") ? `${API_BASE_URL}${url}` : url;
  }, []);
  const images = (product?.images ?? []).map(resolveImage);
  const imageCount = images.length;
  const hasManyImages = imageCount > 1;
  const activeImage = imageCount > 0 ? images[currentImageIndex] : null;

  const showPrevImage = useCallback(() => {
    if (!product || imageCount <= 1) return;
    setCurrentImageIndex((prev) => (prev === 0 ? imageCount - 1 : prev - 1));
  }, [product, imageCount]);

  const showNextImage = useCallback(() => {
    if (!product || imageCount <= 1) return;
    setCurrentImageIndex((prev) => (prev === imageCount - 1 ? 0 : prev + 1));
  }, [product, imageCount]);

  const [lightboxInitialIndex, setLightboxInitialIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  return (
    <>
      {open && mounted && createPortal(
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 49 }}
          onClick={() => { if (!lightboxOpen) onOpenChange(false); }}
        />,
        document.body,
      )}
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent
        className="!max-w-5xl w-[calc(100vw-32px)] p-0 overflow-hidden"
        onInteractOutside={(e) => { if (lightboxOpen) e.preventDefault(); }}
        onPointerDownOutside={(e) => { if (lightboxOpen) e.preventDefault(); }}
      >
        {/* Inner wrapper owns height + flex so it's free from the CSS module's display:grid */}
        <div className="flex flex-col" style={{ height: "90vh" }}>
          {/* Header */}
          <div className="flex-shrink-0 border-b px-6 py-4">
            <DialogTitle className="text-lg font-semibold">Детали товара</DialogTitle>
          </div>

          {isLoading || !product ? (
            <div className="flex flex-1 items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-blue-500" />
            </div>
          ) : (
            <>
              {/* Two-column scrollable body */}
              <div className="flex flex-1 overflow-hidden min-h-0">
                {/* Left column — images + seller */}
                <div className="flex w-72 flex-shrink-0 flex-col gap-4 overflow-y-auto border-r bg-gray-50 p-5">
                  {/* Images */}
                  {imageCount > 0 ? (
                    <div className="flex flex-col gap-3">
                      <div className="group relative aspect-square w-full overflow-hidden rounded-xl border bg-white shadow-sm">
                        <Image
                          alt={product.name}
                          className="cursor-zoom-in object-cover"
                          fill
                          sizes="272px"
                          src={activeImage!}
                          unoptimized
                          onClick={() => { setLightboxInitialIndex(currentImageIndex); setLightboxOpen(true); }}
                        />

                        {/* Fullscreen hint */}
                        <button
                          aria-label="Открыть на весь экран"
                          className="absolute left-2 top-2 rounded-full bg-black/55 p-1.5 text-white opacity-0 transition hover:bg-black/70 group-hover:opacity-100"
                          type="button"
                          onClick={() => { setLightboxInitialIndex(currentImageIndex); setLightboxOpen(true); }}
                        >
                          <Maximize2 className="h-4 w-4" />
                        </button>

                        {hasManyImages && (
                          <>
                            <button
                              aria-label="Предыдущее фото"
                              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white transition hover:bg-black/70"
                              type="button"
                              onClick={showPrevImage}
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              aria-label="Следующее фото"
                              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white transition hover:bg-black/70"
                              type="button"
                              onClick={showNextImage}
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                            <div className="absolute bottom-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-xs text-white">
                              {currentImageIndex + 1} / {imageCount}
                            </div>
                          </>
                        )}
                      </div>
                      {hasManyImages && (
                        <div className="grid grid-cols-3 gap-2">
                          {images.map((src, i) => (
                            <div
                              key={i}
                              className={`relative aspect-square cursor-pointer overflow-hidden rounded-lg border bg-white transition ${
                                i === currentImageIndex ? "ring-2 ring-blue-500" : "hover:ring-2 hover:ring-blue-300"
                              }`}
                              role="button"
                              tabIndex={0}
                              onClick={() => setCurrentImageIndex(i)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setCurrentImageIndex(i);
                                }
                              }}
                            >
                              <Image
                                alt={product.name}
                                className="object-cover"
                                fill
                                sizes="84px"
                                src={src}
                                unoptimized
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex aspect-square w-full items-center justify-center rounded-xl border bg-white text-sm text-gray-400">
                      Нет фото
                    </div>
                  )}

                  {/* Seller */}
                  <div className="rounded-xl border bg-white p-4 text-sm shadow-sm">
                    <p className="mb-3 font-semibold text-gray-800">Продавец</p>
                    <div className="space-y-1.5">
                      <InfoRow label="ID" value={String(product.user.id)} />
                      <div className="flex gap-2">
                        <span className="min-w-24 flex-shrink-0 font-medium text-gray-500">Имя:</span>
                        <a
                          href={`/admin/users/${product.user.id}`}
                          className="text-blue-600 break-all hover:underline"
                          title="Карточка пользователя: товары, отзывы, сделки"
                        >
                          {product.user.fullName}
                        </a>
                        <a
                          href={`/seller/${product.user.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-gray-400 hover:text-blue-600"
                          title="Публичный профиль"
                        >
                          ↗
                        </a>
                      </div>
                      <InfoRow label="Email" value={product.user.email} />
                      <InfoRow label="Телефон" value={product.user.phoneNumber} />
                      <InfoRow
                        label="Тип"
                        value={
                          product.user.profileType === "INDIVIDUAL"
                            ? "Физ. лицо"
                            : product.user.profileType === "OOO"
                              ? "ООО"
                              : product.user.profileType === "IP"
                                ? "ИП"
                                : product.user.profileType
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Right column — details (scrollable) */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {/* Status badge */}
                  <div>
                    <ModerateBadge
                      state={product.moderateState}
                      reason={product.moderationRejectionReason}
                      size="lg"
                    />
                  </div>

                  {product.moderationRejectionReason && product.moderateState !== "APPROVED" && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 leading-relaxed">
                      <span className="font-semibold">Причина: </span>
                      {fixMojibake(product.moderationRejectionReason)}
                    </div>
                  )}

                  {/* Main info */}
                  <div className="rounded-xl border bg-white p-5 shadow-sm">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Основная информация
                    </p>
                    <div className="space-y-3 text-sm">
                      <InfoRow label="Название" value={product.name} />
                      <InfoRow label="Цена" value={`${product.price.toLocaleString("ru-RU")} ₽`} />
                      <InfoRow
                        label="Тип размещения"
                        value={
                          product.promotionLevel && product.promotionLevel >= 100
                            ? `VIP (${product.promotionName || "Платное"})`
                            : (product.promotionLevel && product.promotionLevel > 0) || product.hasPromotion
                              ? `В топе (${product.promotionName || "Платное"})`
                              : "Бесплатное"
                        }
                      />
                      <InfoRow
                        label="Категория"
                        value={`${product.category.name} / ${product.subCategory.name}${product.type ? ` / ${product.type.name}` : ""}`}
                      />
                      {product.createdAt && (
                        <InfoRow label="Дата публикации" value={new Date(product.createdAt).toLocaleDateString("ru-RU")} />
                      )}
                      {product.expiresAt && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-500 flex-shrink-0">Срок размещения:</span>
                          <span
                            className={`font-medium text-right ${
                              product.isExpired
                                ? "text-red-600"
                                : typeof product.daysUntilExpiration === "number" && product.daysUntilExpiration <= 3
                                  ? "text-orange-500"
                                  : "text-gray-800"
                            }`}
                          >
                            {product.isExpired
                              ? "⛔ Истёк"
                              : typeof product.daysUntilExpiration === "number"
                                ? `⏱ Осталось ${product.daysUntilExpiration} дн.`
                                : new Date(product.expiresAt).toLocaleDateString("ru-RU")}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>


                  {/* Description */}
                  <div className="rounded-xl border bg-white p-5 shadow-sm">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Описание
                    </p>
                    <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                      {product.description || "—"}
                    </p>
                  </div>

                  {/* Field values */}
                  {product.fieldValues.length > 0 && (
                    <div className="rounded-xl border bg-white p-5 shadow-sm">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Характеристики
                      </p>
                      <div className="flex flex-col gap-2.5 text-sm">
                        {product.fieldValues.map((fv, i) => (
                          <InfoRow key={i} label={fv.field.name} value={fv.value} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions — pinned bottom */}
              <div className="flex-shrink-0 flex gap-3 border-t bg-white px-6 py-4">
                <Button
                  className="flex-1 bg-green-500 hover:bg-green-600 text-white"
                  disabled={isActing}
                  onClick={() => onApprove(product.id)}
                >
                  <Check className="mr-2 h-4 w-4" />
                  Одобрить
                </Button>
                <Button
                  className="flex-1 bg-red-500 hover:bg-red-600 text-white"
                  disabled={isActing}
                  onClick={() => onReject(product.id)}
                >
                  <X className="mr-2 h-4 w-4" />
                  Отклонить
                </Button>
              </div>
            </>
          )}
        </div>

      </DialogContent>

      {lightboxOpen && product && imageCount > 0 && (
        <Lightbox
          images={images}
          initialIndex={lightboxInitialIndex}
          alt={product.name}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </Dialog>
    </>
  );
};

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex gap-2">
    <span className="min-w-24 flex-shrink-0 font-medium text-gray-500">{label}:</span>
    <span className="text-gray-900 break-all">{value}</span>
  </div>
);

// ─── Reject modal ─────────────────────────────────────────────────────────────

const RejectModal = ({
  open,
  onClose,
  onConfirm,
  isPending,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isPending: boolean;
}) => {
  const [reason, setReason] = useState("");

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Причина отклонения</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-gray-600">
          Укажите причину — она будет отправлена владельцу товара.
        </p>
        <Textarea
          className="min-h-28"
          placeholder="Например: некачественные фотографии, неполное описание..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="flex gap-2 pt-1">
          <Button className="flex-1" variant="success" onClick={onClose}>
            Отмена
          </Button>
          <Button
            className="flex-1 bg-red-500 hover:bg-red-600"
            disabled={!reason.trim() || isPending}
            onClick={() => onConfirm(reason.trim())}
          >
            Отклонить
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ─── Product row ──────────────────────────────────────────────────────────────

const ProductRow = ({
  product,
  onView,
  onApprove,
  onReject,
  isActing,
}: {
  product: ModerationProduct;
  onView: (id: number) => void;
  onApprove: (id: number) => void;
  onReject: (id: number) => void;
  isActing: boolean;
}) => {
  const rawThumb = product.images?.[0];
  const thumb = rawThumb
    ? rawThumb.startsWith("/admin/")
      ? `${API_BASE_URL}${rawThumb}`
      : rawThumb
    : undefined;

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-white p-4 shadow-sm sm:flex-row sm:items-start">
      {/* Thumbnail */}
      <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-md border bg-gray-100">
        {thumb ? (
          <img alt={product.name} className="h-full w-full object-cover" loading="lazy" src={thumb} />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-gray-400">
            Нет фото
          </div>
        )}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-start gap-2">
          <span className="font-medium text-gray-900 truncate">{product.name}</span>
          <ModerateBadge
            state={product.moderateState}
            reason={product.moderationRejectionReason}
            rejectedManually={product.rejectedManually}
          />
          {product.promotionLevel && product.promotionLevel >= 100 ? (
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
              VIP {product.promotionName ? `• ${product.promotionName}` : ""}
            </span>
          ) : (product.promotionLevel && product.promotionLevel > 0) || product.hasPromotion ? (
            <span className="rounded bg-pink-100 px-2 py-0.5 text-xs font-semibold text-pink-700">
              В топе {product.promotionName ? `• ${product.promotionName}` : ""}
            </span>
          ) : (
            <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
              Бесплатное
            </span>
          )}
        </div>

        <p className="text-sm text-gray-500">
          {product.category.name} / {product.subCategory.name}
        </p>

        <p className="text-sm font-medium text-gray-800">
          {product.price.toLocaleString("ru-RU")} ₽
        </p>

        <p className="text-xs text-gray-500">
          {product.user.fullName} · {product.user.email}
        </p>

        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 pt-0.5">
          {product.createdAt && (
            <span>Публикация: {new Date(product.createdAt).toLocaleDateString("ru-RU")}</span>
          )}
          {product.expiresAt && (
            <span className={product.isExpired ? "text-red-600 font-semibold" : "text-emerald-700 font-medium"}>
              {product.isExpired
                ? "Срок истёк"
                : typeof product.daysUntilExpiration === "number"
                  ? `Истекает через ${product.daysUntilExpiration} дн.`
                  : `До ${new Date(product.expiresAt).toLocaleDateString("ru-RU")}`}
            </span>
          )}
        </div>

        {product.moderationRejectionReason && (
          <p className="text-xs text-red-600">
            <span className="font-medium">Причина: </span>
            {fixMojibake(product.moderationRejectionReason)}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-shrink-0 gap-1.5">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full border bg-white shadow-sm transition hover:scale-105 disabled:opacity-40"
          disabled={isActing}
          title="Просмотр"
          type="button"
          onClick={() => onView(product.id)}
        >
          <Eye className="h-4 w-4 text-blue-600" />
        </button>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full border bg-white shadow-sm transition hover:scale-105 disabled:opacity-40"
          disabled={isActing}
          title="Одобрить"
          type="button"
          onClick={() => onApprove(product.id)}
        >
          <Check className="h-4 w-4 text-green-600" />
        </button>
        <button
          className="flex h-8 w-8 items-center justify-center rounded-full border bg-white shadow-sm transition hover:scale-105 disabled:opacity-40"
          disabled={isActing}
          title="Отклонить"
          type="button"
          onClick={() => onReject(product.id)}
        >
          <X className="h-4 w-4 text-red-600" />
        </button>
      </div>
    </div>
  );
};

// ─── Main page ────────────────────────────────────────────────────────────────

const ModerationPage = () => {
  const [filter, setFilter] = useState<ModerationFilter>("MODERATE");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [actingId, setActingId] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isError, refetch } = useProductsToModerate(
    filter,
    page,
    pageSize,
    debouncedSearch,
  );
  const moderateMutation = useModerateProductMutation();
  const queryClient = useQueryClient();
  const [isRechecking, setIsRechecking] = useState(false);

  const handleRecheckAI = async () => {
    setIsRechecking(true);
    try {
      const res = await api<{ ok: boolean; count: number }>("/admin/moderation/recheck-ai", {
        method: "POST",
      });
      const count = res?.count ?? 0;
      toast.success(
        count > 0
          ? `Отправлено на проверку ИИ: ${count} товаров. Они будут проверены автоматически.`
          : "Нет товаров для повторной проверки ИИ",
      );
      queryClient.invalidateQueries({ queryKey: ["productsToModerate"] });
    } catch {
      toast.error("Ошибка при отправке товаров на проверку ИИ");
    } finally {
      setIsRechecking(false);
    }
  };

  const handleApprove = async (productId: number) => {
    setActingId(productId);
    try {
      await moderateMutation.mutateAsync({ productId, status: "APPROVED" });
      toast.success("Товар одобрен");
      setDetailId(null);
    } catch {
      toast.error("Ошибка при одобрении товара");
    } finally {
      setActingId(null);
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!rejectTargetId) return;
    setActingId(rejectTargetId);
    try {
      await moderateMutation.mutateAsync({
        productId: rejectTargetId,
        status: "DENIDED",
        reason,
      });
      toast.success("Товар отклонён");
      setRejectTargetId(null);
      setDetailId(null);
    } catch {
      toast.error("Ошибка при отклонении товара");
    } finally {
      setActingId(null);
    }
  };

  const handleFilterChange = (f: ModerationFilter) => {
    setFilter(f);
    setPage(1);
  };

  const isActing = actingId !== null;

  return (
    <div className="space-y-6">
      <MobileHeader title="Модерация товаров" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Typography className="text-2xl font-bold sm:text-3xl">Модерация товаров</Typography>
          <Typography className="mt-1 text-sm text-gray-600">
            {data ? `Всего: ${data.total}` : "Управление товарами на проверке"}
          </Typography>
        </div>
        <button
          type="button"
          onClick={handleRecheckAI}
          disabled={isRechecking}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition disabled:opacity-50 w-fit"
          title="Сбросить ошибки и отправить товары на проверку ИИ заново"
        >
          <Sparkles className="h-4 w-4" />
          {isRechecking ? "Отправка..." : "Отправить на проверку ИИ"}
        </button>
      </div>

      {/* Search + Filter tabs + page size */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Поиск по названию, описанию, ID товара или продавцу..."
            className="w-full rounded-lg border bg-white py-2 pl-9 pr-9 text-sm text-gray-900 shadow-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              aria-label="Очистить поиск"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border bg-white p-1 shadow-sm w-fit">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                filter === f.value ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
              type="button"
              onClick={() => handleFilterChange(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span>Показывать по:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-lg border bg-white px-2.5 py-1.5 text-sm font-medium text-gray-800 shadow-sm"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-lg bg-white p-16 shadow-sm">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-blue-500" />
        </div>
      ) : isError ? (
        <div className="rounded-lg bg-white p-12 text-center shadow-sm space-y-3">
          <Typography className="text-red-600 font-medium">Не удалось загрузить товары на модерации</Typography>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Повторить
          </Button>
        </div>
      ) : !data?.items.length ? (
        <div className="rounded-lg bg-white p-16 text-center shadow-sm">
          <Typography className="text-gray-500">Нет товаров на модерации</Typography>
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((product) => (
            <ProductRow
              key={product.id}
              isActing={isActing}
              product={product}
              onApprove={handleApprove}
              onReject={(id) => {
                setRejectTargetId(id);
              }}
              onView={(id) => setDetailId(id)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.pages > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            className="flex h-9 w-9 items-center justify-center rounded-lg border bg-white shadow-sm disabled:opacity-40 hover:bg-gray-50"
            disabled={page === 1}
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {Array.from({ length: data.pages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === data.pages || Math.abs(p - page) <= 2)
            .reduce<(number | "ellipsis")[]>((acc, p, idx, arr) => {
              if (idx > 0 && p - arr[idx - 1] > 1) acc.push("ellipsis");
              acc.push(p);
              return acc;
            }, [])
            .map((item, idx) =>
              item === "ellipsis" ? (
                <span key={`e-${idx}`} className="px-1.5 text-sm text-gray-400">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPage(item)}
                  className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2.5 text-sm font-medium shadow-sm transition ${
                    page === item
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {item}
                </button>
              ),
            )}
          <button
            className="flex h-9 w-9 items-center justify-center rounded-lg border bg-white shadow-sm disabled:opacity-40 hover:bg-gray-50"
            disabled={page === data.pages}
            type="button"
            onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Detail dialog */}
      <ProductDetailDialog
        isActing={isActing}
        open={detailId !== null}
        productId={detailId}
        onApprove={handleApprove}
        onOpenChange={(v) => !v && setDetailId(null)}
        onReject={(id) => setRejectTargetId(id)}
      />

      {/* Reject reason modal */}
      <RejectModal
        isPending={moderateMutation.isPending}
        open={rejectTargetId !== null}
        onClose={() => setRejectTargetId(null)}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
};

export default ModerationPage;
