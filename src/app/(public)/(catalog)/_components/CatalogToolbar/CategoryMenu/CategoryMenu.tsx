"use client";

import type { Route } from "next";
import type { Category } from "@/api/categories";
import { ChevronRightIcon, TextSearchIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useCategories } from "@/hooks/useCategories";
import styles from "./CategoryMenu.module.css";

interface TreeNode {
  id: number;
  name: string;
  href: Route;
  children: TreeNode[];
}

const buildTree = (categories: Category[]): TreeNode[] => {
  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    href: `/${cat.slug}` as Route,
    children: cat.subCategories.map((sub) => ({
      id: sub.id,
      name: sub.name,
      href: `/${cat.slug}/${sub.slug}` as Route,
      children: sub.subcategoryTypes.map((type) => ({
        id: type.id,
        name: type.name,
        href: `/${cat.slug}/${sub.slug}/${type.slug}` as Route,
        children: [],
      })),
    })),
  }));
};

const CategoryTreeItem = ({ node }: { node: TreeNode }) => {
  const [isOpen, setIsOpen] = useState(false);

  const hasChildren = node.children.length > 0;

  return (
    <div className={styles.item}>
      <div className={styles.row}>
        <Sheet.Close
          nativeButton={false}
          render={
            <Button
              variant="ghost"
              size="sm"
              className={styles.label}
              nativeButton={false}
              render={<Link href={node.href}>{node.name}</Link>}
            />
          }
        />

        {hasChildren && (
          <Button
            variant="ghost"
            size="icon-sm"
            className={styles.chevron}
            data-open={isOpen}
            onClick={() => setIsOpen((prev) => !prev)}
            aria-label={isOpen ? "Свернуть" : "Развернуть"}
          >
            <ChevronRightIcon />
          </Button>
        )}
      </div>

      {hasChildren && isOpen && (
        <div className={styles.children}>
          {node.children.map((child) => (
            <CategoryTreeItem key={child.id} node={child} />
          ))}
        </div>
      )}
    </div>
  );
};

export const CategoryMenu = () => {
  const { data } = useCategories();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [hoveredCategoryId, setHoveredCategoryId] = useState<number | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tree = data ? buildTree(data) : [];
  const activeCategory = tree.find((c) => c.id === hoveredCategoryId) ?? tree[0] ?? null;

  const cancelCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    cancelCloseTimer();
    setDesktopOpen(true);
  };

  const handleMouseLeave = () => {
    cancelCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setDesktopOpen(false);
    }, 120);
  };

  useEffect(() => {
    return () => cancelCloseTimer();
  }, []);

  useEffect(() => {
    if (!desktopOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDesktopOpen(false);
      }
    };

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDesktopOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [desktopOpen]);

  return (
    <>
      {/* Desktop: мгновенное открытие при наведении + поддержка клика */}
      <div
        ref={wrapperRef}
        className={styles.desktopWrapper}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <Button
          type="button"
          aria-expanded={desktopOpen}
          aria-haspopup="true"
          onClick={() => setDesktopOpen((prev) => !prev)}
        >
          <TextSearchIcon /> Все категории
        </Button>

        {desktopOpen && tree.length > 0 && (
          <div className={styles.megaMenuOuter}>
            <div className={styles.megaMenu} role="menu">
              {/* Левая колонка: корневые категории */}
              <div className={styles.megaCategories}>
                {tree.map((cat) => {
                  const isActive = activeCategory?.id === cat.id;
                  return (
                    <Link
                      key={cat.id}
                      href={cat.href}
                      className={`${styles.megaCategoryLink} ${isActive ? styles.megaCategoryLinkActive : ""}`}
                      onMouseEnter={() => setHoveredCategoryId(cat.id)}
                      onFocus={() => setHoveredCategoryId(cat.id)}
                      onClick={() => setDesktopOpen(false)}
                    >
                      <span className={styles.megaCategoryName}>{cat.name}</span>
                      {cat.children.length > 0 && <ChevronRightIcon className={styles.megaCategoryArrow} />}
                    </Link>
                  );
                })}
              </div>

              {/* Правая колонка: подкатегории и типы активной категории */}
              {activeCategory && (
                <div className={styles.megaSubcategories}>
                  <div className={styles.megaSubHeader}>
                    <Link
                      href={activeCategory.href}
                      className={styles.megaSubTitle}
                      onClick={() => setDesktopOpen(false)}
                    >
                      {activeCategory.name}
                      <ChevronRightIcon className={styles.megaSubTitleArrow} />
                    </Link>
                  </div>

                  {activeCategory.children.length > 0 ? (
                    <div className={styles.megaSubGrid}>
                      {activeCategory.children.map((sub) => (
                        <div key={sub.id} className={styles.megaSubGroup}>
                          <Link
                            href={sub.href}
                            className={styles.megaSubGroupTitle}
                            onClick={() => setDesktopOpen(false)}
                          >
                            {sub.name}
                          </Link>

                          {sub.children.length > 0 && (
                            <ul className={styles.megaTypesList}>
                              {sub.children.map((type) => (
                                <li key={type.id}>
                                  <Link
                                    href={type.href}
                                    className={styles.megaTypeLink}
                                    onClick={() => setDesktopOpen(false)}
                                  >
                                    {type.name}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.megaEmpty}>Все объявления категории «{activeCategory.name}»</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile: выдвижная шторка при нажатии */}
      <div className={styles.mobileWrapper}>
        <Sheet>
          <Sheet.Trigger render={<Button />}>
            <TextSearchIcon /> Все категории
          </Sheet.Trigger>
          <Sheet.Content side="left">
            <Sheet.Header>
              <Sheet.Title>Выбор категории</Sheet.Title>
              <Sheet.Description>Выберите категорию, чтобы увидеть объявления</Sheet.Description>
            </Sheet.Header>

            <div className={styles.tree}>
              {tree.map((node) => (
                <CategoryTreeItem key={node.id} node={node} />
              ))}
            </div>
          </Sheet.Content>
        </Sheet>
      </div>
    </>
  );
};
