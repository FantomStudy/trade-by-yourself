"use client";

import type { Product } from "@/types";

import { AlertCircle, Edit, Eye, EyeOff, Sparkles, Trash2, TrendingUp, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  useDeleteProductMutation,
  useExtendProductMutation,
  useToggleProductMutation,
  useUserInfo,
} from "@/api/hooks";
import { Dialog, DialogContent, DialogHeader, DialogTitle, Typography } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { formatCardAddress, toCurrency } from "@/lib/format";
import { fixMojibake } from "@/lib/fix-mojibake";
import { toast } from "sonner";
import { useAuth } from "@/lib/contexts";
import { getApiErrorMessage } from "@/lib/api/get-api-error-message";

import { ProductPreview } from "./product-preview/product-preview";

import styles from "./product-card.module.css";

interface MyProductCardProps {
  product: Product;
  selectable?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}

export const MyProductCard = ({
  product,
  selectable = false,
  isSelected = false,
  onToggleSelect,
}: MyProductCardProps) => {
  const router = useRouter();
  const { user } = useAuth();
  const { data: userInfo } = useUserInfo(user?.id);
  const deleteProductMutation = useDeleteProductMutation();
  const toggleProductMutation = useToggleProductMutation();
  const extendProductMutation = useExtendProductMutation();
  const [isExtending, setIsExtending] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [renewModalMode, setRenewModalMode] = useState<"extend" | "renewHidden" | null>(null);

  const remainingFree = userInfo?.adsLimit?.remaining ?? 0;
  const renewCost = userInfo?.adsLimit?.costPerAd ?? 50;
  const isRenewPaid = remainingFree <= 0;
  const totalBalance = (userInfo?.balance ?? 0) + (userInfo?.bonusBalance ?? 0);
  const hasEnoughBalance = totalBalance >= renewCost;

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!confirm("Вы уверены, что хотите удалить это объявление?")) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteProductMutation.mutateAsync(product.id);
      toast.success("Объявление удалено");
      router.refresh();
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error(fixMojibake(getApiErrorMessage(error, "Ошибка при удалении товара")));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    router.push(`/profile/my-products/${product.id}`);
  };

  const executeToggle = async () => {
    setIsToggling(true);
    try {
      const res = await toggleProductMutation.mutateAsync(product.id);
      setRenewModalMode(null);
      toast.success(
        res?.message ||
          (product.isHide ? "Объявление возвращено в продажу" : "Объявление снято с продажи"),
      );
      router.refresh();
    } catch (error) {
      console.error("Error toggling product:", error);
      const message = fixMojibake(getApiErrorMessage(error, "Ошибка при изменении статуса товара"));
      toast.error(message);
    } finally {
      setIsToggling(false);
    }
  };

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Если товар скрыт, срок истёк и бесплатный лимит исчерпан — открываем модалку подтверждения списания 50 ₽
    if (product.isHide && Boolean(product.isExpired) && isRenewPaid) {
      setRenewModalMode("renewHidden");
      return;
    }

    await executeToggle();
  };

  const executeExtend = async () => {
    setIsExtending(true);
    try {
      const res = await extendProductMutation.mutateAsync(product.id);
      setRenewModalMode(null);
      toast.success(res?.message || "Объявление продлено на 30 дней");
      router.refresh();
    } catch (error) {
      console.error("Error extending product:", error);
      toast.error(fixMojibake(getApiErrorMessage(error, "Не удалось продлить объявление")));
    } finally {
      setIsExtending(false);
    }
  };

  const handleExtend = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isRenewPaid) {
      setRenewModalMode("extend");
      return;
    }
    await executeExtend();
  };

  const isDenied =
    product.moderateState === "DENIED" || product.moderateState === "DENIDED";
  const isOnModeration =
    product.moderateState === "MODERATE" || product.moderateState === "AI_REVIEWED";

  const getCardClassName = () => {
    if (product.isHide) return `${styles.card} ${styles.hiddenProduct}`;
    if (isOnModeration) return `${styles.card} ${styles.moderateProduct}`;
    if (isDenied) return `${styles.card} ${styles.deniedProduct}`;
    return styles.card;
  };

  const canExtend =
    !product.isHide &&
    !isOnModeration &&
    !isDenied &&
    !product.isExpired &&
    typeof product.daysUntilExpiration === "number" &&
    product.daysUntilExpiration <= 7;
  const canRenewHidden = Boolean(product.isHide && product.isExpired);

  const showLifetimeBadge = !isOnModeration && !isDenied;
  const lifetimeLabel =
    showLifetimeBadge && typeof product.daysUntilExpiration === "number"
      ? product.isExpired
        ? "Срок истек"
        : `Осталось ${product.daysUntilExpiration} дн.`
      : null;

  return (
    <article className={`${getCardClassName()} ${isSelected ? "ring-2 ring-blue-500 shadow-md" : ""}`}>
      <div className="relative">
        {selectable && (
          <div
            className="absolute top-2 left-2 z-20 flex items-center justify-center p-1.5 rounded-lg bg-white/90 hover:bg-white text-blue-600 shadow-md cursor-pointer transition-transform hover:scale-110"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSelect?.();
            }}
            title={isSelected ? "Снять выбор" : "Выбрать объявление"}
          >
            <input
              type="checkbox"
              checked={isSelected}
              readOnly
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer pointer-events-none"
            />
          </div>
        )}
        <Link href={`/product/${product.id}`}>
          <div className="relative">
            <ProductPreview images={product.images} />
            {product.isHide && (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-900/60 backdrop-blur-[2px]">
                <span className="text-center text-lg font-semibold text-red-500">Объявление снято с продажи</span>
              </div>
            )}
            {!product.isHide && product.isReserved && (
              <div className="absolute inset-0 flex items-center justify-center bg-amber-900/55 backdrop-blur-[2px]">
                <span className="text-center text-lg font-semibold text-amber-100">Зарезервировано</span>
              </div>
            )}
            {isOnModeration && (
              <div className="absolute inset-0 flex items-center justify-center bg-blue-900/60 backdrop-blur-[2px]">
                <span className="text-center text-lg font-semibold text-blue-200">На модерации</span>
              </div>
            )}
            {isDenied && (
              <div className="absolute inset-0 flex items-center justify-center bg-red-900/60 backdrop-blur-[2px]">
                <span className="text-center text-lg font-semibold text-red-200">Не прошел модерацию</span>
              </div>
            )}
          </div>
        </Link>

        <div className="absolute bottom-2 left-2 flex flex-col gap-1 z-10 pointer-events-none max-w-[60%]">
          {product.promotionLevel && product.promotionLevel >= 100 ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-amber-500 to-amber-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg backdrop-blur-[2px] truncate">
              <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">VIP {product.promotionName ? `• ${product.promotionName}` : ""}</span>
            </span>
          ) : (product.promotionLevel && product.promotionLevel > 0) || product.hasPromotion ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-pink-500 to-pink-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-[2px] truncate">
              <Zap className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">В топе {product.promotionName ? `• ${product.promotionName}` : ""}</span>
            </span>
          ) : null}
        </div>

        {typeof product.viewsCount === "number" && (
          <div className="absolute bottom-2 right-2 z-10 pointer-events-none">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900/80 backdrop-blur-[2px] px-2.5 py-1 text-[11px] font-medium text-white shadow-md">
              <Eye className="h-3.5 w-3.5 text-slate-300 flex-shrink-0" />
              <span>{product.viewsCount}</span>
              {Boolean(product.todayViewsCount && product.todayViewsCount > 0) && (
                <span className="text-emerald-400 font-semibold">(+{product.todayViewsCount})</span>
              )}
            </span>
          </div>
        )}

        <div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1">
            {!isOnModeration && !isDenied && !product.isHide && (
              <Link
                href="/profile/promotion-request"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-md transition-all hover:scale-110 hover:bg-white text-amber-600 hover:text-amber-700"
                title="Продвижение (поднять в поиске)"
              >
                <TrendingUp className="h-3.5 w-3.5" />
              </Link>
            )}
            <button
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-md transition-all hover:scale-110 hover:bg-white disabled:opacity-50"
              disabled={isDeleting || isToggling}
              title={product.isHide ? "Вернуть в продажу" : "Снять с продажи"}
              type="button"
              onClick={handleToggle}
            >
              {product.isHide ? <Eye className="h-3.5 w-3.5 text-green-600" /> : <EyeOff className="h-3.5 w-3.5 text-orange-600" />}
            </button>
            <button
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-md transition-all hover:scale-110 hover:bg-white disabled:opacity-50"
              disabled={isDeleting || isToggling}
              title="Редактировать"
              type="button"
              onClick={handleEdit}
            >
              <Edit className="h-3.5 w-3.5 text-blue-600" />
            </button>
            <button
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-md transition-all hover:scale-110 hover:bg-white disabled:opacity-50"
              disabled={isDeleting || isToggling}
              title={isDeleting ? "Удаление..." : "Удалить"}
              type="button"
              onClick={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5 text-red-600" />
            </button>
          </div>

          {lifetimeLabel ? (
            <div
              className={`${styles.expirationBadge} ${product.isExpired ? styles.expiredBadge : ""}`}
              title={product.expiresAt ? `Действует до ${product.expiresAt}` : undefined}
            >
              {lifetimeLabel}
            </div>
          ) : null}
        </div>
      </div>

      <div className={styles.info}>
        <Link href={`/product/${product.id}`}>
          <Typography className={`${styles.name} ${product.isHide ? styles.hiddenText : ""}`}>
            {product.name}
          </Typography>
        </Link>

        <div className={styles.meta}>
          <Typography className={product.isHide ? styles.hiddenText : ""}>
            {formatCardAddress(product.address)}
          </Typography>
          <Typography className={product.isHide ? styles.hiddenText : ""}>{product.createdAt}</Typography>
          <Typography className={product.isHide ? styles.hiddenText : ""}>
            В наличии: {product.quantity ?? 1} шт.
          </Typography>
        </div>

        <Typography className={`${styles.price} ${product.isHide ? styles.hiddenText : ""}`}>
          {toCurrency(product.price)}
        </Typography>

        {(canExtend || canRenewHidden) && (
          <button
            type="button"
            disabled={isExtending || isToggling || isDeleting}
            onClick={canRenewHidden ? handleToggle : handleExtend}
            className="mt-2 w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {isExtending || isToggling
              ? "Продлеваем..."
              : canRenewHidden
                ? isRenewPaid
                  ? `Продлить на 30 дней — ${renewCost} ₽`
                  : "Продлить на 30 дней"
                : isRenewPaid
                  ? `Продлить на 30 дней (${product.daysUntilExpiration} дн.) — ${renewCost} ₽`
                  : `Продлить на 30 дней (осталось ${product.daysUntilExpiration} дн.)`}
          </button>
        )}

        {isDenied && (
          <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 leading-relaxed">
            <div className="flex items-start gap-1.5">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              <div>
                <span className="font-semibold">Отклонено модерацией.</span>
                {product.moderationRejectionReason ? (
                  <span className="block mt-0.5">{fixMojibake(product.moderationRejectionReason)}</span>
                ) : (
                  <span className="block mt-0.5 text-red-500">Причина не указана</span>
                )}
              </div>
            </div>
          </div>
        )}

        {product.moderateState === "AI_REVIEWED" && product.moderationRejectionReason && (
          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 leading-relaxed">
            <div className="flex items-start gap-1.5">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              <div>
                <span className="font-semibold">Требует проверки.</span>
                <span className="block mt-0.5">{fixMojibake(product.moderationRejectionReason)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Модальное окно подтверждения платного продления */}
      <Dialog open={renewModalMode !== null} onOpenChange={(open) => !open && setRenewModalMode(null)}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle>Продление объявления на 30 дней</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-700">
              Бесплатный лимит объявлений в этом месяце исчерпан ({userInfo?.adsLimit?.total ?? 6} из {userInfo?.adsLimit?.total ?? 6}).{" "}
              {renewModalMode === "renewHidden"
                ? `Вы собираетесь вернуть объявление «${product.name}» в продажу и продлить его размещение на 30 дней.`
                : `Вы собираетесь продлить размещение объявления «${product.name}» ещё на 30 дней.`}
            </p>
            <div className="space-y-2 rounded-lg border border-blue-100 bg-blue-50/70 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Стоимость продления:</span>
                <span className="font-bold text-gray-900">{renewCost} ₽</span>
              </div>
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>Доступно на счёте:</span>
                <span>
                  {userInfo?.balance ?? 0} ₽ (бонусы: {userInfo?.bonusBalance ?? 0} ₽)
                </span>
              </div>
            </div>
            {!hasEnoughBalance ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                Недостаточно средств на балансе. Пополните счёт в профиле, чтобы продлить объявление.
              </p>
            ) : (
              <p className="text-xs text-gray-500">
                Средства будут списаны автоматически: сначала с бонусного счёта, затем с основного баланса.
              </p>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isExtending || isToggling}
              onClick={() => setRenewModalMode(null)}
            >
              Отмена
            </Button>
            {hasEnoughBalance ? (
              <Button
                type="button"
                variant="primary"
                disabled={isExtending || isToggling}
                onClick={() => (renewModalMode === "renewHidden" ? executeToggle() : executeExtend())}
              >
                {isExtending || isToggling ? "Продлеваем..." : `Согласен, списать ${renewCost} ₽`}
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  setRenewModalMode(null);
                  router.push("/profile");
                }}
              >
                Пополнить баланс
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
};
