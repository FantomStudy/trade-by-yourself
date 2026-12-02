"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

const COOKIE_CONSENT_KEY = "torguisam_cookie_consent_v1";

export const CookieConsentBanner = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {}
  }, []);

  const handleAccept = () => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, "accepted");
    } catch {}
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Уведомление об использовании файлов cookie"
      className="fixed bottom-16 left-4 right-4 z-50 mx-auto max-w-3xl rounded-xl border border-gray-200 bg-white/95 p-4 shadow-xl backdrop-blur sm:bottom-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-gray-600 sm:text-sm">
          Мы используем файлы cookie для работы сервиса и авторизации. Продолжая пользоваться сайтом, вы подтверждаете ознакомление с{" "}
          <Link href="/cookies" className="font-medium text-blue-600 underline hover:text-blue-700">
            Политикой cookie
          </Link>{" "}
          и{" "}
          <Link href="/consent" className="font-medium text-blue-600 underline hover:text-blue-700">
            Согласием на обработку персональных данных
          </Link>
          .
        </p>
        <Button type="button" size="sm" variant="success" className="shrink-0" onClick={handleAccept}>
          Принять
        </Button>
      </div>
    </div>
  );
};
