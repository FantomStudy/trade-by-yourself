"use client";

import Image from "next/image";
import * as React from "react";
import { useEffect, useRef, useState } from "react";

import {
  MAX_IMAGE_FILE_SIZE_MB,
  MAX_TOTAL_IMAGE_SIZE_MB,
  validateImageFiles,
} from "@/lib/media-validation";

import { toast } from "sonner";

interface ImageUploadProps {
  maxImages?: number;
  onImagesChange?: (images: File[]) => void;
  onValidationError?: (message: string | null) => void;
}

interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
}

export const ImageUpload: React.FC<ImageUploadProps> = ({
  maxImages = 8,
  onImagesChange,
  onValidationError,
}) => {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [maxAllowed, setMaxAllowed] = useState<number>(Math.max(maxImages, 8));
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<ImageItem[]>([]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    let targetMax = maxAllowed;
    if (items.length + files.length > targetMax && targetMax < 15) {
      targetMax = 15;
      setMaxAllowed(15);
    }

    const validationError = await validateImageFiles(files, {
      currentCount: items.length,
      currentTotalBytes: items.reduce((sum, item) => sum + item.file.size, 0),
      maxFiles: targetMax,
    });

    if (validationError) {
      setLocalError(validationError);
      onValidationError?.(validationError);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setLocalError(null);
    onValidationError?.(null);

    const addedItems: ImageItem[] = files.slice(0, Math.max(0, targetMax - items.length)).map((file) => ({
      id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    const nextItems = [...items, ...addedItems].slice(0, targetMax);
    setItems(nextItems);
    onImagesChange?.(nextItems.map((item) => item.file));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeImage = (index: number) => {
    const target = items[index];
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    const nextItems = items.filter((_, i) => i !== index);
    setItems(nextItems);
    onImagesChange?.(nextItems.map((item) => item.file));
  };

  const setAsMainImage = (index: number) => {
    if (index <= 0 || index >= items.length) return;
    const nextItems = [...items];
    const [mainItem] = nextItems.splice(index, 1);
    nextItems.unshift(mainItem);
    setItems(nextItems);
    onImagesChange?.(nextItems.map((item) => item.file));
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="w-full max-w-full">
      <div className="mb-8">
        <div className="flex flex-wrap gap-3 md:gap-4">
          {/* Existing images */}
          {items.map((item, index) => (
            <div
              key={item.id}
              className={`relative h-[150px] w-[150px] cursor-pointer overflow-hidden rounded-xl border-2 border-transparent transition-colors duration-200 hover:border-blue-500 md:h-[200px] md:w-[200px] ${
                index === 0
                  ? "!border-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.2)]"
                  : ""
              }`}
              tabIndex={0}
              onClick={() => setAsMainImage(index)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setAsMainImage(index);
                }
              }}
              role="button"
            >
              <Image
                fill
                alt={`Фото ${index + 1}`}
                className="rounded-xl"
                src={item.previewUrl}
                style={{ objectFit: "cover" }}
                unoptimized
              />
              <button
                className="absolute top-2 right-2 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-red-500/90 text-xs text-white transition-colors duration-200 hover:bg-red-600/90"
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeImage(index);
                }}
              >
                🗑️
              </button>
              {index === 0 && (
                <div className="absolute bottom-2 left-2 z-10 rounded bg-emerald-500/90 px-2 py-1 text-xs font-medium text-white">
                  Основное
                </div>
              )}
            </div>
          ))}

          {/* Add new image placeholder */}
          {items.length < maxAllowed && (
            <div
              className="flex h-[150px] w-[150px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 transition-all duration-200 hover:border-gray-400 hover:bg-gray-100 md:h-[200px] md:w-[200px]"
              tabIndex={0}
              onClick={triggerFileInput}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  triggerFileInput();
                }
              }}
              role="button"
            >
              <div className="text-4xl text-gray-400 md:text-5xl">📷</div>
              <span className="text-center text-xs font-medium text-gray-500 md:text-sm">
                Добавить фото ({items.length}/{maxAllowed})
              </span>
            </div>
          )}

          {/* Кнопка / слот платного расширения до 15 фото */}
          {items.length >= 8 && maxAllowed < 15 && (
            <div
              className="flex h-[150px] w-[150px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-amber-400 bg-amber-50/70 p-3 text-center transition-all duration-200 hover:border-amber-500 hover:bg-amber-100 md:h-[200px] md:w-[200px]"
              tabIndex={0}
              onClick={() => {
                setMaxAllowed(15);
                toast.success("Лимит расширен до 15 фото. Размещение свыше 8 фото стоит 50 ₽ (списание с бонусов или баланса).");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setMaxAllowed(15);
                  toast.success("Лимит расширен до 15 фото. Размещение свыше 8 фото стоит 50 ₽ (списание с бонусов или баланса).");
                }
              }}
              role="button"
            >
              <span className="text-2xl md:text-3xl">✨</span>
              <span className="text-xs font-bold text-amber-900 md:text-sm">
                + До 15 фото
              </span>
              <span className="text-[10px] text-amber-700 leading-tight">
                50 ₽ при публикации (с бонусов / баланса)
              </span>
            </div>
          )}
        </div>

        <input
          multiple
          ref={fileInputRef}
          accept="image/jpeg,image/png,image/webp"
          style={{ display: "none" }}
          type="file"
          onChange={handleFileSelect}
        />
        <div className="mt-3 space-y-1 text-sm text-gray-500">
          <p>
            Фото: JPG, PNG или WebP (до 8 фото бесплатно, до 15 фото в расширенном режиме).
          </p>
          <p>
            Размер: до {MAX_IMAGE_FILE_SIZE_MB} МБ на одно фото, общий размер до{" "}
            {MAX_TOTAL_IMAGE_SIZE_MB} МБ.
          </p>
          <p>Соотношение сторон: от 1:2.5 до 2.5:1.</p>
        </div>
        {localError ? <div className="mt-2 text-sm text-red-600">{localError}</div> : null}
      </div>
    </div>
  );
};
