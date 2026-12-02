"use client";

import { useState } from "react";
import { SyringeVisual } from "@/components/site/syringe-visual";
import { SYRINGE_SPECS, type SyringeType } from "@/lib/calc/syringe";

const TYPES: readonly SyringeType[] = ["U-100", "U-50", "U-30"];

export function SyringeInteractiveDemo() {
  const [syringeType, setSyringeType] = useState<SyringeType>("U-100");
  const [units, setUnits] = useState<number>(25);

  const spec = SYRINGE_SPECS[syringeType];
  const sliderMax = spec.capacityUnits + 10;
  const progress = `${Math.min(100, (units / sliderMax) * 100)}%`;

  return (
    <div className="space-y-4">
      <div className="card-surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div role="group" aria-label="Choose syringe barrel size" className="flex flex-wrap gap-2">
          {TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={syringeType === type}
              onClick={() => {
                setSyringeType(type);
                setUnits((prev) =>
                  Math.min(prev, SYRINGE_SPECS[type].capacityUnits),
                );
              }}
              className="pill"
            >
              {SYRINGE_SPECS[type].label}
            </button>
          ))}
        </div>

        <div className="w-full sm:max-w-[260px]">
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="preview-syringe-units"
              className="eyebrow text-eyebrow"
            >
              Fill level
            </label>
            <output
              htmlFor="preview-syringe-units"
              className="font-mono text-[13.5px] font-medium text-ink tabular-nums"
            >
              {units} units
            </output>
          </div>
          <input
            id="preview-syringe-units"
            type="range"
            min={0}
            max={sliderMax}
            step={0.5}
            value={units}
            onChange={(event) => setUnits(Number(event.target.value))}
            style={{ "--range-progress": progress } as React.CSSProperties}
            className="v3-range mt-1"
          />
        </div>
      </div>

      <SyringeVisual syringeType={syringeType} units={units} />
    </div>
  );
}
