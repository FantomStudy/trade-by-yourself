"use client";

import type { Category } from "@/types";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useCreateDraftMutation, useCreateProductMutation, useUserInfo } from "@/api/hooks";
import { createDraftProduct, deleteProduct, updateProduct } from "@/api/requests";
import { useAuth } from "@/lib/contexts";
import { AddressMap, Dialog, DialogContent, DialogHeader, DialogTitle, ImageUpload, Input, Textarea } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api/instance";
import { getApiErrorMessage } from "@/lib/api/get-api-error-message";
import { fixMojibake } from "@/lib/fix-mojibake";
import { getUploadErrorMessage } from "@/lib/media-validation";
import { FetchError } from "ofetch";

import styles from "./page.module.css";

const CreateProductPage = () => {
  const router = useRouter();
  const { user } = useAuth();
  const { data: userInfo } = useUserInfo(user?.id);
  const [categories, setCategories] = useState<Category[]>([]);

  const [formData, setFormData] = useState({
    name: "",
    price: "",
    quantity: "1",
    description: "",
    state: "",
    address: "",
    categoryId: "",
    subcategoryId: "",
    typeId: "",
    videoUrl: "",
  });

  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [images, setImages] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isPaymentConfirmOpen, setIsPaymentConfirmOpen] = useState(false);
  const [paidAdReason, setPaidAdReason] = useState<string>("");
  const [paidAdCost, setPaidAdCost] = useState<number>(50);
  const [coordinates, setCoordinates] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [autoDraftId, setAutoDraftId] = useState<number | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const hydratedRef = useRef(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const serverSyncInFlightRef = useRef(false);

  const storageKey = `torguisam_create_product_draft_${user?.id ?? "guest"}`;

  const clearLocalAutosave = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {}
  }, [storageKey]);

  // Восстановление черновика из localStorage при возврате/случайном закрытии
  useEffect(() => {
    if (hydratedRef.current) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          formData?: typeof formData;
          fieldValues?: Record<string, string>;
          coordinates?: { lat: number; lng: number } | null;
          autoDraftId?: number | null;
        };
        if (parsed.formData) {
          setFormData((prev) => ({ ...prev, ...parsed.formData }));
        }
        if (parsed.fieldValues) {
          setFieldValues(parsed.fieldValues);
        }
        if (parsed.coordinates) {
          setCoordinates(parsed.coordinates);
        }
        if (typeof parsed.autoDraftId === "number") {
          setAutoDraftId(parsed.autoDraftId);
        }
        setAutoSaveStatus("saved");
      }
    } catch {}
    hydratedRef.current = true;
  }, [storageKey]);

  const hasAnyContent = Boolean(
    formData.name.trim() ||
      formData.price.trim() ||
      formData.description.trim() ||
      formData.address.trim() ||
      formData.categoryId ||
      formData.state,
  );

  // Мгновенный локальный автосейв + отложенный автосейв в черновик на сервер
  useEffect(() => {
    if (!hydratedRef.current) return;

    if (!hasAnyContent) {
      clearLocalAutosave();
      setAutoSaveStatus("idle");
      return;
    }

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          formData,
          fieldValues,
          coordinates,
          autoDraftId,
          updatedAt: Date.now(),
        }),
      );
      setAutoSaveStatus("saved");
    } catch {}

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    if (!formData.name.trim() && !formData.description.trim()) return;

    autoSaveTimerRef.current = setTimeout(async () => {
      if (serverSyncInFlightRef.current) return;
      serverSyncInFlightRef.current = true;
      setAutoSaveStatus("saving");
      try {
        const parsedPrice = formData.price.trim() ? Number(formData.price) : undefined;
        const parsedQuantity = formData.quantity.trim() ? Number(formData.quantity) : undefined;
        const allowedFieldIds = new Set(fields.map((f) => String(f.id)));
        const normalizedFieldValues = Object.entries(fieldValues).reduce<Record<string, string>>(
          (acc, [k, v]) => {
            if (!allowedFieldIds.has(k)) return acc;
            const tr = v.trim();
            if (tr) acc[k] = tr;
            return acc;
          },
          {},
        );
        const payload = {
          ...(formData.name.trim() ? { name: formData.name.trim() } : {}),
          ...(typeof parsedPrice === "number" && Number.isFinite(parsedPrice) && parsedPrice > 0
            ? { price: parsedPrice }
            : {}),
          ...(typeof parsedQuantity === "number" && Number.isFinite(parsedQuantity) && parsedQuantity > 0
            ? { quantity: parsedQuantity }
            : {}),
          ...(formData.state ? { state: formData.state as "NEW" | "USED" } : {}),
          ...(formData.categoryId ? { categoryId: Number(formData.categoryId) } : {}),
          ...(formData.subcategoryId ? { subcategoryId: Number(formData.subcategoryId) } : {}),
          ...(formData.typeId ? { typeId: Number(formData.typeId) } : {}),
          ...(formData.description.trim() ? { description: formData.description.trim() } : {}),
          ...(formData.address.trim() ? { address: formData.address.trim() } : {}),
          ...(Object.keys(normalizedFieldValues).length > 0
            ? { fieldValues: normalizedFieldValues }
            : {}),
          ...(formData.videoUrl.trim() ? { videoUrl: formData.videoUrl.trim() } : {}),
          ...(coordinates ? { latitude: coordinates.lat, longitude: coordinates.lng } : {}),
        };

        if (autoDraftId) {
          await updateProduct(autoDraftId, payload);
        } else {
          const res = (await createDraftProduct(payload)) as { product?: { id?: number } };
          if (res?.product?.id) {
            setAutoDraftId(res.product.id);
          }
        }
        setAutoSaveStatus("saved");
      } catch {
        // Локальный черновик в любом случае уже сохранён
      } finally {
        serverSyncInFlightRef.current = false;
      }
    }, 3500);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [formData, fieldValues, coordinates, autoDraftId, hasAnyContent, storageKey, clearLocalAutosave]);

  const handleResetForm = () => {
    clearLocalAutosave();
    if (autoDraftId) {
      void deleteProduct(autoDraftId).catch(() => {});
      setAutoDraftId(null);
    }
    setFormData({
      name: "",
      price: "",
      quantity: "1",
      description: "",
      state: "",
      address: "",
      categoryId: "",
      subcategoryId: "",
      typeId: "",
      videoUrl: "",
    });
    setFieldValues({});
    setImages([]);
    setCoordinates(null);
    setAutoSaveStatus("idle");
    toast.info("Форма очищена");
  };

  const createProductMutation = useCreateProductMutation();
  const createDraftMutation = useCreateDraftMutation();

  useEffect(() => {
    api<Category[]>("/category/find-all").then((response) => {
      setCategories(response);
    });
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;

    // Для числовых полей разрешаем только цифры
    if (name === "price" || name === "quantity") {
      const numericValue = value.replace(/\D/g, "");
      setFormData((prev) => ({ ...prev, [name]: numericValue }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleStateChange = (state: string) => {
    setFormData((prev) => ({ ...prev, state }));
  };
  const handleImagesChange = (newImages: File[]) => {
    setImages(newImages);
  };

  const executeCreateProduct = async (isPaid: boolean) => {
    setIsPaymentConfirmOpen(false);
    const parsedQuantity = Number(formData.quantity || "1");
    const allowedFieldIds = new Set(fields.map((f) => String(f.id)));
    const filteredFieldValues = Object.entries(fieldValues).reduce<Record<string, string>>(
      (acc, [k, v]) => {
        if (!allowedFieldIds.has(k)) return acc;
        const tr = v.trim();
        if (tr) acc[k] = tr;
        return acc;
      },
      {},
    );

    try {
      const data = (await createProductMutation.mutateAsync({
        name: formData.name,
        price: Number(formData.price),
        quantity: parsedQuantity,
        state: formData.state as "NEW" | "USED",
        categoryId: Number(formData.categoryId),
        subcategoryId: Number(formData.subcategoryId),
        typeId: Number(formData.typeId),
        description: formData.description,
        address: formData.address,
        images,
        fieldValues: filteredFieldValues,
        videoUrl: formData.videoUrl,
        ...(coordinates && {
          latitude: coordinates.lat,
          longitude: coordinates.lng,
        }),
      })) as { isDraft?: boolean };

      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      clearLocalAutosave();
      if (autoDraftId) {
        void deleteProduct(autoDraftId).catch(() => {});
        setAutoDraftId(null);
      }

      if (data?.isDraft) {
        toast.message("Объявление сохранено как черновик — оплата не списана");
        router.push("/profile/my-products");
        return;
      }

      const limit = userInfo?.adsLimit;
      if (isPaid) {
        toast.success(
          `Объявление отправлено на модерацию. Списано ${paidAdCost} ₽ (сначала бонусы, затем баланс).`,
        );
      } else if (limit && limit.remaining === 1) {
        toast.success("Объявление отправлено на модерацию. Это последнее бесплатное объявление в этом месяце.");
      } else {
        toast.success("Объявление отправлено на модерацию.");
      }
      router.push("/profile/my-products");
    } catch (error) {
      console.error("Ошибка создания объявления:", error);
      let message = fixMojibake(getApiErrorMessage(error, ""));

      if (
        userInfo?.adsLimit &&
        userInfo.adsLimit.remaining <= 0 &&
        error instanceof FetchError &&
        error.statusCode === 400 &&
        (!message ||
          /валидац|validation/i.test(message) ||
          /недостаточно|средств|баланс/i.test(message))
      ) {
        if (!/недостаточно|средств/i.test(message)) {
          message = `Бесплатный лимит исчерпан. Для размещения нужно ${paidAdCost} ₽ на балансе или бонусах. Пополните баланс в профиле.`;
        }
      }

      setError(message || getUploadErrorMessage(error, "Ошибка при создании объявления"));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitAttempted(true);

    // Валидация
    if (
      !formData.name ||
      !formData.price ||
      !formData.quantity ||
      !formData.state ||
      !formData.categoryId ||
      !formData.subcategoryId ||
      !formData.typeId
    ) {
      setError("Пожалуйста, заполните все обязательные поля");
      return;
    }

    if (Number(formData.price) <= 0 || Number(formData.price) > 1_000_000_000) {
      setError("Цена должна быть от 1 до 1 000 000 000 ₽");
      return;
    }

    const parsedQuantity = Number(formData.quantity || "1");
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError("Количество должно быть целым числом больше 0");
      return;
    }

    if (images.length === 0) {
      setError("Добавьте хотя бы одно изображение");
      return;
    }

    const isExtraPhotos = images.length > 8;
    const isExtraDesc = (formData.description || "").length > 2000;
    const isLimitExceeded = Boolean(userInfo?.adsLimit && userInfo.adsLimit.remaining <= 0);
    const costPerUnit = userInfo?.adsLimit?.costPerAd ?? 50;

    let totalCost = 0;
    const reasons: string[] = [];
    if (isLimitExceeded) {
      totalCost += costPerUnit;
      reasons.push("исчерпан бесплатный лимит объявлений в этом месяце (6 шт.)");
    }
    if (isExtraPhotos) {
      totalCost += costPerUnit;
      reasons.push(`загружено более 8 фото (${images.length} шт.)`);
    }
    if (isExtraDesc) {
      totalCost += costPerUnit;
      reasons.push(`описание превышает 2000 символов (${formData.description.length} знаков)`);
    }

    const isPaidAd = totalCost > 0;
    setPaidAdCost(totalCost);
    const totalAvailable = (userInfo?.balance ?? 0) + (userInfo?.bonusBalance ?? 0);

    if (isPaidAd && totalAvailable < totalCost) {
      const msg = `Недостаточно средств для платного размещения (${reasons.join(", ")}). Требуется: ${totalCost} ₽, доступно: ${totalAvailable} ₽ (баланс: ${userInfo?.balance ?? 0} ₽, бонусы: ${userInfo?.bonusBalance ?? 0} ₽). Пополните баланс в профиле.`;
      setError(msg);
      toast.error(`Недостаточно средств: требуется ${totalCost} ₽, доступно ${totalAvailable} ₽. Пополните баланс в профиле.`);
      return;
    }

    if (isPaidAd) {
      setPaidAdReason(reasons.join(", "));
      setIsPaymentConfirmOpen(true);
      return;
    }

    await executeCreateProduct(false);
  };

  /** Черновик: те же поля, но без обязательных фото (multipart как у create). */
  const handleSaveDraft = async () => {
    setError(null);

    try {
      const parsedPrice = formData.price.trim() ? Number(formData.price) : undefined;
      const parsedQuantity = formData.quantity.trim() ? Number(formData.quantity) : undefined;
      const allowedFieldIds = new Set(fields.map((f) => String(f.id)));
      const normalizedFieldValues = Object.entries(fieldValues).reduce<Record<string, string>>(
        (acc, [key, value]) => {
          if (!allowedFieldIds.has(key)) return acc;
          const trimmed = value.trim();
          if (trimmed) acc[key] = trimmed;
          return acc;
        },
        {},
      );

      await createDraftMutation.mutateAsync(
        {
          ...(formData.name.trim() ? { name: formData.name.trim() } : {}),
          ...(typeof parsedPrice === "number" && Number.isFinite(parsedPrice)
            ? { price: parsedPrice }
            : {}),
          ...(typeof parsedQuantity === "number" &&
          Number.isFinite(parsedQuantity) &&
          parsedQuantity > 0
            ? { quantity: parsedQuantity }
            : {}),
          ...(formData.state ? { state: formData.state as "NEW" | "USED" } : {}),
          ...(formData.categoryId ? { categoryId: Number(formData.categoryId) } : {}),
          ...(formData.subcategoryId ? { subcategoryId: Number(formData.subcategoryId) } : {}),
          ...(formData.typeId ? { typeId: Number(formData.typeId) } : {}),
          ...(formData.description.trim() ? { description: formData.description.trim() } : {}),
          ...(formData.address.trim() ? { address: formData.address.trim() } : {}),
          images: images.length > 0 ? images : undefined,
          ...(Object.keys(normalizedFieldValues).length > 0
            ? { fieldValues: normalizedFieldValues }
            : {}),
          ...(formData.videoUrl.trim() ? { videoUrl: formData.videoUrl.trim() } : {}),
          ...(coordinates && {
            latitude: coordinates.lat,
            longitude: coordinates.lng,
          }),
        },
        {
          onSuccess: () => {
            if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
            clearLocalAutosave();
            if (autoDraftId) {
              void deleteProduct(autoDraftId).catch(() => {});
              setAutoDraftId(null);
            }
            toast.success("Черновик сохранён");
          },
          onError: (error: any) => {
            console.error("Ошибка сохранения черновика:", error);
            if (error.response?.status === 400) {
              const errorMessage =
                error.response?.data?.message ||
                error.response?.data?.error ||
                "Ошибка валидации данных";
              const formattedMessage = Array.isArray(errorMessage)
                ? errorMessage.join(", ")
                : errorMessage;
              setError(
                formattedMessage.includes("Количество должно быть целым числом больше 0")
                  ? "Количество должно быть целым числом больше 0"
                  : formattedMessage,
              );
            } else {
              setError(getUploadErrorMessage(error, "Ошибка сохранения черновика"));
            }
          },
        },
      );
      router.replace("/profile/my-products?tab=drafts");
    } catch (err) {
      console.error("Draft save error:", err);
    }
  };

  // Получаем доступные подкатегории
  const selectedCategory = categories.find((cat) => String(cat.id) === formData.categoryId);
  const availableSubcategories = selectedCategory?.subCategories || [];

  // Получаем доступные типы подкатегорий
  const selectedSubcategory = availableSubcategories.find(
    (sub) => String(sub.id) === formData.subcategoryId,
  );
  const availableTypes = selectedSubcategory?.subcategoryTypes || [];

  // Получаем поля для выбранного типа
  const selectedType = availableTypes.find((type) => String(type.id) === formData.typeId);
  const fields = selectedType?.fields || [];
  const requiredValidation = {
    name: !formData.name.trim(),
    price:
      !formData.price.trim() ||
      Number(formData.price) <= 0 ||
      Number(formData.price) > 1_000_000_000,
    quantity:
      !formData.quantity.trim() ||
      !Number.isInteger(Number(formData.quantity)) ||
      Number(formData.quantity) < 1,
    state: !formData.state,
    categoryId: !formData.categoryId,
    subcategoryId: !formData.subcategoryId,
    typeId: !formData.typeId,
    images: images.length === 0,
  };

  return (
    <form noValidate onSubmit={handleSubmit}>
      <div className={styles.wrapper}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className={styles.purple}>Создание объявления</h1>
          {autoSaveStatus !== "idle" && (
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span>
                {autoSaveStatus === "saving"
                  ? "Сохранение черновика..."
                  : "✓ Черновик сохранён автоматически"}
              </span>
              <button
                type="button"
                onClick={handleResetForm}
                className="text-red-500 hover:text-red-600 underline"
              >
                Очистить
              </button>
            </div>
          )}
        </div>
        {userInfo?.adsLimit ? (
          <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 space-y-1.5">
            <div>
              Бесплатных объявлений в этом месяце:{" "}
              <strong>
                {userInfo.adsLimit.remaining}/{userInfo.adsLimit.total}
              </strong>
              {userInfo.adsLimit.remaining <= 0 ? (
                <>
                  {" "}
                  — следующее объявление стоит <strong>{userInfo.adsLimit.costPerAd} ₽</strong> (списание
                  сначала с бонусов, затем с баланса).
                </>
              ) : userInfo.adsLimit.remaining === 1 ? (
                <> — после этого объявления платные размещения по {userInfo.adsLimit.costPerAd} ₽.</>
              ) : null}
            </div>
            {images.length > 8 && (
              <div className="text-amber-800 font-medium pt-1">
                📸 Загружено {images.length} фото (более 8 фото — платное размещение{" "}
                <strong>{userInfo.adsLimit.costPerAd} ₽</strong>, списывается с бонусов или баланса).
              </div>
            )}
            {formData.description.length > 2000 && (
              <div className="text-amber-800 font-medium pt-1">
                📝 Описание длиннее 2000 символов ({formData.description.length} знаков) — платное размещение{" "}
                <strong>{userInfo.adsLimit.costPerAd} ₽</strong>.
              </div>
            )}
            {((userInfo.adsLimit.remaining <= 0) || images.length > 8 || formData.description.length > 2000) && (() => {
              const unit = userInfo.adsLimit.costPerAd || 50;
              const curCost =
                (userInfo.adsLimit.remaining <= 0 ? unit : 0) +
                (images.length > 8 ? unit : 0) +
                (formData.description.length > 2000 ? unit : 0);
              const available = (userInfo.balance ?? 0) + (userInfo.bonusBalance ?? 0);
              const isNotEnough = available < curCost;
              return (
                <div className={`pt-2 text-xs border-t border-amber-200 mt-2 ${isNotEnough ? "text-red-600 font-semibold" : "text-gray-700"}`}>
                  Итого к списанию за это объявление: <strong>{curCost} ₽</strong> (условия суммируются).
                  {" "}Доступно: {available} ₽ (баланс: {userInfo.balance ?? 0} ₽, бонусы: {userInfo.bonusBalance ?? 0} ₽).
                  {isNotEnough && (
                    <Link href="/profile/balance" className="ml-2 font-bold underline text-blue-600 hover:text-blue-800">
                      Пополнить баланс →
                    </Link>
                  )}
                </div>
              );
            })()}
          </div>
        ) : null}
        <label className={styles.fieldLabel} htmlFor="name">
          Название объявления *
        </label>
        <Input
          required
          id="name"
          maxLength={200}
          className={`bg-white ${submitAttempted && requiredValidation.name ? styles.invalidField : ""}`}
          name="name"
          value={formData.name}
          onChange={handleInputChange}
          placeholder="Введите название объявления"
        />
        <label className={styles.fieldLabel} htmlFor="price">
          Цена *
        </label>
        <Input
          required
          id="price"
          className={`bg-white ${submitAttempted && requiredValidation.price ? styles.invalidField : ""}`}
          name="price"
          pattern="[0-9]*"
          type="text"
          value={formData.price}
          inputMode="numeric"
          onChange={handleInputChange}
          placeholder="Введите цену"
        />
        <label className={styles.fieldLabel} htmlFor="quantity">
          Количество *
        </label>
        <Input
          required
          id="quantity"
          className={`bg-white ${submitAttempted && requiredValidation.quantity ? styles.invalidField : ""}`}
          min={1}
          name="quantity"
          pattern="[0-9]*"
          type="text"
          value={formData.quantity}
          inputMode="numeric"
          onChange={handleInputChange}
          placeholder="Введите количество (шт.)"
        />
        <label className={styles.fieldLabel} htmlFor="name">
          Описание товара
        </label>
        <Textarea
          className="bg-white"
          maxLength={7000}
          name="description"
          value={formData.description}
          onChange={handleInputChange}
          placeholder="Напишите описание для товара"
          rows={5}
        />
        <p className={styles.fieldHint}>Бесплатно: до 2000 символов, платное: до 7000 символов</p>

        <p>Состояние товара *</p>
        <div
          className={`${styles.checkboxes} ${submitAttempted && requiredValidation.state ? styles.invalidGroup : ""}`}
        >
          <div className={styles.box}>
            <input
              checked={formData.state === "NEW"}
              className={styles.checkbox}
              id="new"
              name="state"
              type="radio"
              onChange={() => handleStateChange("NEW")}
            />
            <label htmlFor="new">Новое</label>
          </div>
          <div className={styles.box}>
            <input
              checked={formData.state === "USED"}
              className={styles.checkbox}
              id="used"
              name="state"
              type="radio"
              onChange={() => handleStateChange("USED")}
            />
            <label htmlFor="used">Б/У</label>
          </div>
        </div>

        <h1 className={styles.blue}>Категория</h1>
        <label className={styles.fieldLabel} htmlFor="categoryId">
          Категория *
        </label>
        <select
          required
          id="categoryId"
          className={`w-full rounded border border-gray-300 bg-white p-2 ${submitAttempted && requiredValidation.categoryId ? styles.invalidField : ""}`}
          name="categoryId"
          value={formData.categoryId}
          onChange={(e) => {
            setFormData((prev) => ({
              ...prev,
              categoryId: e.target.value,
              subcategoryId: "",
              typeId: "",
            }));
            setFieldValues({});
          }}
        >
          <option value="">Выберите категорию</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <label className={styles.fieldLabel} htmlFor="subcategoryId">
          Подкатегория *
        </label>
        <select
          required
          id="subcategoryId"
          className={`w-full rounded border border-gray-300 bg-white p-2 ${submitAttempted && requiredValidation.subcategoryId ? styles.invalidField : ""}`}
          disabled={!formData.categoryId}
          name="subcategoryId"
          value={formData.subcategoryId}
          onChange={(e) => {
            setFormData((prev) => ({
              ...prev,
              subcategoryId: e.target.value,
              typeId: "",
            }));
            setFieldValues({});
          }}
        >
          <option value="">Выберите подкатегорию</option>
          {availableSubcategories.map((subcategory) => (
            <option key={subcategory.id} value={subcategory.id}>
              {subcategory.name}
            </option>
          ))}
        </select>

        <label className={styles.fieldLabel} htmlFor="typeId">
          Тип *
        </label>
        <select
          required
          id="typeId"
          className={`w-full rounded border border-gray-300 bg-white p-2 ${submitAttempted && requiredValidation.typeId ? styles.invalidField : ""}`}
          disabled={!formData.subcategoryId}
          name="typeId"
          value={formData.typeId}
          onChange={(e) => {
            setFormData((prev) => ({
              ...prev,
              typeId: e.target.value,
            }));
            setFieldValues({});
          }}
        >
          <option value="">Выберите тип</option>
          {availableTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>

        {fields.length > 0 && (
          <>
            <h1 className={styles.blue}>Дополнительная информация</h1>
            {fields.map((field) => (
              <Input
                key={field.id}
                className="bg-white"
                value={fieldValues[field.id] || ""}
                onChange={(e) =>
                  setFieldValues((prev) => ({
                    ...prev,
                    [field.id]: e.target.value,
                  }))
                }
                placeholder={field.name}
              />
            ))}
          </>
        )}

        <h1 className={styles.green}>Подробности</h1>
      </div>

      <ImageUpload
        maxImages={15}
        onImagesChange={handleImagesChange}
        onValidationError={setError}
      />
      {submitAttempted && requiredValidation.images ? (
        <div className={styles.invalidHint}>Добавьте хотя бы одно изображение</div>
      ) : null}

      {/* Поле для ссылки на видео */}
      <div style={{ marginTop: 16, marginBottom: 16 }}>
        <label className={styles.fieldLabel} htmlFor="videoUrl">
          Ссылка на видео
        </label>
        <Input
          id="videoUrl"
          className="bg-white"
          name="videoUrl"
          value={formData.videoUrl}
          onChange={handleInputChange}
          placeholder="Ссылка на видео"
        />
        <p className={styles.fieldHint}>Видео добавляется только ссылкой, не файлом.</p>
      </div>

      <div className={styles.wrapper}>
        <h1 className={styles.orange}>Местоположение</h1>
        <AddressMap
          value={formData.address}
          onChange={(address) => setFormData((prev) => ({ ...prev, address }))}
          onCoordinatesChange={(lat, lng) => setCoordinates({ lat, lng })}
        />
      </div>

      {error && <div className={styles.error}>{error}</div>}

      {((userInfo?.adsLimit && userInfo.adsLimit.remaining <= 0) || images.length > 8 || formData.description.length > 2000) &&
        (userInfo?.balance ?? 0) + (userInfo?.bonusBalance ?? 0) < (userInfo?.adsLimit?.costPerAd ?? 50) && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center justify-between">
            <span>
              ⚠️ Недостаточно средств для платного размещения (доступно:{" "}
              {(userInfo?.balance ?? 0) + (userInfo?.bonusBalance ?? 0)} ₽ из {userInfo?.adsLimit?.costPerAd ?? 50} ₽).
            </span>
            <Link href="/profile/balance" className="font-semibold underline text-red-900 hover:text-red-700">
              Пополнить баланс →
            </Link>
          </div>
        )}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button
          className={styles.button}
          disabled={createProductMutation.isPending || createDraftMutation.isPending}
          type="submit"
        >
          {createProductMutation.isPending ? "Создание..." : "Создать объявление"}
        </Button>
        <Button
          className={styles.button}
          disabled={createProductMutation.isPending || createDraftMutation.isPending}
          type="button"
          variant="success"
          onClick={handleSaveDraft}
        >
          {createDraftMutation.isPending ? "Сохранение..." : "Сохранить черновик"}
        </Button>
      </div>

      {/* Модальное окно подтверждения списания за платное размещение */}
      <Dialog open={isPaymentConfirmOpen} onOpenChange={setIsPaymentConfirmOpen}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader>
            <DialogTitle>Платное размещение объявления</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-700">
              Это объявление является платным, так как {paidAdReason}.
            </p>
            <div className="rounded-lg bg-blue-50/70 p-4 border border-blue-100 space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Стоимость размещения:</span>
                <span className="font-bold text-gray-900">{paidAdCost} ₽</span>
              </div>
              <div className="flex justify-between items-center text-xs text-gray-500">
                <span>Доступно на счёте:</span>
                <span>
                  {userInfo?.balance ?? 0} ₽ (бонусы: {userInfo?.bonusBalance ?? 0} ₽)
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-500">
              Каждое платное условие (лимит, более 8 фото, длинное описание) составляет 50 ₽ и суммируется. Средства будут списаны автоматически: сначала с бонусного счёта, затем с основного баланса.
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPaymentConfirmOpen(false)}
            >
              Отмена
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={createProductMutation.isPending}
              onClick={() => executeCreateProduct(true)}
            >
              {createProductMutation.isPending ? "Публикация..." : "Согласен, списать 50 ₽"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
};

export default CreateProductPage;
