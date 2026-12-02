"use client";

import { CheckCircle2, ChevronLeft, ChevronRight, Clock, ExternalLink, History, XCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { api } from "@/lib/api/instance";
import { getApiErrorMessage } from "@/lib/api/get-api-error-message";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui";

interface BannerHistoryUser {
  id: number;
  fullName: string;
  email?: string;
  phoneNumber?: string | null;
  photo?: string | null;
}

interface BannerHistoryItem {
  id: number;
  name: string;
  photoUrl: string;
  place: string;
  navigateToUrl: string;
  moderateState: "APPROVED" | "DENIDED" | "MODERATE";
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
  user: BannerHistoryUser;
}

type HistoryFilter = "ALL" | "APPROVED" | "DENIDED" | "MODERATE";

interface BannerPlaceConfig {
  place: string;
  width: number;
  height: number;
  cardWidth: number;
  description: string;
}

const BANNER_CONFIGS: BannerPlaceConfig[] = [
  {
    place: "PRODUCT_FEED",
    width: 320,
    height: 400,
    cardWidth: 320,
    description: "Баннер в ленте карточек",
  },
  {
    place: "PROFILE",
    width: 660,
    height: 400,
    cardWidth: 380,
    description: "Большой баннер в ленте карточек",
  },
  {
    place: "CHATS",
    width: 1280,
    height: 400,
    cardWidth: 440,
    description: "Баннер среди чатов",
  },
  {
    place: "FAVORITES",
    width: 1280,
    height: 200,
    cardWidth: 460,
    description: "Баннер под хедером на главной странице",
  },
  {
    place: "SIDEBAR",
    width: 300,
    height: 300,
    cardWidth: 280,
    description: "Под левым сайдбаром в профиле",
  },
];

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  APPROVED: { label: "Одобрен", className: "bg-emerald-100 text-emerald-800" },
  DENIDED: { label: "Отклонён", className: "bg-red-100 text-red-800" },
  MODERATE: { label: "На модерации", className: "bg-amber-100 text-amber-800" },
};

