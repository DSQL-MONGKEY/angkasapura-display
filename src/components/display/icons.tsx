/**
 * Signage icon set — lucide-react (all-outline style, strokeWidth 2.5).
 * Wrapper API kept stable so every composition renders the same glyphs.
 * Note (lucide is generic-only): gender restrooms use PersonStanding /
 * UserRound as decided with the user; urinal uses the closest sanitary
 * fixture (`toilet`).
 */
import {
  Accessibility,
  Baby as LucideBaby,
  MoveLeft,
  MoveRight,
  PersonStanding,
  Toilet,
  UserRound,
  Users,
  type LucideProps,
} from "lucide-react";
import type { FacilityKind } from "@/domain/snapshot";

export type IconProps = { className?: string };

const bold = { strokeWidth: 2.5, "aria-hidden": true } as const;

function Lucide({ className, Icon }: { className?: string; Icon: React.ComponentType<LucideProps> }) {
  return <Icon className={className} {...bold} />;
}

export function MaleIcon({ className }: IconProps) {
  return <Lucide Icon={PersonStanding} className={className} />;
}

export function FemaleIcon({ className }: IconProps) {
  return <Lucide Icon={UserRound} className={className} />;
}

export function WheelchairIcon({ className }: IconProps) {
  return <Lucide Icon={Accessibility} className={className} />;
}

export function FamilyIcon({ className }: IconProps) {
  return <Lucide Icon={Users} className={className} />;
}

export function BabyIcon({ className }: IconProps) {
  return <Lucide Icon={LucideBaby} className={className} />;
}

export function UrinalIcon({ className }: IconProps) {
  return <Lucide Icon={Toilet} className={className} />;
}

export function ArrowRightIcon({ className }: IconProps) {
  return <Lucide Icon={MoveRight} className={className} />;
}

export function ArrowLeftIcon({ className }: IconProps) {
  return <Lucide Icon={MoveLeft} className={className} />;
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
