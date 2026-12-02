import { useId } from "react";
import { AlertTriangle } from "lucide-react";
import {
  formatMl,
  formatUnits,
  getSyringeFillState,
  getSyringeTicks,
  type SyringeType,
} from "@/lib/calc/syringe";
import { cn } from "@/lib/utils";

export interface SyringeVisualProps {
  syringeType: SyringeType;
  units: number;
  className?: string;
  showCaption?: boolean;
  /** Render the built-in low-volume / over-capacity warning in the caption. */
  showWarnings?: boolean;
  /** Compact variant removes outer card chrome for embedding inside a result panel. */
  embedded?: boolean;
}

// Desktop & print horizontal SVG coordinate system (viewBox 0 0 560 172).
// Tighter 560px width keeps 13.5px tick labels >= 11px even inside half-width cards.
const H_WIDTH = 560;
const H_HEIGHT = 172;
const H_BARREL_TOP = 54;
const H_BARREL_BOTTOM = 104;
const H_BARREL_HEIGHT = H_BARREL_BOTTOM - H_BARREL_TOP;
const H_BARREL_MID = H_BARREL_TOP + H_BARREL_HEIGHT / 2;
const H_BARREL_LEFT = 84;
const H_BARREL_RIGHT = 424;
const H_SCALE_START_X = 94;
const H_SCALE_END_X = 398;
const H_SCALE_SPAN = H_SCALE_END_X - H_SCALE_START_X;
const H_STOPPER_WIDTH = 20;
const H_PLUNGER_EXT_AT_ZERO = 12;
const H_PLUNGER_EXT_MAX_TRAVEL = 98;

// Mobile (< 640px) vertical SVG coordinate system (viewBox 0 0 264 396).
// Renders near 1:1 even inside nested calculator cards at 375px so 14.5px tick labels stay >= 12.5 CSS px.
const V_WIDTH = 264;
const V_HEIGHT = 396;
const V_BARREL_LEFT = 54;
const V_BARREL_RIGHT = 108;
const V_BARREL_WIDTH = V_BARREL_RIGHT - V_BARREL_LEFT;
const V_BARREL_MID_X = V_BARREL_LEFT + V_BARREL_WIDTH / 2;
const V_BARREL_TOP = 74;
const V_BARREL_BOTTOM = 334;
const V_BARREL_HEIGHT = V_BARREL_BOTTOM - V_BARREL_TOP;
const V_SCALE_START_Y = 84;
const V_SCALE_END_Y = 310;
const V_SCALE_SPAN = V_SCALE_END_Y - V_SCALE_START_Y;
const V_STOPPER_HEIGHT = 20;
const V_PLUNGER_EXT_AT_ZERO = 7;
const V_PLUNGER_EXT_MAX_TRAVEL = 32;

