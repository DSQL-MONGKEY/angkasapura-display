/**
 * Signage pictograms — inline SVG vector paths traced from the original
 * reference image (ported from the latest toilet-board repo, icons-data).
 * Inline SVG rasterises at exact device-pixel resolution (8K+) with analytic
 * anti-aliasing. Wrapper API kept stable for all compositions.
 */
import { ICONS } from "@/assets/icons-data";
import type { FacilityKind } from "@/domain/snapshot";

export type IconProps = { className?: string };

const Glyph = (name: keyof typeof ICONS | string) => {
  const Component = ({ className }: IconProps) => {
    const { vb, d } = ICONS[name];
    return (
      <svg
        viewBox={vb}
        fill="#ffffff"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        focusable="false"
        className={className}
      >
        <path fillRule="evenodd" d={d} />
      </svg>
    );
  };
  Component.displayName = name;
  return Component;
};

export const MaleIcon = Glyph("man");
export const FemaleIcon = Glyph("woman");
export const UrinalIcon = Glyph("urinal");
export const WheelchairIcon = Glyph("wheelchair");
export const FamilyIcon = Glyph("family");
export const NurseryIcon = Glyph("nursery");
export const StatWomanIcon = Glyph("stat-woman");
export const StatManIcon = Glyph("stat-man");
export const StatWheelchairIcon = Glyph("stat-wc");

export const ArrowLeftIcon = Glyph("arrow-left");
export const ArrowRightIcon = Glyph("arrow-right");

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
