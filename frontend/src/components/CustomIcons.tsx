import React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  title?: string;
  titleId?: string;
}

export const BusIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"
    />
  </svg>
);

export const CoinsIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 0v3.75m-16.5-3.75v3.75m16.5 0v3.75C20.25 16.153 16.556 18 12 18s-8.25-1.847-8.25-4.125v-3.75m16.5 0c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125"
    />
  </svg>
);

export const ParkingIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <circle cx="12" cy="12" r="9" />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M9 16V8h3.5a2.5 2.5 0 1 1 0 5H9"
    />
  </svg>
);

export const GasStationIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h7.5M19.5 21v-8a2.25 2.25 0 00-2.25-2.25h-2.25"
    />
  </svg>
);

export const TaxiIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8 10h8M3 13.5L5 8h14l2 5.5M5 17h14a2 2 0 002-2v-1.5H3V15a2 2 0 002 2zM10 4h4v4h-4V4z"
    />
  </svg>
);

// Благотворительность: сердце над раскрытой ладонью
export const CharityIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 9.75c-1.1-.85-3.75-2.6-3.75-4.6A1.9 1.9 0 0 1 10.15 3.25c.8 0 1.5.45 1.85 1.1.35-.65 1.05-1.1 1.85-1.1a1.9 1.9 0 0 1 1.9 1.9c0 2-2.65 3.75-3.75 4.6z"
    />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M2.25 13.5h2.625l2.68-1.34a3 3 0 0 1 1.342-.316h2.978a1.5 1.5 0 0 1 0 3H9.75m2.125 0h3.17l3.86-2.573a1.5 1.5 0 0 1 1.85 2.345l-4.33 3.85a3 3 0 0 1-1.994.758H8.25l-3 1.5h-3"
    />
  </svg>
);

// Детские товары: детская коляска
export const KidsIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M3.75 10.5h12a6 6 0 0 1-12 0zm0 0a6 6 0 0 1 6-6v6m6 0 1.5-4.5h2.25"
    />
    <circle cx="6.75" cy="19.5" r="1.5" />
    <circle cx="12.75" cy="19.5" r="1.5" />
  </svg>
);

// Канцтовары: карандаш и линейка
export const StationeryIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M5.25 3.75A.75.75 0 0 1 6 3h3a.75.75 0 0 1 .75.75v12L7.5 20.25l-2.25-4.5v-12zm0 3h4.5m-4.5 9h4.5"
    />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M14.25 3H18a.75.75 0 0 1 .75.75v16.5a.75.75 0 0 1-.75.75h-3.75a.75.75 0 0 1-.75-.75V3.75A.75.75 0 0 1 14.25 3zM13.5 6.75h2.25M13.5 10.5H15m-1.5 3.75h2.25M13.5 18H15"
    />
  </svg>
);

// Общественный транспорт: вагон метро/трамвая спереди
export const PublicTransportIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8.25 3h7.5A2.25 2.25 0 0 1 18 5.25v9a2.25 2.25 0 0 1-2.25 2.25h-7.5A2.25 2.25 0 0 1 6 14.25v-9A2.25 2.25 0 0 1 8.25 3zM6 6.75h12M6 11.25h12M12 6.75v4.5m-3.375 2.25h.75m5.25 0h.75M9 16.5 7.5 21m7.5-4.5 1.5 4.5"
    />
  </svg>
);

// Путешествия: чемодан на колёсиках
export const TravelIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M6.75 6.75h10.5a2.25 2.25 0 0 1 2.25 2.25v7.5a2.25 2.25 0 0 1-2.25 2.25H6.75A2.25 2.25 0 0 1 4.5 16.5V9a2.25 2.25 0 0 1 2.25-2.25zM9.75 6.75V4.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75v2.25M8.25 6.75v12m7.5-12v12"
    />
    <circle cx="7.5" cy="20.25" r=".75" />
    <circle cx="16.5" cy="20.25" r=".75" />
  </svg>
);

// Хозтовары: бутылка с распылителем
export const HouseholdIcon: React.FC<IconProps> = (props) => (
  <svg
    fill="none"
    viewBox="0 0 24 24"
    strokeWidth={1.5}
    stroke="currentColor"
    aria-hidden="true"
    {...props}
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M8.25 10.5h6a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5V12a1.5 1.5 0 0 1 1.5-1.5zm2.25 0v-3m2.25 3v-3M9 7.5V3.75h5.25l1.5 1.5h-1.5V7.5H9zm0 6.75h4.5m3.75-9h2.25M17.25 3l1.5-.75m-1.5 5.25 1.5.75"
    />
  </svg>
);
