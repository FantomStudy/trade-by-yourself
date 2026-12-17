"use client";

import type { Deal } from "@/types";
import type { User } from "@/types";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, Loader2, MessageSquare, Package, ReceiptText, Star, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { use, useMemo, useState } from "react";

import { Typography } from "@/components/ui";
import { findAllUsers, getAdminDeals } from "@/api/requests";
import { getAllReviewsAdmin, type Review } from "@/lib/api/requests/reviews";
import { getAdminUserProducts, type AdminUserProduct } from "@/lib/api/requests/product/get-admin-user-products";
import { DEAL_STATUS_LABELS } from "@/lib/deal-log";
import { formatUserRole } from "@/lib/format-user-role";
import { toCurrency } from "@/lib/format";

import { MobileHeader } from "../../_components/admin-sidebar";
import { UserProductsDialog } from "../_components/user-products-dialog";
import { UserReviewsDialog } from "../_components/user-reviews-dialog";

type Tab = "products" | "reviews" | "deals";

const MODERATE_LABELS: Record<string, { text: string; cls: string }> = {
  APPROVED: { text: "Одобрено", cls: "bg-green-100 text-green-800" },
  MODERATE: { text: "На модерации", cls: "bg-yellow-100 text-yellow-800" },
  AI_REVIEWED: { text: "На модерации", cls: "bg-yellow-100 text-yellow-800" },
  DENIDED: { text: "Отклонено", cls: "bg-red-100 text-red-800" },
  DENIED: { text: "Отклонено", cls: "bg-red-100 text-red-800" },
  DRAFT: { text: "Черновик", cls: "bg-gray-100 text-gray-700" },
};

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-white px-3 py-2">
      <div className="text-[11px] text-gray-500">{label}</div>
      <div className="text-sm font-semibold text-gray-900">{value}</div>
    </div>
  );
}

function productImage(p: AdminUserProduct): string | null {
  const img = p.images?.[0];
  if (!img || typeof img !== "string") return null;
  if (img.length > 512 || img.startsWith("data:")) return null;
  return img;
}