export function SyringeVisual({
  syringeType,
  units,
  className,
  showCaption = true,
  showWarnings = true,
  embedded = false,
}: SyringeVisualProps) {
  const uid = useId().replace(/:/g, "");
  const ticks = getSyringeTicks(syringeType);
  const state = getSyringeFillState(syringeType, units);

  const liquidTopColor = state.isOverCapacity
    ? "#F6C4C4"
    : state.isLowVolume
      ? "#F9E3A6"
      : "#B6DCEB";
  const liquidBottomColor = state.isOverCapacity
    ? "#DC7A7A"
    : state.isLowVolume
      ? "#E2B242"
      : "#1FA59C";
  const indicatorColor = state.isOverCapacity
    ? "#A12727"
    : state.isLowVolume
      ? "#7C5A06"
      : "#0E5A7A";

  // Horizontal geometry
  const hFillX = H_SCALE_START_X + state.fillRatio * H_SCALE_SPAN;
  const hStopperX = hFillX;
  const hRodStartX = hStopperX + H_STOPPER_WIDTH;
  const hThumbX =
    H_BARREL_RIGHT +
    10 +
    H_PLUNGER_EXT_AT_ZERO +
    state.fillRatio * H_PLUNGER_EXT_MAX_TRAVEL;
  const hRodWidth = Math.max(0, hThumbX - hRodStartX);
  const hPillWidth = state.isOverCapacity ? 174 : 168;
  const hPillX = Math.min(
    Math.max(hFillX - hPillWidth / 2, 76),
    H_WIDTH - hPillWidth - 10,
  );

  // Vertical geometry (mobile < 640px)
  const vFillY = V_SCALE_START_Y + state.fillRatio * V_SCALE_SPAN;
  const vStopperY = vFillY;
  const vRodStartY = vStopperY + V_STOPPER_HEIGHT;
  const vThumbY =
    V_BARREL_BOTTOM +
    9 +
    V_PLUNGER_EXT_AT_ZERO +
    state.fillRatio * V_PLUNGER_EXT_MAX_TRAVEL;
  const vRodHeight = Math.max(0, vThumbY - vRodStartY);
  const vCardWidth = 128;
  const vCardHeight = 50;
  const vCardX = V_BARREL_RIGHT + 22;
  const vCardY = Math.min(
    Math.max(vFillY - vCardHeight / 2, V_BARREL_TOP - 4),
    V_BARREL_BOTTOM - vCardHeight + 4,
  );
  const vCardMidY = vCardY + vCardHeight / 2;

  return (
    <figure
      data-syringe-visual="true"
      className={cn(
        embedded
          ? "rounded-xl border border-border-subtle bg-paper-2 p-2.5 sm:p-4"
          : "card-surface p-3 sm:p-5",
        className,
      )}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="eyebrow text-ink-2">{state.spec.type}</span>
          <span className="font-mono text-[12px] text-eyebrow">
            {state.spec.capacityMl} mL · {state.spec.capacityUnits} units max
          </span>
        </div>
        <span className="font-mono text-[13px] font-medium text-ink tabular-nums">
          {formatUnits(state.requestedUnits)}{" "}
          {state.requestedUnits === 1 ? "unit" : "units"} (
          {formatMl(state.volumeMl)})
        </span>
      </div>

      <div
        className={cn(
          embedded
            ? "rounded-lg bg-card px-1 py-2 sm:px-3 sm:py-2.5"
            : "rounded-xl border border-border-subtle bg-paper-2 px-1 py-2 sm:px-3 sm:py-2.5",
        )}
      >
        {/* Desktop (>= 640px) & Print: Horizontal syringe */}
        <svg
          viewBox={`0 0 ${H_WIDTH} ${H_HEIGHT}`}
          role="img"
          aria-label={state.accessibleLabel}
          data-syringe-orientation="horizontal"
          className="hidden h-auto w-full select-none sm:block print:block"
        >
          <defs>
            <linearGradient id={`h-barrel-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="18%" stopColor="#F8FBFD" stopOpacity="0.88" />
              <stop offset="82%" stopColor="#E9F2F6" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#D6E4EB" stopOpacity="0.92" />
            </linearGradient>

            <linearGradient id={`h-liquid-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={liquidTopColor} stopOpacity="0.9" />
              <stop
                offset="100%"
                stopColor={liquidBottomColor}
                stopOpacity="0.78"
              />
            </linearGradient>

            <linearGradient id={`h-steel-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9EB0BC" />
              <stop offset="50%" stopColor="#EEF4F7" />
              <stop offset="100%" stopColor="#52626E" />
            </linearGradient>

            <clipPath id={`h-cavity-${uid}`}>
              <rect
                x={H_BARREL_LEFT + 3}
                y={H_BARREL_TOP + 3}
                width={H_BARREL_RIGHT - H_BARREL_LEFT - 6}
                height={H_BARREL_HEIGHT - 6}
                rx="2"
              />
            </clipPath>
          </defs>

          <text
            x={H_SCALE_START_X}
            y={18}
            fontFamily="var(--font-dm-mono), monospace"
            fontSize="12"
            fontWeight="500"
            letterSpacing="0.08em"
            fill="#52626E"
          >
            INSULIN UNITS ({state.spec.type})
          </text>

          {/* Stainless steel needle with angled bevel */}
          <polygon
            points={`8,${H_BARREL_MID} 16,${H_BARREL_MID - 1.5} 54,${H_BARREL_MID - 1.5} 54,${H_BARREL_MID + 1.5} 12,${H_BARREL_MID + 1.5}`}
            fill={`url(#h-steel-${uid})`}
            stroke="#52626E"
            strokeWidth="0.6"
          />

          {/* Needle collar and tapered fixed-needle hub */}
          <path
            d={`M54 ${H_BARREL_MID - 5} L64 ${H_BARREL_MID - 7} L64 ${H_BARREL_MID + 7} L54 ${H_BARREL_MID + 5} Z`}
            fill="#E3EDF2"
            stroke="#52626E"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d={`M64 ${H_BARREL_MID - 10} L75 ${H_BARREL_MID - 12} L75 ${H_BARREL_MID + 12} L64 ${H_BARREL_MID + 10} Z`}
            fill="#0E5A7A"
            stroke="#0A4361"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d={`M75 ${H_BARREL_MID - 14} L${H_BARREL_LEFT} ${H_BARREL_TOP + 3} L${H_BARREL_LEFT} ${H_BARREL_BOTTOM - 3} L75 ${H_BARREL_MID + 14} Z`}
            fill="#EAF2F6"
            stroke="#384853"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Plunger stem and thumb press */}
          <g>
            <rect
              x={hRodStartX}
              y={H_BARREL_MID - 6.5}
              width={hRodWidth}
              height={13}
              fill="#F2F7F9"
              stroke="#687A86"
              strokeWidth="1.15"
            />
            <line
              x1={hRodStartX + 4}
              y1={H_BARREL_MID}
              x2={hThumbX - 4}
              y2={H_BARREL_MID}
              stroke="#9FB1BC"
              strokeWidth="1.2"
            />
            <rect
              x={hThumbX}
              y={H_BARREL_MID - 24}
              width={10}
              height={48}
              rx={4}
              fill="#FFFFFF"
              stroke="#384853"
              strokeWidth="1.35"
            />
            <line
              x1={hThumbX + 5}
              y1={H_BARREL_MID - 17}
              x2={hThumbX + 5}
              y2={H_BARREL_MID + 17}
              stroke="#C5D3DA"
              strokeWidth="1"
            />
          </g>

          {/* Translucent cylindrical barrel */}
          <rect
            x={H_BARREL_LEFT}
            y={H_BARREL_TOP}
            width={H_BARREL_RIGHT - H_BARREL_LEFT}
            height={H_BARREL_HEIGHT}
            rx={3}
            fill={`url(#h-barrel-${uid})`}
            stroke="#384853"
            strokeWidth="1.35"
          />

          {/* Interior liquid column + double-ribbed plunger stopper */}
          <g clipPath={`url(#h-cavity-${uid})`}>
            {state.clampedUnits > 0 ? (
              <>
                <rect
                  x={H_BARREL_LEFT + 3}
                  y={H_BARREL_TOP + 3}
                  width={Math.max(0, hFillX - (H_BARREL_LEFT + 3))}
                  height={H_BARREL_HEIGHT - 6}
                  fill={`url(#h-liquid-${uid})`}
                />
                <line
                  x1={hFillX - 0.5}
                  y1={H_BARREL_TOP + 3}
                  x2={hFillX - 0.5}
                  y2={H_BARREL_BOTTOM - 3}
                  stroke={indicatorColor}
                  strokeWidth="1.6"
                  strokeOpacity="0.9"
                />
              </>
            ) : null}

            <g>
              <rect
                x={hStopperX}
                y={H_BARREL_TOP + 3}
                width={6}
                height={H_BARREL_HEIGHT - 6}
                rx={1.5}
                fill="#1E2E39"
              />
              <rect
                x={hStopperX + 5.5}
                y={H_BARREL_TOP + 7}
                width={9}
                height={H_BARREL_HEIGHT - 14}
                fill="#384853"
              />
              <rect
                x={hStopperX + 14}
                y={H_BARREL_TOP + 3}
                width={6}
                height={H_BARREL_HEIGHT - 6}
                rx={1.5}
                fill="#1E2E39"
              />
              <line
                x1={hStopperX + 1.5}
                y1={H_BARREL_TOP + 8}
                x2={hStopperX + 18.5}
                y2={H_BARREL_TOP + 8}
                stroke="#6C818F"
                strokeWidth="1.1"
                strokeOpacity="0.7"
              />
            </g>

            <rect
              x={H_BARREL_LEFT + 3}
              y={H_BARREL_TOP + 4.5}
              width={H_BARREL_RIGHT - H_BARREL_LEFT - 6}
              height={5}
              fill="#FFFFFF"
              fillOpacity="0.48"
            />
          </g>

          {/* Barrel finger grip flanges */}
          <rect
            x={H_BARREL_RIGHT}
            y={H_BARREL_TOP - 22}
            width={10}
            height={H_BARREL_HEIGHT + 44}
            rx={4}
            fill="#FFFFFF"
            stroke="#384853"
            strokeWidth="1.35"
          />
          <line
            x1={H_BARREL_RIGHT + 5}
            y1={H_BARREL_TOP - 15}
            x2={H_BARREL_RIGHT + 5}
            y2={H_BARREL_BOTTOM + 15}
            stroke="#D9E3E7"
            strokeWidth="1"
          />

          {/* Graduation ticks & major labels */}
          <g>
            <text
              x={H_SCALE_START_X}
              y={H_BARREL_TOP - 10}
              textAnchor="middle"
              fontFamily="var(--font-dm-mono), monospace"
              fontSize="13.5"
              fontWeight="500"
              fill="#52626E"
              data-syringe-tick-label="true"
            >
              0
            </text>

            {ticks.map((tick) => {
              const x = H_SCALE_START_X + tick.ratio * H_SCALE_SPAN;
              const tickLen =
                tick.kind === "major" ? 18 : tick.kind === "medium" ? 12.5 : 8;
              const strokeColor =
                tick.kind === "major"
                  ? "#0C1A24"
                  : tick.kind === "medium"
                    ? "#384853"
                    : "#52626E";
              const strokeWidth =
                tick.kind === "major" ? 1.4 : tick.kind === "medium" ? 1.15 : 0.95;

              return (
                <g key={tick.unit}>
                  <line
                    x1={x}
                    y1={H_BARREL_TOP}
                    x2={x}
                    y2={H_BARREL_TOP + tickLen}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                  />
                  {tick.label ? (
                    <text
                      x={x}
                      y={H_BARREL_TOP - 10}
                      textAnchor="middle"
                      fontFamily="var(--font-dm-mono), monospace"
                      fontSize="13.5"
                      fontWeight="500"
                      fill="#0C1A24"
                      data-syringe-tick-label="true"
                    >
                      {tick.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>

          {/* Target alignment pointer & callout */}
          <g>
            <line
              x1={hFillX}
              y1={H_BARREL_BOTTOM + 2}
              x2={hFillX}
              y2={H_BARREL_BOTTOM + 18}
              stroke={indicatorColor}
              strokeWidth="1.6"
            />
            <polygon
              points={`${hFillX},${H_BARREL_BOTTOM + 3} ${hFillX - 4.5},${H_BARREL_BOTTOM + 11} ${hFillX + 4.5},${H_BARREL_BOTTOM + 11}`}
              fill={indicatorColor}
            />
            <rect
              x={hPillX}
              y={H_BARREL_BOTTOM + 18}
              width={hPillWidth}
              height={32}
              rx={16}
              fill="#FFFFFF"
              stroke={indicatorColor}
              strokeWidth="1.35"
            />
            <text
              x={hPillX + hPillWidth / 2}
              y={H_BARREL_BOTTOM + 38.5}
              textAnchor="middle"
              fontFamily="var(--font-dm-mono), monospace"
              fontSize="13.5"
              fontWeight="500"
              fill={indicatorColor}
            >
              {state.isOverCapacity
                ? `Over ${state.spec.capacityUnits}u max`
                : `Draw to ${formatUnits(state.requestedUnits)} ${state.requestedUnits === 1 ? "unit" : "units"}`}
            </text>
          </g>
        </svg>

        {/* Mobile (< 640px): Vertical syringe rendered near 1:1 scale so tick labels stay >= 11px */}
        <svg
          viewBox={`0 0 ${V_WIDTH} ${V_HEIGHT}`}
          role="img"
          aria-label={state.accessibleLabel}
          data-syringe-orientation="vertical"
          className="mx-auto block h-auto w-full max-w-[330px] select-none sm:hidden print:hidden"
        >
          <defs>
            <linearGradient id={`v-barrel-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="22%" stopColor="#F8FBFD" stopOpacity="0.88" />
              <stop offset="80%" stopColor="#E9F2F6" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#D6E4EB" stopOpacity="0.92" />
            </linearGradient>

            <linearGradient id={`v-liquid-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={liquidTopColor} stopOpacity="0.9" />
              <stop
                offset="100%"
                stopColor={liquidBottomColor}
                stopOpacity="0.78"
              />
            </linearGradient>

            <linearGradient id={`v-steel-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#9EB0BC" />
              <stop offset="50%" stopColor="#EEF4F7" />
              <stop offset="100%" stopColor="#52626E" />
            </linearGradient>

            <clipPath id={`v-cavity-${uid}`}>
              <rect
                x={V_BARREL_LEFT + 3}
                y={V_BARREL_TOP + 3}
                width={V_BARREL_WIDTH - 6}
                height={V_BARREL_HEIGHT - 6}
                rx="2"
              />
            </clipPath>
          </defs>

          <text
            x={V_WIDTH - 6}
            y={24}
            textAnchor="end"
            fontFamily="var(--font-dm-mono), monospace"
            fontSize="12"
            fontWeight="500"
            letterSpacing="0.06em"
            fill="#52626E"
          >
            UNITS ({state.spec.type})
          </text>

          {/* Vertical needle pointing upward */}
          <polygon
            points={`${V_BARREL_MID_X},16 ${V_BARREL_MID_X + 1.5},24 ${V_BARREL_MID_X + 1.5},49 ${V_BARREL_MID_X - 1.5},49 ${V_BARREL_MID_X - 1.5},20`}
            fill={`url(#v-steel-${uid})`}
            stroke="#52626E"
            strokeWidth="0.6"
          />

          {/* Collar, petrol hub, and barrel shoulder */}
          <path
            d={`M${V_BARREL_MID_X - 5} 49 L${V_BARREL_MID_X - 7} 57 L${V_BARREL_MID_X + 7} 57 L${V_BARREL_MID_X + 5} 49 Z`}
            fill="#E3EDF2"
            stroke="#52626E"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d={`M${V_BARREL_MID_X - 10} 57 L${V_BARREL_MID_X - 12} 65 L${V_BARREL_MID_X + 12} 65 L${V_BARREL_MID_X + 10} 57 Z`}
            fill="#0E5A7A"
            stroke="#0A4361"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d={`M${V_BARREL_MID_X - 14} 65 L${V_BARREL_LEFT + 3} ${V_BARREL_TOP} L${V_BARREL_RIGHT - 3} ${V_BARREL_TOP} L${V_BARREL_MID_X + 14} 65 Z`}
            fill="#EAF2F6"
            stroke="#384853"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Plunger stem and thumb flange extending downward */}
          <g>
            <rect
              x={V_BARREL_MID_X - 6.5}
              y={vRodStartY}
              width={13}
              height={vRodHeight}
              fill="#F2F7F9"
              stroke="#687A86"
              strokeWidth="1.15"
            />
            <line
              x1={V_BARREL_MID_X}
              y1={vRodStartY + 3}
              x2={V_BARREL_MID_X}
              y2={vThumbY - 3}
              stroke="#9FB1BC"
              strokeWidth="1.2"
            />
            <rect
              x={V_BARREL_MID_X - 24}
              y={vThumbY}
              width={48}
              height={9}
              rx={4}
              fill="#FFFFFF"
              stroke="#384853"
              strokeWidth="1.35"
            />
          </g>

          {/* Translucent vertical cylindrical barrel */}
          <rect
            x={V_BARREL_LEFT}
            y={V_BARREL_TOP}
            width={V_BARREL_WIDTH}
            height={V_BARREL_HEIGHT}
            rx={3}
            fill={`url(#v-barrel-${uid})`}
            stroke="#384853"
            strokeWidth="1.35"
          />

          {/* Interior liquid column + leading-edge elastomeric rubber stopper */}
          <g clipPath={`url(#v-cavity-${uid})`}>
            {state.clampedUnits > 0 ? (
              <>
                <rect
                  x={V_BARREL_LEFT + 3}
                  y={V_BARREL_TOP + 3}
                  width={V_BARREL_WIDTH - 6}
                  height={Math.max(0, vFillY - (V_BARREL_TOP + 3))}
                  fill={`url(#v-liquid-${uid})`}
                />
                <line
                  x1={V_BARREL_LEFT + 3}
                  y1={vFillY - 0.5}
                  x2={V_BARREL_RIGHT - 3}
                  y2={vFillY - 0.5}
                  stroke={indicatorColor}
                  strokeWidth="1.7"
                  strokeOpacity="0.9"
                />
              </>
            ) : null}

            <g>
              <rect
                x={V_BARREL_LEFT + 3}
                y={vStopperY}
                width={V_BARREL_WIDTH - 6}
                height={6}
                rx={1.5}
                fill="#1E2E39"
              />
              <rect
                x={V_BARREL_LEFT + 7}
                y={vStopperY + 5.5}
                width={V_BARREL_WIDTH - 14}
                height={9}
                fill="#384853"
              />
              <rect
                x={V_BARREL_LEFT + 3}
                y={vStopperY + 14}
                width={V_BARREL_WIDTH - 6}
                height={6}
                rx={1.5}
                fill="#1E2E39"
              />
            </g>

            {/* Specular highlight along right glass wall */}
            <rect
              x={V_BARREL_RIGHT - 10}
              y={V_BARREL_TOP + 3}
              width={5}
              height={V_BARREL_HEIGHT - 6}
              fill="#FFFFFF"
              fillOpacity="0.45"
            />
          </g>

          {/* Finger grip flanges at base of barrel */}
          <rect
            x={V_BARREL_LEFT - 18}
            y={V_BARREL_BOTTOM}
            width={V_BARREL_WIDTH + 36}
            height={9}
            rx={4}
            fill="#FFFFFF"
            stroke="#384853"
            strokeWidth="1.35"
          />

          {/* Graduation ticks along left wall + high-legibility 14.5px labels */}
          <g>
            <text
              x={V_BARREL_LEFT - 8}
              y={V_SCALE_START_Y}
              textAnchor="end"
              dominantBaseline="central"
              fontFamily="var(--font-dm-mono), monospace"
              fontSize="14.5"
              fontWeight="500"
              fill="#52626E"
              data-syringe-tick-label="true"
            >
              0
            </text>

            {ticks.map((tick) => {
              const y = V_SCALE_START_Y + tick.ratio * V_SCALE_SPAN;
              const tickLen =
                tick.kind === "major" ? 19 : tick.kind === "medium" ? 13 : 8.5;
              const strokeColor =
                tick.kind === "major"
                  ? "#0C1A24"
                  : tick.kind === "medium"
                    ? "#384853"
                    : "#52626E";
              const strokeWidth =
                tick.kind === "major" ? 1.45 : tick.kind === "medium" ? 1.15 : 0.95;

              return (
                <g key={tick.unit}>
                  <line
                    x1={V_BARREL_LEFT}
                    y1={y}
                    x2={V_BARREL_LEFT + tickLen}
                    y2={y}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                  />
                  {tick.label ? (
                    <text
                      x={V_BARREL_LEFT - 8}
                      y={y}
                      textAnchor="end"
                      dominantBaseline="central"
                      fontFamily="var(--font-dm-mono), monospace"
                      fontSize="14.5"
                      fontWeight="500"
                      fill="#0C1A24"
                      data-syringe-tick-label="true"
                    >
                      {tick.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>

          {/* Alignment pointer & callout card on the right of the barrel */}
          <g>
            <polygon
              points={`${V_BARREL_RIGHT + 3},${vFillY} ${V_BARREL_RIGHT + 10},${vFillY - 4.5} ${V_BARREL_RIGHT + 10},${vFillY + 4.5}`}
              fill={indicatorColor}
            />
            <path
              d={`M${V_BARREL_RIGHT + 9} ${vFillY} L${V_BARREL_RIGHT + 16} ${vFillY} L${V_BARREL_RIGHT + 16} ${vCardMidY} L${vCardX} ${vCardMidY}`}
              fill="none"
              stroke={indicatorColor}
              strokeWidth="1.6"
            />
            <rect
              x={vCardX}
              y={vCardY}
              width={vCardWidth}
              height={vCardHeight}
              rx={12}
              fill="#FFFFFF"
              stroke={indicatorColor}
              strokeWidth="1.35"
            />
            <text
              x={vCardX + vCardWidth / 2}
              y={vCardY + 21}
              textAnchor="middle"
              fontFamily="var(--font-dm-mono), monospace"
              fontSize="14"
              fontWeight="500"
              fill={indicatorColor}
            >
              {state.isOverCapacity
                ? `Over ${state.spec.capacityUnits}u`
                : `Draw ${formatUnits(state.requestedUnits)} u`}
            </text>
            <text
              x={vCardX + vCardWidth / 2}
              y={vCardY + 39}
              textAnchor="middle"
              fontFamily="var(--font-dm-mono), monospace"
              fontSize="12.5"
              fontWeight="400"
              fill="#52626E"
            >
              {state.isOverCapacity
                ? `Needs > 1 draw`
                : formatMl(state.volumeMl)}
            </text>
          </g>
        </svg>
      </div>

      {showCaption ? (
        <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-eyebrow">
          <span>
            Align the leading edge (top ring) of the rubber stopper with the{" "}
            <strong className="font-mono font-medium text-ink">
              {formatUnits(state.clampedUnits)}
            </strong>{" "}
            unit mark.
          </span>

          {showWarnings && state.isOverCapacity ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-status-restricted-fg">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Exceeds {state.spec.type} capacity ({state.spec.capacityUnits}{" "}
              units). Use a larger syringe or higher concentration.
            </span>
          ) : showWarnings && state.isLowVolume ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-status-research-fg">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Under 2 units: very small volumes are difficult to measure
              accurately.
            </span>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