export const BannerHistoryList = () => {
  const [items, setItems] = useState<BannerHistoryItem[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<number | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const loadHistory = useCallback(async (statusFilter: HistoryFilter) => {
    try {
      setLoading(true);
      const query = statusFilter === "ALL" ? undefined : { status: statusFilter };
      const data = await api<BannerHistoryItem[]>("/banner/all-banners-history", { query });
      setItems(data || []);
    } catch (err) {
      console.error("Ошибка загрузки истории баннеров:", err);
      toast.error("Не удалось загрузить историю баннеров");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory(filter);
  }, [filter, loadHistory]);

  const scrollRow = (place: string, direction: "left" | "right") => {
    const el = rowRefs.current[place];
    if (el) {
      el.scrollBy({ left: direction === "left" ? -400 : 400, behavior: "smooth" });
    }
  };

  const handleModerate = async (id: number, status: "APPROVED" | "DENIDED") => {
    try {
      setActionId(id);
      await api(`/banner/moderate/${id}`, {
        method: "PUT",
        query: { status },
        body: JSON.stringify({ status }),
      });
      toast.success(status === "APPROVED" ? "Баннер одобрен" : "Баннер отклонён");
      await loadHistory(filter);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Ошибка при изменении статуса баннера"));
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { value: "ALL", label: "Все" },
              { value: "APPROVED", label: "Одобренные" },
              { value: "DENIDED", label: "Отклонённые" },
              { value: "MODERATE", label: "На модерации" },
            ] as const
          ).map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === f.value
                  ? "bg-gray-900 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={() => void loadHistory(filter)}>
          Обновить
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center p-8">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-blue-500" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-200 p-8 text-center">
          <History className="mx-auto h-10 w-10 text-gray-400 mb-2" />
          <h4 className="font-semibold text-gray-700">История баннеров пуста</h4>
          <p className="text-sm text-gray-500 mt-1">По выбранному фильтру нет баннеров</p>
        </div>
      ) : (
        <div className="space-y-8">
          {BANNER_CONFIGS.map((config) => {
            const groupItems = items.filter((b) => b.place === config.place);
            if (groupItems.length === 0) return null;

            return (
              <div
                key={config.place}
                className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 sm:p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-6 w-1 rounded-full bg-blue-600" />
                    <Typography className="text-base font-semibold sm:text-lg">
                      {config.width} × {config.height} — {config.description}
                    </Typography>
                    <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                      Всего: {groupItems.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="mr-2 hidden text-xs text-gray-400 sm:inline">Листать</span>
                    <button
                      type="button"
                      onClick={() => scrollRow(config.place, "left")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 shadow-sm transition hover:bg-gray-100 active:scale-95"
                      title="Листать влево"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollRow(config.place, "right")}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 shadow-sm transition hover:bg-gray-100 active:scale-95"
                      title="Листать вправо"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div
                  ref={(el) => {
                    rowRefs.current[config.place] = el;
                  }}
                  className="flex flex-row items-stretch gap-4 overflow-x-auto pb-3 pt-1 scroll-smooth"
                  style={{ scrollbarWidth: "thin" }}
                >
                  {groupItems.map((item) => {
                    const badge = STATUS_BADGES[item.moderateState] || {
                      label: item.moderateState,
                      className: "bg-gray-100 text-gray-800",
                    };
                    return (
                      <div
                        key={item.id}
                        style={{
                          width: `${config.cardWidth}px`,
                          minWidth: `${config.cardWidth}px`,
                        }}
                        className="flex flex-col justify-between shrink-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm hover:shadow transition-shadow"
                      >
                        <div>
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">
                              Баннер #{item.id}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </div>

                          <div
                            style={{
                              width: "100%",
                              aspectRatio: `${config.width} / ${config.height}`,
                              position: "relative",
                            }}
                            className="mb-3 overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
                          >
                            <Image
                              src={item.photoUrl}
                              alt={item.name}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          </div>

                          <h4 className="font-semibold text-gray-900 line-clamp-1">{item.name}</h4>
                          <p className="mt-1 text-xs text-gray-500">
                            Рекламодатель:{" "}
                            <Link
                              href={`/seller/${item.user.id}`}
                              target="_blank"
                              className="font-medium text-blue-600 hover:underline"
                            >
                              {item.user.fullName || `ID ${item.user.id}`}
                            </Link>{" "}
                            (ID: {item.user.id})
                          </p>
                          {(item.user.email || item.user.phoneNumber) && (
                            <p className="text-xs text-gray-500 truncate">
                              {[item.user.email, item.user.phoneNumber].filter(Boolean).join(" • ")}
                            </p>
                          )}
                          <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Создан: {new Date(item.createdAt).toLocaleString("ru-RU")}
                          </p>
                          {item.expiresAt && (
                            <p className="text-xs text-gray-500 mt-0.5">
                              Действует до: {new Date(item.expiresAt).toLocaleDateString("ru-RU")}
                            </p>
                          )}
                          <a
                            href={item.navigateToUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-xs text-blue-600 hover:underline break-all"
                          >
                            {item.navigateToUrl}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        </div>

                        <div className="mt-4 flex items-center gap-2 pt-3 border-t border-gray-100">
                          {item.moderateState !== "APPROVED" && (
                            <Button
                              size="sm"
                              variant="success"
                              className="flex-1"
                              disabled={actionId === item.id}
                              onClick={() => void handleModerate(item.id, "APPROVED")}
                            >
                              <CheckCircle2 className="mr-1.5 h-4 w-4" />
                              Одобрить
                            </Button>
                          )}
                          {item.moderateState !== "DENIDED" && (
                            <Button
                              size="sm"
                              variant="destructive"
                              className="flex-1"
                              disabled={actionId === item.id}
                              onClick={() => void handleModerate(item.id, "DENIDED")}
                            >
                              <XCircle className="mr-1.5 h-4 w-4" />
                              Отклонить
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