export default function AdminUserDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const id = Number(userId);
  const [tab, setTab] = useState<Tab>("products");
  const [productsOpen, setProductsOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: findAllUsers,
  });
  const user: User | undefined = users.find((u) => u.id === id);

  const { data: products = [], isLoading: productsLoading } = useQuery({
    queryKey: ["admin-user-products", id],
    queryFn: () => getAdminUserProducts(id),
    enabled: Number.isFinite(id),
  });

  const { data: reviews = [], isLoading: reviewsLoading } = useQuery({
    queryKey: ["admin-user-reviews", id],
    queryFn: async (): Promise<Review[]> => {
      const res = await getAllReviewsAdmin({ userId: id, limit: 100 });
      return Array.isArray(res?.reviews) ? res.reviews : [];
    },
    enabled: Number.isFinite(id),
  });

  const { data: allDeals = [], isLoading: dealsLoading } = useQuery({
    queryKey: ["admin-deals"],
    queryFn: getAdminDeals,
  });
  const deals: Deal[] = useMemo(
    () => allDeals.filter((d) => d.buyer.id === id || d.seller.id === id).sort((a, b) => b.id - a.id),
    [allDeals, id],
  );

  if (usersLoading) {
    return (
      <div className="flex items-center justify-center p-10">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div>
        <MobileHeader title="Пользователь" />
        <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> К списку пользователей
        </Link>
        <Typography>Пользователь #{userId} не найден.</Typography>
      </div>
    );
  }

  return (
    <div>
      <MobileHeader title={user.fullName} />

      <Link href="/admin/users" className="mb-4 inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">
        <ArrowLeft className="h-4 w-4" /> К списку пользователей
      </Link>

      {/* Шапка профиля */}
      <div className="mb-4 rounded-lg border bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
              <UserIcon className="h-6 w-6" />
            </div>
            <div>
              <Typography variant="h1" className="text-xl font-bold">
                {user.fullName}
              </Typography>
              <div className="text-xs text-gray-500">
                ID {user.id} · {formatUserRole(user.role)} ·{" "}
                <span className={user.isBanned ? "font-semibold text-red-600" : "font-semibold text-green-700"}>
                  {user.isBanned ? "Заблокирован" : "Активен"}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/seller/${user.id}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
            >
              Публичный профиль / ЛК продавца <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Link
              href={`/admin/deals?q=${user.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            >
              <ReceiptText className="h-3.5 w-3.5" /> Сделки в админке
            </Link>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Email" value={<span className="break-all">{user.email || "—"} {user.isEmailVerified ? "✓" : ""}</span>} />
          <Stat label="Телефон" value={`${user.phoneNumber || "—"} ${user.isPhoneVerified ? "✓" : ""}`} />
          <Stat label="Тип профиля" value={user.profileType === "INDIVIDUAL" ? "Физ. лицо" : "Юр. лицо"} />
          <Stat label="Рейтинг" value={user.rating ?? "—"} />
          <Stat label="Баланс" value={`${(user.balance ?? 0).toFixed(2)} ₽`} />
          <Stat label="Бонусы" value={`${(user.bonusBalance ?? 0).toFixed(2)} ₽`} />
          <Stat
            label="Лимит бесплатных"
            value={`${user.adsLimit?.remaining ?? "?"} / ${user.adsLimit?.total ?? 6}`}
          />
          <Stat label="Регистрация" value={user.createdAt ? new Date(user.createdAt).toLocaleDateString("ru-RU") : "—"} />
        </div>

        {user.productStats && (
          <div className="mt-3 text-xs text-gray-600">
            Объявления: всего {user.productStats.total} · активных {user.productStats.active} · на модерации{" "}
            {user.productStats.moderation} · черновиков {user.productStats.drafts} · скрытых {user.productStats.hidden}{" "}
            · отклонённых {user.productStats.denied}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
            onClick={() => setProductsOpen(true)}
          >
            Управление объявлениями (скрыть / удалить)
          </button>
          <button
            type="button"
            className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
            onClick={() => setReviewsOpen(true)}
          >
            Управление отзывами
          </button>
        </div>
      </div>

      {/* Вкладки */}
      <div className="mb-3 flex gap-2 border-b">
        {(
          [
            ["products", `Товары (${products.length})`, Package],
            ["reviews", `Отзывы (${reviews.length})`, MessageSquare],
            ["deals", `Сделки (${deals.length})`, ReceiptText],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium ${
              tab === key ? "border-blue-600 text-blue-700" : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {tab === "products" && (
        <div className="space-y-2">
          {productsLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          ) : products.length === 0 ? (
            <Typography className="text-sm text-gray-500">Объявлений нет.</Typography>
          ) : (
            products.map((p) => {
              const badge = MODERATE_LABELS[p.moderateState ?? ""] ?? { text: p.moderateState ?? "—", cls: "bg-gray-100 text-gray-700" };
              const img = productImage(p);
              return (
                <div key={p.id} className="flex items-center gap-3 rounded-lg border bg-white p-3">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-14 w-14 shrink-0 rounded object-cover" />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-400">
                      <Package className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${p.id}`} target="_blank" className="block truncate text-sm font-semibold text-blue-700 hover:underline">
                      {p.name}
                    </Link>
                    <div className="text-xs text-gray-500">
                      ID {p.id} · {toCurrency(p.price)} · {p.createdAt}
                    </div>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}>{badge.text}</span>
                  {p.isHide && <span className="rounded bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-800">Скрыто</span>}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "reviews" && (
        <div className="space-y-2">
          {reviewsLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          ) : reviews.length === 0 ? (
            <Typography className="text-sm text-gray-500">Отзывов нет.</Typography>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-lg border bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                  <Link href={`/admin/users/${r.reviewer.id}`} className="font-semibold text-blue-700 hover:underline">
                    {r.reviewer.fullName}
                  </Link>
                  <span>→</span>
                  <Link href={`/admin/users/${r.reviewedUser.id}`} className="font-semibold text-blue-700 hover:underline">
                    {r.reviewedUser.fullName}
                  </Link>
                  <span className="inline-flex items-center gap-0.5 text-amber-500">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {r.rating}
                  </span>
                  {r.date && <span className="text-gray-400">· {r.date}</span>}
                </div>
                <p className="mt-1 whitespace-pre-wrap text-gray-800">{r.text || <i className="text-gray-400">Без текста</i>}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "deals" && (
        <div className="space-y-2">
          {dealsLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          ) : deals.length === 0 ? (
            <Typography className="text-sm text-gray-500">Сделок нет.</Typography>
          ) : (
            deals.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3 text-xs">
                <Link href={`/admin/deals?q=${d.id}`} className="font-semibold text-blue-700 hover:underline">
                  Сделка #{d.id}
                </Link>
                <Link href={`/product/${d.product.id}`} target="_blank" className="text-blue-700 hover:underline">
                  {d.product.name}
                </Link>
                <span>
                  {d.buyer.id === id ? "Покупатель" : "Продавец"} ·{" "}
                  {d.buyer.id === id ? (
                    <Link href={`/admin/users/${d.seller.id}`} className="text-blue-700 hover:underline">
                      продавец: {d.seller.fullName}
                    </Link>
                  ) : (
                    <Link href={`/admin/users/${d.buyer.id}`} className="text-blue-700 hover:underline">
                      покупатель: {d.buyer.fullName}
                    </Link>
                  )}
                </span>
                <span className="font-semibold">{d.amounts.totalAmount} ₽</span>
                <span className="rounded bg-gray-100 px-2 py-0.5">{DEAL_STATUS_LABELS[d.statusCode] ?? d.statusCode}</span>
              </div>
            ))
          )}
        </div>
      )}

      <UserProductsDialog open={productsOpen} user={user} onOpenChange={setProductsOpen} />
      <UserReviewsDialog open={reviewsOpen} user={user} onOpenChange={setReviewsOpen} />
    </div>
  );
}
