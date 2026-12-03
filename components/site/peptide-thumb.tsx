import { cn } from "@/lib/utils";

export interface PeptideThumbProps {
  name: string;
  /** Oral compounds get a tablet bottle; everything else gets a vial. */
  oral?: boolean;
  className?: string;
}

const LABEL_MAX_CHARS = 10;

/** Splits a name onto at most two label lines, breaking at the space nearest the middle. */
export function splitLabelLines(name: string): string[] {
  const clean = name.trim();
  if (clean.length <= LABEL_MAX_CHARS || !clean.includes(" ")) return [clean];
  const spaces = [...clean.matchAll(/ /g)].map((m) => m.index ?? 0);
  const middle = clean.length / 2;
  const cut = spaces.reduce((best, index) =>
    Math.abs(index - middle) < Math.abs(best - middle) ? index : best,
  );
  return [clean.slice(0, cut), clean.slice(cut + 1)];
}

/**
 * Placeholder product shot: a plain vial (or tablet bottle) with the compound
 * name on its label. Stands in until real photography exists; fixed aspect
 * ratio so swapping in an image later causes no layout shift.
 */
export function PeptideThumb({ name, oral = false, className }: PeptideThumbProps) {
  const lines = splitLabelLines(name);
  const longest = Math.max(...lines.map((line) => line.length));
  const fontSize = longest > 12 ? 9 : longest > 8 ? 10.5 : 12;
  const lineGap = fontSize + 2.5;
  const labelMid = oral ? 98 : 100;
  const firstLineY =
    labelMid + fontSize * 0.36 - ((lines.length - 1) * lineGap) / 2;
  /** Usable label width in viewBox units; longer lines are squeezed to fit. */
  const maxWidth = 54;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex aspect-[4/3] items-end justify-center overflow-hidden border-b border-border bg-accent-2-tint",
        className,
      )}
    >
      {/* bench line the container sits on */}
      <div className="absolute inset-x-0 bottom-0 h-[16%] bg-secondary" />
      <svg
        viewBox="0 0 120 160"
        className="relative mb-[6%] h-[84%] w-auto"
        fill="none"
        strokeLinejoin="round"
      >
        {oral ? (
          <>
            {/* screw cap with grip ridges */}
            <rect x="33" y="12" width="54" height="28" rx="5" fill="#0E5A7A" />
            {[41, 49, 57, 65, 73, 81].map((x) => (
              <line key={x} x1={x} y1="16" x2={x} y2="36" stroke="#2C7898" strokeWidth="1.4" />
            ))}
            <rect x="26" y="40" width="68" height="112" rx="14" fill="#FFFFFF" stroke="#9FB4BE" strokeWidth="1.6" />
            <rect x="26" y="72" width="68" height="52" fill="#F3F7F8" />
            <line x1="26" y1="72" x2="94" y2="72" stroke="#1FA59C" strokeWidth="1.6" />
            <line x1="26" y1="124" x2="94" y2="124" stroke="#1FA59C" strokeWidth="1.6" />
          </>
        ) : (
          <>
            {/* flip-off cap, crimp ring, neck, glass body */}
            <rect x="38" y="8" width="44" height="20" rx="4" fill="#0E5A7A" />
            <rect x="35" y="27" width="50" height="9" rx="2" fill="#C9D5DA" stroke="#9FB4BE" strokeWidth="1" />
            <path d="M42 36 H78 V44 Q78 48 82 48 H86 Q92 48 92 54 V142 Q92 152 82 152 H38 Q28 152 28 142 V54 Q28 48 34 48 H38 Q42 48 42 44 Z" fill="#FFFFFF" stroke="#9FB4BE" strokeWidth="1.6" />
            <rect x="28.8" y="74" width="62.4" height="52" fill="#F3F7F8" />
            <line x1="28.8" y1="74" x2="91.2" y2="74" stroke="#1FA59C" strokeWidth="1.6" />
            <line x1="28.8" y1="126" x2="91.2" y2="126" stroke="#1FA59C" strokeWidth="1.6" />
            {/* freeze-dried cake at the base */}
            <path d="M31 140 Q60 134 89 140 V144 Q89 149 84 149 H36 Q31 149 31 144 Z" fill="#E4ECEF" />
          </>
        )}
        {lines.map((line, index) => {
          // Rough advance width of the sans face: about 0.56em per character.
          const estimated = line.length * fontSize * 0.56;
          const squeeze = estimated > maxWidth;
          return (
            <text
              key={line}
              x="60"
              y={firstLineY + index * lineGap}
              textAnchor="middle"
              className="font-sans"
              fontSize={fontSize}
              fontWeight={600}
              fill="#0C1A24"
              textLength={squeeze ? maxWidth : undefined}
              lengthAdjust={squeeze ? "spacingAndGlyphs" : undefined}
            >
              {line}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
