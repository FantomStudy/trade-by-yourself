"use client";

import type { SubmitHandler } from "react-hook-form";

import type { RegisterData } from "@/lib/api";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRegisterMutation } from "@/api/hooks";
import { getApiErrorMessage } from "@/lib/api/get-api-error-message";

import { Field, PhoneField, usePhoneField } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { registerSchema } from "@/lib/api";

import styles from "../forms.module.css";

interface RegisterFormProps {
  /** После sign-up переходим на ввод SMS — передаём номер и почту в форму кода */
  onSuccess?: (phoneNumber: string, email?: string) => void;
}

export const RegisterForm = ({ onSuccess }: RegisterFormProps) => {
  const registerMutation = useRegisterMutation();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      where: "sms" as const,
    },
  });
  const [error, setError] = useState<string>();
  const [agreePersonalData, setAgreePersonalData] = useState(false);
  const [agreeCookies, setAgreeCookies] = useState(false);
  const verificationMethod = watch("where");

  const phoneField = usePhoneField({
    control,
    name: "phoneNumber",
    storeCleanValue: true,
  });

  const onSubmit: SubmitHandler<RegisterData> = async (formData) => {
    if (!agreePersonalData || !agreeCookies) {
      setError("Подтвердите согласие на обработку персональных данных и ознакомление с политикой cookie");
      return;
    }
    registerMutation.mutate(formData, {
      onSuccess: () => {
        onSuccess?.(formData.phoneNumber, formData.email);
        setError(undefined);
      },
      onError: (err) => {
        setError(getApiErrorMessage(err, "Не удалось зарегистрироваться"));
      },
    });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)}>
      <Field
        type="text"
        maxLength={100}
        error={errors.fullName?.message}
        placeholder="ФИО"
        {...register("fullName")}
      />

      <Field
        type="email"
        error={errors.email?.message}
        placeholder="Почта"
        {...register("email")}
      />

      <PhoneField placeholder="Номер телефона" {...phoneField} />

      <Field
        type="password"
        error={errors.password?.message}
        placeholder="Пароль"
        {...register("password")}
      />

      <div style={{ display: "flex", gap: "8px", width: "100%" }}>
        <Button
          type="button"
          variant={verificationMethod === "sms" ? "success" : "ghost"}
          onClick={() => setValue("where", "sms")}
          style={{ flex: 1 }}
        >
          SMS
        </Button>
        <Button
          type="button"
          variant={verificationMethod === "telegram" ? "success" : "ghost"}
          onClick={() => setValue("where", "telegram")}
          style={{ flex: 1 }}
        >
          Telegram
        </Button>
      </div>

      <div className="flex flex-col gap-2 text-xs text-gray-600 text-left w-full">
        <label className="flex items-start gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreePersonalData}
            onChange={(e) => {
              setAgreePersonalData(e.target.checked);
              if (error) setError(undefined);
            }}
            className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
          />
          <span>
            Я даю согласие на{" "}
            <Link href="/consent" target="_blank" className="text-blue-600 underline hover:text-blue-700">
              обработку персональных данных
            </Link>{" "}
            в соответствии с{" "}
            <Link href="/privacy" target="_blank" className="text-blue-600 underline hover:text-blue-700">
              Политикой конфиденциальности
            </Link>
            . *
          </span>
        </label>

        <label className="flex items-start gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreeCookies}
            onChange={(e) => {
              setAgreeCookies(e.target.checked);
              if (error) setError(undefined);
            }}
            className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
          />
          <span>
            Я ознакомлен(а) с{" "}
            <Link href="/cookies" target="_blank" className="text-blue-600 underline hover:text-blue-700">
              Политикой использования файлов cookie
            </Link>{" "}
            и{" "}
            <Link href="/terms" target="_blank" className="text-blue-600 underline hover:text-blue-700">
              Пользовательским соглашением
            </Link>
            . *
          </span>
        </label>
      </div>

      {error && <span className={styles.error}>{error}</span>}

      <Button disabled={isSubmitting || !agreePersonalData || !agreeCookies} type="submit" variant="success">
        Зарегистрироваться
      </Button>
    </form>
  );
};
