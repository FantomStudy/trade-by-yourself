"use client";

import type { Category } from "@/types";
import type { ExtendedProduct } from "@/types/product";

import { Camera, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  useDeleteProductMutation,
  usePublishDraftMutation,
  useUpdateProductMutation,
  useUserInfo,
} from "@/api/hooks";
import { getProductById } from "@/api/requests";
import { AddressMap, Dialog, DialogContent, DialogHeader, DialogTitle, Input, Textarea } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/contexts";
import { api } from "@/lib/api/instance";
import { getUploadErrorMessage, validateImageFiles } from "@/lib/media-validation";

import styles from "../../create-product/page.module.css";

interface EditProductPageProps {
  params: Promise<{ productId: string }>;
}

const EditProductPage = ({ params }: EditProductPageProps) => {
  const { productId } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const { data: userInfo } = useUserInfo(user?.id);
  const [categories, setCategories] = useState<Category[]>([]);
  const [product, setProduct] = useState<ExtendedProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPaymentConfirmOpen, setIsPaymentConfirmOpen] = useState(false);
  const [paidAdCost, setPaidAdCost] = useState(0);
  const [paidAdReason, setPaidAdReason] = useState("");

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
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [mainImageIndex, setMainImageIndex] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [_coordinates, _setCoordinates] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const updateProductMutation = useUpdateProductMutation(Number(productId));
  const deleteProductMutation = useDeleteProductMutation();
  const publishDraftMutation = usePublishDraftMutation();

  // Загружаем данные товара
  useEffect(() => {
    const loadData = async () => {
      try {
        const [productData, categoriesData] = await Promise.all([
          getProductById(Number(productId)),
          api<Category[]>("/category/find-all"),
        ]);

        setProduct(productData);
        setCategories(categoriesData);
        setExistingImages(productData.images || []);

        // Заполняем форму данными товара
        setFormData({
          name: productData.name,
          price: productData.price.toString(),
          quantity: String(productData.quantity ?? 1),
          description: productData.description || "",
          state: "NEW", // TODO: добавить state в ExtendedProduct
          address: productData.address,
          categoryId: String(productData.category?.id ?? ""),
          subcategoryId: String(productData.subCategory?.id ?? ""),
          videoUrl: productData.videoUrl || "",
          typeId: "",
        });

        // Заполняем fieldValues если они есть
        if (productData.fieldValues && Array.isArray(productData.fieldValues)) {
          const values: Record<string, string> = {};
          productData.fieldValues.forEach((field) => {
            const valueEntry = Object.entries(field).find(([key]) => key !== "id");
            if (!valueEntry) return;
            const [, value] = valueEntry;
            values[String(field.id)] = String(value);
          });
          setFieldValues(values);
        }

        const currentCategory = categoriesData.find((cat) => cat.id === productData.category?.id);
        const currentSubcategory = currentCategory?.subCategories.find(
          (sub) => sub.id === productData.subCategory?.id,
        );
        console.log(productData);
        
        const matchedType = currentSubcategory?.subcategoryTypes.find(
          (type) => type.name === productData.type?.name,
        );
        if (matchedType?.id) {
          setFormData((prev) => ({ ...prev, typeId: String(matchedType.id) }));
        }

        setLoading(false);
      } catch (err) {
        console.error("Error loading product:", err);
        setError("Ошибка загрузки данных товара");
        setLoading(false);
      }
    };

    loadData();
  }, [productId]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;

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

  const handleImagesChange = async (newImages: File[]) => {
    const maxFiles = 15;
    const validationError = await validateImageFiles(newImages, {
      currentCount: existingImages.length + images.length,
      currentTotalBytes: images.reduce((sum, file) => sum + file.size, 0),
      maxFiles,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    console.log("=== handleImagesChange CALLED ===");
    console.log("New images to add:", newImages.length);
    console.log(
      "New images details:",
      newImages.map((f) => ({ name: f.name, size: f.size })),
    );

    setImages((prev) => {
      console.log("Previous images count:", prev.length);
      console.log(
        "Previous images:",
        prev.map((f) => ({ name: f.name, size: f.size })),
      );
      const updated = [...prev, ...newImages];
      console.log("Updated images count:", updated.length);
      console.log(
        "Updated images:",
        updated.map((f) => ({ name: f.name, size: f.size })),
      );
      return updated;
    });

    console.log("Current existingImages count:", existingImages.length);
    console.log("Current mainImageIndex:", mainImageIndex);
    console.log("=== handleImagesChange END ===\n");
  };

  const getTotalImages = () => {
    return existingImages.length + images.length;
  };

  const setAsMainImage = (index: number) => {
    console.log("=== setAsMainImage CALLED ===");
    console.log("Clicked index:", index);
    console.log("Current mainImageIndex:", mainImageIndex);
    console.log("Existing images count:", existingImages.length);
    console.log("New images count:", images.length);
    console.log("Total images:", getTotalImages());

    setMainImageIndex(index);
    console.log("Set mainImageIndex to:", index);
    console.log("=== setAsMainImage END ===\n");
  };

  const removeImage = (index: number) => {
    console.log("=== removeImage CALLED ===");
    console.log("Index to remove:", index);
    console.log("Current mainImageIndex:", mainImageIndex);
    console.log("Existing images count BEFORE:", existingImages.length);
    console.log("Existing images:", existingImages);
    console.log("New images count BEFORE:", images.length);
    console.log(
      "New images:",
      images.map((f) => ({ name: f.name, size: f.size })),
    );

    const totalExisting = existingImages.length;
    console.log("totalExisting:", totalExisting);

    if (index < totalExisting) {
      console.log("Removing EXISTING image at index:", index);
      const newExisting = existingImages.filter((_, i) => i !== index);
      console.log("New existing count:", newExisting.length);
      setExistingImages(newExisting);
    } else {
      console.log("Removing NEW image");
      const newIndex = index - totalExisting;
      console.log("New image index in array:", newIndex);
      const newImages = images.filter((_, i) => i !== newIndex);
      console.log("New images count after filter:", newImages.length);
      console.log(
        "New images after filter:",
        newImages.map((f) => ({ name: f.name, size: f.size })),
      );
      setImages(newImages);
    }

    // Корректировка основного изображения
    const totalAfterRemove = getTotalImages() - 1;
    console.log("Total after remove:", totalAfterRemove);

    if (index === mainImageIndex && totalAfterRemove > 0) {
      console.log("Removed main image, setting to 0");
      setMainImageIndex(0);
    } else if (index < mainImageIndex) {
      console.log("Removed image before main, decrementing mainImageIndex");
      setMainImageIndex(mainImageIndex - 1);
    } else if (mainImageIndex >= totalAfterRemove) {
      console.log("mainImageIndex out of bounds, adjusting");
      setMainImageIndex(Math.max(0, totalAfterRemove - 1));
    }
    console.log("=== removeImage END ===\n");
  };

  const executeUpdateProduct = async () => {
    setError(null);
    const parsedPrice = formData.price.trim() ? Number(formData.price) : undefined;
    const parsedQuantity = formData.quantity.trim() ? Number(formData.quantity) : undefined;

    if (
      parsedPrice !== undefined &&
      (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 1_000_000_000)
    ) {
      setError("Цена должна быть от 1 до 1 000 000 000 ₽");
      return;
    }

    if (
      parsedQuantity !== undefined &&
      (!Number.isFinite(parsedQuantity) || !Number.isInteger(parsedQuantity) || parsedQuantity < 1)
    ) {
      setError("Количество должно быть целым числом больше 0");
      return;
    }

    try {
      const resolvedCategoryId = Number(formData.categoryId || product?.category?.id || 0);
      const resolvedSubcategoryId = Number(formData.subcategoryId || product?.subCategory?.id || 0);

      // Переупорядочиваем изображения так, чтобы основное было первым
      let orderedExisting = [...existingImages];
      let orderedImages = images;
      let mainImagePosition: "existing" | "new" | undefined;
      if (mainImageIndex < orderedExisting.length && orderedExisting.length > 0) {
        const [mainExisting] = orderedExisting.splice(mainImageIndex, 1);
        orderedExisting = [mainExisting, ...orderedExisting];
        mainImagePosition = "existing";
      } else if (images.length > 0 && mainImageIndex >= orderedExisting.length) {
        // Основное изображение - это новое фото
        const newImageIndex = mainImageIndex - orderedExisting.length;
        orderedImages = [...images];
        const [mainImage] = orderedImages.splice(newImageIndex, 1);
        orderedImages = [mainImage, ...orderedImages];
        mainImagePosition = "new";
      }

      await updateProductMutation.mutateAsync(
        {
          ...(formData.name.trim() ? { name: formData.name.trim() } : {}),
          ...(parsedPrice !== undefined ? { price: parsedPrice } : {}),
          ...(parsedQuantity !== undefined ? { quantity: parsedQuantity } : {}),
          ...(formData.state ? { state: formData.state as "NEW" | "USED" } : {}),
          ...(resolvedCategoryId > 0 ? { categoryId: resolvedCategoryId } : {}),
          ...(resolvedSubcategoryId > 0 ? { subcategoryId: resolvedSubcategoryId } : {}),
          ...(formData.typeId ? { typeId: Number(formData.typeId) } : {}),
          ...(formData.description.trim() ? { description: formData.description.trim() } : {}),
          ...(formData.address.trim() ? { address: formData.address.trim() } : {}),
          existingImages: orderedExisting,
          ...(mainImagePosition ? { mainImagePosition } : {}),
          images: orderedImages.length > 0 ? orderedImages : undefined,
          fieldValues: Object.keys(fieldValues).length > 0 ? fieldValues : undefined,
          ...(formData.videoUrl.trim() ? { videoUrl: formData.videoUrl.trim() } : {}),
        },
        {
          onSuccess: () => {
            setIsPaymentConfirmOpen(false);
            toast.success("Объявление успешно обновлено");
            router.push("/profile/my-products");
          },
          onError: (error: any) => {
            setIsPaymentConfirmOpen(false);
            console.error("Ошибка обновления объявления:", error);
            const errorMessage =
              error.response?.data?.message ||
              error.response?.data?.error ||
              "Ошибка при обновлении объявления";
            const formattedMessage = Array.isArray(errorMessage)
              ? errorMessage.join(", ")
              : errorMessage;
            setError(
              formattedMessage.includes("Количество должно быть целым числом больше 0")
                ? "Количество должно быть целым числом больше 0"
                : getUploadErrorMessage(error, formattedMessage),
            );
          },
        },
      );
    } catch (err) {
      console.error("Submit error:", err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const isDraft = product?.moderateState === "DRAFT";
    if (!isDraft) {
      if (getTotalImages() === 0) {
        setError("Добавьте хотя бы одно изображение");
        return;
      }
      const totalPhotos = getTotalImages();
      const isAlreadyPaidPhotos = Boolean(
        product?.hasPaidExtraPhotos || (product?.images && product.images.length > 8)
      );
      const isExtraPhotos = totalPhotos > 8 && !isAlreadyPaidPhotos;

      const isAlreadyPaidDesc = Boolean(
        product?.hasPaidExtraDesc || (product?.description && product.description.length > 2000)
      );
      const isExtraDesc = formData.description.trim().length > 2000 && !isAlreadyPaidDesc;
      let totalCost = 0;
      const reasons: string[] = [];
      if (isExtraPhotos) {
        totalCost += 50;
        reasons.push(`загружено более 8 фото (${totalPhotos} шт.)`);
      }
      if (isExtraDesc) {
        totalCost += 50;
        reasons.push(`описание превышает 2000 символов (${formData.description.trim().length} знаков)`);
      }

      if (totalCost > 0) {
        setPaidAdCost(totalCost);
        setPaidAdReason(reasons.join(", "));
        const totalAvailable = (userInfo?.balance ?? 0) + (userInfo?.bonusBalance ?? 0);
        if (totalAvailable < totalCost) {
          const msg = `Недостаточно средств для сохранения изменений (${reasons.join(", ")}). Требуется: ${totalCost} ₽, доступно: ${totalAvailable} ₽ (баланс: ${userInfo?.balance ?? 0} ₽, бонусы: ${userInfo?.bonusBalance ?? 0} ₽). Пополните баланс в профиле.`;
          setError(msg);
          toast.error(`Недостаточно средств: требуется ${totalCost} ₽, доступно ${totalAvailable} ₽. Пополните баланс.`);
          return;
        }
        setIsPaymentConfirmOpen(true);
        return;
      }
    }

    await executeUpdateProduct();
  };

  const handleCreateFromDraft = async () => {
    setError(null);

    if (
      !formData.name.trim() ||
      !formData.price.trim() ||
      !formData.quantity.trim() ||
      !formData.state ||
      !formData.categoryId ||
      !formData.subcategoryId ||
      !formData.typeId
    ) {
      setError("Пожалуйста, заполните все обязательные поля");
      return;
    }

    const parsedPrice = Number(formData.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 1_000_000_000) {
      setError("Цена должна быть от 1 до 1 000 000 000 ₽");
      return;
    }

    const parsedQuantity = Number(formData.quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError("Количество должно быть целым числом больше 0");
      return;
    }

    if (getTotalImages() === 0) {
      setError("Добавьте хотя бы одно изображение");
      return;
    }

    try {
      // Сначала сохраняем актуальные правки в черновик, затем публикуем.
      await updateProductMutation.mutateAsync({
        name: formData.name.trim(),
        price: parsedPrice,
        quantity: parsedQuantity,
        state: formData.state as "NEW" | "USED",
        categoryId: Number(formData.categoryId),
        subcategoryId: Number(formData.subcategoryId),
        typeId: Number(formData.typeId),
        description: formData.description.trim() || undefined,
        address: formData.address.trim() || undefined,
        existingImages,
        images: images.length > 0 ? images : undefined,
        fieldValues: Object.keys(fieldValues).length > 0 ? fieldValues : undefined,
        videoUrl: formData.videoUrl.trim() || undefined,
      });
      await publishDraftMutation.mutateAsync(Number(productId));
      toast.success("Объявление отправлено на модерацию");
      router.replace("/profile/my-products");
      router.refresh();
    } catch (err) {
      console.error("Publish from draft error:", err);
      const msg = getApiErrorMessage(err, "Не удалось создать объявление из черновика");
      setError(msg);
      toast.error(msg);
    }
  };

  const _handleDelete = async () => {
    if (!confirm("Вы уверены, что хотите удалить это объявление?")) {
      return;
    }

    try {
      await deleteProductMutation.mutateAsync(Number(productId), {
        onSuccess: () => {
          router.push("/profile/my-products");
        },
        onError: (error: any) => {
          console.error("Ошибка удаления объявления:", error);
          setError("Ошибка при удалении объявления");
        },
      });
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-lg">Загрузка...</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-lg text-red-500">Товар не найден</div>
      </div>
    );
  }

  const selectedCategory = categories.find((cat) => String(cat.id) === formData.categoryId);
  const availableSubcategories = selectedCategory?.subCategories || [];
  const selectedSubcategory = availableSubcategories.find(
    (sub) => String(sub.id) === formData.subcategoryId,
  );
  const availableTypes = selectedSubcategory?.subcategoryTypes || [];
  const selectedType = availableTypes.find((type) => String(type.id) === formData.typeId);
  const dynamicFields = selectedType?.fields || [];

  return (
    <form onSubmit={handleSubmit}>
      <div className={styles.wrapper}>
        <h1 className={styles.purple}>Редактирование объявления</h1>
        <Input
          required={product?.moderateState !== "DRAFT"}
          className="bg-white"
          name="name"
          value={formData.name}
          onChange={handleInputChange}
          placeholder="Название объявления"
        />
        <Input
          required={product?.moderateState !== "DRAFT"}
          className="bg-white"
          name="price"
          pattern="[0-9]*"
          type="text"
          value={formData.price}
          inputMode="numeric"
          onChange={handleInputChange}
          placeholder="Цена"
        />
        <Input
          required={product?.moderateState !== "DRAFT"}
          className="bg-white"
          min={1}
          name="quantity"
          pattern="[0-9]*"
          type="text"
          value={formData.quantity}
          inputMode="numeric"
          onChange={handleInputChange}
          placeholder="Количество (шт.)"
        />
        <Textarea
          className="bg-white"
          name="description"
          value={formData.description}
          onChange={handleInputChange}
          placeholder="Описание товара"
          rows={5}
        />

        <p>Выберите тип товара *</p>
        <div className={styles.checkboxes}>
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
        <select
          className="w-full rounded border border-gray-300 bg-white p-2"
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

        <select
          className="w-full rounded border border-gray-300 bg-white p-2"
          disabled={!formData.categoryId}
          name="subcategoryId"
          value={formData.subcategoryId}
          onChange={(e) => {
            setFormData((prev) => ({ ...prev, subcategoryId: e.target.value, typeId: "" }));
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

        <select
          className="w-full rounded border border-gray-300 bg-white p-2"
          disabled={!formData.subcategoryId}
          name="typeId"
          value={formData.typeId}
          onChange={(e) => {
            setFormData((prev) => ({ ...prev, typeId: e.target.value }));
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

        {dynamicFields.length > 0 &&
          dynamicFields.map((field) => (
            <Input
              key={field.id}
              className="bg-white"
              value={fieldValues[String(field.id)] || ""}
              onChange={(e) =>
                setFieldValues((prev) => ({
                  ...prev,
                  [String(field.id)]: e.target.value,
                }))
              }
              placeholder={field.name}
            />
          ))}

        <h1 className={styles.green}>Подробности</h1>
        <div className="flex flex-wrap gap-3">
          {/* Существующие изображения */}
          {existingImages.map((img, idx) => {
            const globalIndex = idx;
            return (
              <div
                key={`existing-${img}-${idx}`}
                className={`relative h-[150px] w-[150px] cursor-pointer overflow-hidden rounded-xl border-2 transition-colors md:h-[200px] md:w-[200px] ${
                  globalIndex === mainImageIndex
                    ? "border-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.2)]"
                    : "border-transparent hover:border-blue-500"
                }`}
                tabIndex={0}
                onClick={() => setAsMainImage(globalIndex)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setAsMainImage(globalIndex);
                  }
                }}
                role="button"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt={`Фото ${idx + 1}`}
                  className="h-full w-full rounded-xl object-cover"
                  src={img}
                />
                <button
                  className="absolute top-2 right-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-red-500/90 text-xs text-white hover:bg-red-600/90"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeImage(globalIndex);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-white" />
                </button>
                {globalIndex === mainImageIndex && (
                  <div className="absolute bottom-2 left-2 z-10 rounded bg-emerald-500/90 px-2 py-1 text-xs font-medium text-white">
                    Основное
                  </div>
                )}
              </div>
            );
          })}
          {/* Новые изображения */}
          {images.map((img, idx) => {
            const globalIndex = existingImages.length + idx;
            const uniqueKey = `new-${globalIndex}-${img.name}-${img.size}-${img.lastModified}`;
            return (
              <div
                key={uniqueKey}
                className={`relative h-[150px] w-[150px] cursor-pointer overflow-hidden rounded-xl border-2 transition-colors md:h-[200px] md:w-[200px] ${
                  globalIndex === mainImageIndex
                    ? "border-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.2)]"
                    : "border-blue-400 hover:border-blue-500"
                }`}
                tabIndex={0}
                onClick={() => setAsMainImage(globalIndex)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setAsMainImage(globalIndex);
                  }
                }}
                role="button"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt={`Новое фото ${idx + 1}`}
                  className="h-full w-full rounded-xl object-cover"
                  src={URL.createObjectURL(img)}
                />
                <button
                  className="absolute top-2 right-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-red-500/90 text-xs text-white hover:bg-red-600/90"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeImage(globalIndex);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-white" />
                </button>
                {globalIndex === mainImageIndex && (
                  <div className="absolute bottom-2 left-2 z-10 rounded bg-emerald-500/90 px-2 py-1 text-xs font-medium text-white">
                    Основное
                  </div>
                )}
                <div className="absolute right-2 bottom-2 z-10 rounded bg-blue-500/90 px-2 py-1 text-xs font-medium text-white">
                  Новое
                </div>
              </div>
            );
          })}
          {/* Кнопка добавления фото */}
          {getTotalImages() < 15 && (
            <div
              className="flex h-[150px] w-[150px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 transition-all duration-200 hover:border-gray-400 hover:bg-gray-100 md:h-[200px] md:w-[200px]"
              tabIndex={0}
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.accept = "image/*";
                input.multiple = true;
                input.onchange = (e) => {
                  const files = Array.from((e.target as HTMLInputElement).files || []);
                  if (files.length > 0) {
                    handleImagesChange(files);
                  }
                };
                input.click();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = "image/*";
                  input.multiple = true;
                  input.onchange = (ev) => {
                    const files = Array.from((ev.target as HTMLInputElement).files || []);
                    if (files.length > 0) {
                      handleImagesChange(files);
                    }
                  };
                  input.click();
                }
              }}
              role="button"
            >
              <Camera className="h-9 w-9 text-gray-400 md:h-11 md:w-11" />
              <span className="text-center text-xs font-medium text-gray-500 md:text-sm">
                Добавить фото
              </span>
            </div>
          )}
        </div>
      </div>

      <div style={{ marginTop: 16, marginBottom: 16 }}>
        <Input
          className="bg-white"
          name="videoUrl"
          value={formData.videoUrl}
          onChange={handleInputChange}
          placeholder="Ссылка на видео"
        />
      </div>

      <div className={styles.wrapper}>
        <h1 className={styles.orange}>Местоположение</h1>
        <AddressMap
          value={formData.address}
          onChange={(address) => setFormData((prev) => ({ ...prev, address }))}
          onCoordinatesChange={(lat, lng) => _setCoordinates({ lat, lng })}
        />
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.wrapper}>
        <div className="flex gap-4">
          <Button
            className={styles.button}
            disabled={updateProductMutation.isPending || publishDraftMutation.isPending}
            type="submit"
          >
            {updateProductMutation.isPending ? "Сохранение..." : "Сохранить изменения"}
          </Button>
          {product?.moderateState === "DRAFT" && (
            <Button
              className={styles.button}
              disabled={updateProductMutation.isPending || publishDraftMutation.isPending}
              type="button"
              variant="success"
              onClick={handleCreateFromDraft}
            >
              {publishDraftMutation.isPending ? "Создание..." : "Опубликовать объявление"}
            </Button>
          )}
        </div>
      </div>

      <Dialog
        open={isPaymentConfirmOpen}
        onOpenChange={(open) => !updateProductMutation.isPending && setIsPaymentConfirmOpen(open)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Платное сохранение изменений</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-gray-600">
              Для сохранения изменений требуется списание средств, так как {paidAdReason}.
            </p>
            <div className="rounded-lg bg-blue-50/70 p-4 border border-blue-100 space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Стоимость:</span>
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
              Средства будут списаны автоматически: сначала с бонусного счёта, затем с основного баланса.
            </p>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={updateProductMutation.isPending}
              onClick={() => setIsPaymentConfirmOpen(false)}
            >
              Отмена
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={updateProductMutation.isPending}
              onClick={() => executeUpdateProduct()}
            >
              {updateProductMutation.isPending ? "Сохранение..." : `Согласен, списать ${paidAdCost} ₽`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
};

export default EditProductPage;

