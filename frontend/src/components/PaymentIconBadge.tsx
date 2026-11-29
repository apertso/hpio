// src/components/PaymentIconBadge.tsx
import React from "react";
import PaymentIconDisplay from "./PaymentIconDisplay";
import { BuiltinIcon } from "../utils/builtinIcons";
import { getIconColorByName } from "../utils/paymentColors";

interface PaymentIconBadgeProps {
  /** Платёж или категория: иконка берётся из платежа, иначе из его категории */
  payment: {
    id: string;
    builtinIconName?: BuiltinIcon | null;
    transactionCategory?: { builtinIconName?: BuiltinIcon | null } | null;
  };
  /** sm — плотные списки и поля выбора, md — строки виджетов и мобильных списков */
  size?: "xs" | "sm" | "md";
  /** Приглушённая иконка — для выполненных и удалённых платежей */
  muted?: boolean;
  className?: string;
}

// Цвет подложки для платежа без иконки
const FALLBACK_ICON_COLOR = "#9ca3af";

const sizeClasses: Record<NonNullable<PaymentIconBadgeProps["size"]>, { badge: string; icon: string }> = {
  xs: { badge: "size-6 [&_svg]:size-3.5", icon: "size-3.5" },
  sm: { badge: "size-8 [&_svg]:size-4", icon: "size-4" },
  md: { badge: "size-9 [&_svg]:size-[18px]", icon: "size-[18px]" },
};

/**
 * Иконка платежа в мягком круге цвета самой иконки — единый вид для всех списков приложения.
 * Круг подкрашен через --payment-icon; в тёмной теме подложка плотнее, иначе почти не видна.
 */
const PaymentIconBadge: React.FC<PaymentIconBadgeProps> = ({
  payment,
  size = "md",
  muted = false,
  className = "",
}) => {
  const iconName = payment.builtinIconName || payment.transactionCategory?.builtinIconName;
  const color = iconName ? getIconColorByName(iconName) : FALLBACK_ICON_COLOR;
  const { badge, icon } = sizeClasses[size];
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--payment-icon)_11%,transparent)] dark:bg-[color-mix(in_srgb,var(--payment-icon)_20%,transparent)] ${badge} ${
        muted ? "opacity-60 grayscale" : ""
      } ${className}`.trim()}
      style={{ "--payment-icon": color } as React.CSSProperties}
    >
      <PaymentIconDisplay payment={payment} sizeClass={icon} />
    </span>
  );
};

export default PaymentIconBadge;
