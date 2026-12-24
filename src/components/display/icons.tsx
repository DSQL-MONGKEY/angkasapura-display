/**
 * Signage pictograms — cropped straight from the original reference image as
 * white-on-transparent PNGs (ported from the toilet-board reference repo, no
 * redrawing). Resolutions are large enough to stay crisp at 8K.
 */
/* eslint-disable @next/next/no-img-element -- pictograms: plain <img> is
 * intentional (kiosk, no optimization pipeline needed) */
import familyPng from "@/assets/icons/family.png";
import manPng from "@/assets/icons/man.png";
import nurseryPng from "@/assets/icons/nursery.png";
import statManPng from "@/assets/icons/stat-man.png";
import statWcPng from "@/assets/icons/stat-wc.png";
import statWomanPng from "@/assets/icons/stat-woman.png";
import urinalPng from "@/assets/icons/urinal.png";
import wheelchairPng from "@/assets/icons/wheelchair.png";
import womanPng from "@/assets/icons/woman.png";
import arrowLeftPng from "@/assets/icons/arrow-left.png";
import arrowRightPng from "@/assets/icons/arrow-right.png";
import type { FacilityKind } from "@/domain/snapshot";

export type IconProps = { className?: string };

const Pic = (src: string, name: string) => {
  const Component = ({ className }: IconProps) => (
    <img src={src} alt="" draggable={false} className={className} />
  );
  Component.displayName = name;
  return Component;
};

export const MaleIcon = Pic(manPng.src, "MaleIcon");
export const FemaleIcon = Pic(womanPng.src, "FemaleIcon");
export const UrinalIcon = Pic(urinalPng.src, "UrinalIcon");
export const WheelchairIcon = Pic(wheelchairPng.src, "WheelchairIcon");
export const FamilyIcon = Pic(familyPng.src, "FamilyIcon");
export const NurseryIcon = Pic(nurseryPng.src, "NurseryIcon");
export const StatWomanIcon = Pic(statWomanPng.src, "StatWomanIcon");
export const StatManIcon = Pic(statManPng.src, "StatManIcon");
export const StatWheelchairIcon = Pic(statWcPng.src, "StatWheelchairIcon");

export function ArrowRightIcon({ className }: IconProps) {
  return <img src={arrowRightPng.src} alt="" draggable={false} className={className} />;
}

export function ArrowLeftIcon({ className }: IconProps) {
  return <img src={arrowLeftPng.src} alt="" draggable={false} className={className} />;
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
      return <NurseryIcon className={className} />;
  }
}
