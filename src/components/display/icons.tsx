/**
 * Custom SVG pictograms reverse-engineered from the reference signage.
 * All icons inherit color via currentColor and size via className.
 */
import type { FacilityKind } from "@/domain/snapshot";

export type IconProps = { className?: string };

export function MaleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className} aria-hidden>
      <circle cx="50" cy="13.5" r="10" />
      <rect x="37" y="27" width="26" height="35" rx="5" />
      <rect x="39.5" y="56" width="9" height="39" rx="4.5" />
      <rect x="51.5" y="56" width="9" height="39" rx="4.5" />
      <rect x="26" y="29" width="9" height="30" rx="4.5" transform="rotate(7 30.5 44)" />
      <rect x="65" y="29" width="9" height="30" rx="4.5" transform="rotate(-7 69.5 44)" />
    </svg>
  );
}

export function FemaleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className} aria-hidden>
      <circle cx="50" cy="13.5" r="10" />
      <path d="M50 26.5c-6.8 0-9.9 3.7-11.9 9.5L29.4 61.9c-1.5 4.1 1.2 7.6 5.5 7.6h30.2c4.3 0 7-3.5 5.5-7.6L61.9 36c-2-5.8-5.1-9.5-11.9-9.5Z" />
      <rect x="40.5" y="65" width="9.5" height="27" rx="4.75" />
      <rect x="50" y="65" width="9.5" height="27" rx="4.75" />
    </svg>
  );
}

export function WheelchairIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="currentColor"
      aria-hidden
    >
      <circle cx="34" cy="12" r="10" />
      <path
        d="M34 26v20c0 3 2 5 5 5h26"
        fill="none"
        stroke="currentColor"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M65 54v17"
        fill="none"
        stroke="currentColor"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <circle cx="51" cy="75" r="20" fill="none" stroke="currentColor" strokeWidth="8" />
      <circle cx="83" cy="90" r="6.5" />
    </svg>
  );
}

export function FamilyIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className} aria-hidden>
      {/* adult left */}
      <circle cx="25" cy="15" r="9" />
      <rect x="17" y="27" width="16" height="30" rx="5.5" />
      <rect x="18.5" y="55" width="5" height="27" rx="2.5" />
      <rect x="26.5" y="55" width="5" height="27" rx="2.5" />
      {/* adult right */}
      <circle cx="75" cy="15" r="9" />
      <rect x="67" y="27" width="16" height="30" rx="5.5" />
      <rect x="76.5" y="55" width="5" height="27" rx="2.5" />
      <rect x="68.5" y="55" width="5" height="27" rx="2.5" />
      {/* child center */}
      <circle cx="50" cy="42" r="7.5" />
      <rect x="43.5" y="52" width="13" height="22" rx="4.5" />
      <rect x="44.5" y="72" width="4.5" height="16" rx="2.2" />
      <rect x="51" y="72" width="4.5" height="16" rx="2.2" />
    </svg>
  );
}

export function BabyIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className} aria-hidden>
      <circle cx="50" cy="24" r="14" />
      <path d="M50 42c16 0 25 12 25 27 0 14-11 24-25 24s-25-10-25-24c0-15 9-27 25-27Z" />
      <circle cx="26.5" cy="67" r="6" />
      <circle cx="73.5" cy="67" r="6" />
    </svg>
  );
}

export function UrinalIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M33 14h34c3.3 0 6 2.7 6 6v30c0 11.5-7.3 19.4-17.6 21.7L53.6 86h-7.2l-1.8-14.3C34.3 69.4 27 61.5 27 50V20c0-3.3 2.7-6 6-6Z"
      />
      <rect
        x="45"
        y="25"
        width="10"
        height="28"
        rx="5"
        fill="rgba(8, 38, 50, 0.55)"
      />
    </svg>
  );
}

export function ArrowRightIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 120 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M14 32h88" />
      <path d="M78 12l24 20-24 20" />
    </svg>
  );
}

export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 120 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M106 32H18" />
      <path d="M42 12 18 32l24 20" />
    </svg>
  );
}

export function ZoneIcon({
  kind,
  className,
}: {
  kind: FacilityKind;
  className?: string;
}) {
  switch (kind) {
    case "MALE":
      return <MaleIcon className={className} />;
    case "FEMALE":
      return <FemaleIcon className={className} />;
    case "ACCESSIBLE":
      return <WheelchairIcon className={className} />;
    case "FAMILY":
      return <FamilyIcon className={className} />;
    case "NURSERY":
      return <BabyIcon className={className} />;
  }
}
