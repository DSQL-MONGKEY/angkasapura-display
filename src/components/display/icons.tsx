/**
 * Signage pictograms — cropped straight from the original reference image as
 * white-on-transparent PNGs (ported from the toilet-board reference repo, no
 * redrawing). Resolutions are large enough to stay crisp at 8K.
 */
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

const Pic =
  (src: string) =>
  ({ className }: IconProps) =>
    (
      <img
        src={src}
        alt=""
        draggable={false}
        className={className}
      />
    );

export const MaleIcon = Pic(manPng.src);
export const FemaleIcon = Pic(womanPng.src);
export const UrinalIcon = Pic(urinalPng.src);
export const WheelchairIcon = Pic(wheelchairPng.src);
export const FamilyIcon = Pic(familyPng.src);
export const NurseryIcon = Pic(nurseryPng.src);
export const StatWomanIcon = Pic(statWomanPng.src);
export const StatManIcon = Pic(statManPng.src);
export const StatWheelchairIcon = Pic(statWcPng.src);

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
