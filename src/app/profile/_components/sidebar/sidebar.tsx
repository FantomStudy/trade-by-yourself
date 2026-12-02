"use client";

import { Gift, ShieldCheck, StarIcon, WalletIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useIsAdmin, useUserInfo } from "@/api/hooks";
import { Typography } from "@/components/ui";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { getBanners, trackBannerView } from "@/lib/api/banners";
import type { Banner } from "@/lib/api/banners/types";
import { useAuth } from "@/lib/contexts";

import { LINKS } from "./constants";
import styles from "./sidebar.module.css";

export const Sidebar = () => {
  const { user } = useAuth();
  const { data: userInfo } = useUserInfo(user?.id);
  const { data: adminCheck } = useIsAdmin();
  const pathname = usePathname();
  const [shareLabel, setShareLabel] = useState("Поделиться профилем");
  const [sidebarBanner, setSidebarBanner] = useState<Banner | null>(null);
  const trackedBannerIdRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    getBanners({ place: "SIDEBAR" }).then((list) => {
      if (!active || list.length === 0) return;
      const picked = list[Math.floor(Math.random() * list.length)];
      setSidebarBanner(picked);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!sidebarBanner || trackedBannerIdRef.current === sidebarBanner.id) return;
    trackedBannerIdRef.current = sidebarBanner.id;
    trackBannerView(sidebarBanner.id).catch(() => {});
  }, [sidebarBanner]);

  const getProfileTypeLabel = (type?: string | null) => {
    if (!type) return "Физическое лицо";
    return type === "OOO" || type === "Юридическое лицо"
      ? "Юридическое лицо"
      : "Физическое лицо";
  };

  const isLegalEntity =
    userInfo?.profileType === "OOO" || userInfo?.profileType === "Юридическое лицо";

  const handleShareProfile = useCallback(async () => {
    if (!user?.id || typeof window === "undefined") return;

    const url = `${window.location.origin}/seller/${user.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareLabel("Ссылка скопирована");
      setTimeout(setShareLabel, 1800, "Поделиться профилем");
    } catch {
      setShareLabel("Не удалось скопировать");
      setTimeout(setShareLabel, 1800, "Поделиться профилем");
    }
  }, [user?.id]);

  return (
    <div className={styles.sidebar}>
      {user && (
        <>
          <div className={styles.profileInfo}>
            <Avatar size="lg" src={userInfo?.photo ?? ""} fallback={user.fullName} />
            <Typography variant="h2">{user.fullName}</Typography>
          </div>

          <div className={styles.stats}>
            <Link href="/profile/reviews" className={styles.ratingSection} title="Посмотреть отзывы">
              <Typography className={styles.rating}>
                {(userInfo?.rating ?? 0).toFixed(1)}
                <StarIcon fill="currentColor" />
              </Typography>

              <Typography className={styles.reviews}>{userInfo?.reviewsCount ?? 0} отзывов</Typography>
            </Link>

            <div className={isLegalEntity ? styles.profileTypeLegal : styles.profileTypePhysical}>
              <div
                className={
                  isLegalEntity ? styles.profileTypeDotLegal : styles.profileTypeDotPhysical
                }
              />
              <span
                className={
                  isLegalEntity ? styles.profileTypeTextLegal : styles.profileTypeTextPhysical
                }
              >
                {getProfileTypeLabel(userInfo?.profileType)}
              </span>
            </div>
          </div>

          <div className={styles.balanceSection}>
            <span className={styles.balance}>
              <WalletIcon /> {userInfo?.balance ?? 0} ₽
            </span>
            <span className={styles.bonusBalance}>
              <Gift /> {userInfo?.bonusBalance ?? 0} ₽ бонус
            </span>
          </div>
          {userInfo?.adsLimit ? (
            <p className="text-sm text-gray-600">
              Бесплатных объявлений осталось: {userInfo.adsLimit.remaining}/{userInfo.adsLimit.total} · платное:{" "}
              {userInfo.adsLimit.costPerAd} ₽
            </p>
          ) : null}

          <Button
            className={styles.shareProfileButton}
            variant="outline"
            onClick={handleShareProfile}
          >
            {shareLabel}
          </Button>

          {adminCheck?.isAdmin && (
            <Link href="/admin">
              <Button className={styles.adminButton} variant="success">
                <ShieldCheck size={20} />
                Панель администратора
              </Button>
            </Link>
          )}
        </>
      )}

      <nav className={styles.nav}>
        {LINKS.map((group) => (
          <div key={group.id} className={styles.group}>
            {group.name && <Typography variant="h2">{group.name}</Typography>}

            <div className={styles.groupLinks}>
              {group.links.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    href={link.href}
                    key={link.label}
                    className={isActive ? `${styles.link} ${styles.linkActive}` : styles.link}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className={styles.adBanner}>
        {sidebarBanner ? (
          <a
            href={sidebarBanner.navigateToUrl || "#"}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackBannerView(sidebarBanner.id).catch(() => {});
            }}
            className={styles.adBannerWrapper}
          >
            <Image
              src={sidebarBanner.photoUrl}
              alt={sidebarBanner.name || "Реклама"}
              width={300}
              height={300}
              className={styles.adBannerImage}
              unoptimized
            />
            <div className={styles.adBadge}>
              <span className={styles.adBadgeText}>Реклама</span>
            </div>
          </a>
        ) : (
          <div className={styles.adBannerWrapper}>
            <Image
              src="/ad-banner-megafon.png"
              alt="Реклама"
              width={300}
              height={300}
              className={styles.adBannerImage}
            />
            <div className={styles.adBadge}>
              <span className={styles.adBadgeText}>Реклама</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
