"use client";

import { useId, useState, type KeyboardEvent } from "react";
import {
  Droplets,
  Hexagon,
  Leaf,
  Link2,
  Pill,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

type TabKey = "chain" | "lock" | "meet";

interface ChainExample {
  name: string;
  length: number;
  sequence: string;
  note: string;
}

const CHAIN_EXAMPLES: readonly ChainExample[] = [
  {
    name: "Glutathione",
    length: 3,
    sequence: "ECG",
    note: "Made by your body. Three amino acids linked together.",
  },
  {
    name: "Oxytocin",
    length: 9,
    sequence: "CYIQNCPLG",
    note: "A peptide hormone built from nine amino acids.",
  },
  {
    name: "Semaglutide",
    length: 31,
    sequence: "HAEGTFTSDVSSYLEGQAAKEFIAWLVRGRG",
    note: "An approved prescription medicine built on a 31-unit backbone.",
  },
  {
    name: "Insulin",
    length: 51,
    sequence: "",
    note: "A hormone with 51 units across two linked chains, right at the edge of protein territory.",
  },
];

const CHAIN_CLASSES: ReadonlyArray<{
  min: number;
  max: number;
  label: string;
  description: string;
}> = [
  {
    min: 2,
    max: 2,
    label: "Dipeptide",
    description: "Two amino acids joined by a single peptide bond.",
  },
  {
    min: 3,
    max: 3,
    label: "Tripeptide",
    description: "Three amino acids. Glutathione is one your body makes.",
  },
  {
    min: 4,
    max: 20,
    label: "Oligopeptide",
    description:
      "A short chain of 4 to 20 units. Many endogenous hormones live in this range.",
  },
  {
    min: 21,
    max: 50,
    label: "Polypeptide",
    description:
      "A longer chain of 21 to 50 units. Several approved peptide medicines sit here.",
  },
  {
    min: 51,
    max: 100,
    label: "Protein territory",
    description:
      "Past roughly 50 units, chains are usually called proteins and fold into larger 3D structures.",
  },
];

const NODE_PALETTE = [
  { fill: "#5E9FCB", stroke: "#0E5A7A" },
  { fill: "#1FA59C", stroke: "#0D6B64" },
  { fill: "#4FB38D", stroke: "#1E6F52" },
  { fill: "#E5B454", stroke: "#7C5A06" },
  { fill: "#D98A7E", stroke: "#8F3B31" },
] as const;

const TABS: ReadonlyArray<{
  key: TabKey;
  label: string;
  Icon: typeof Link2;
}> = [
  { key: "chain", label: "Build a chain", Icon: Link2 },
  { key: "lock", label: "Lock and key", Icon: Hexagon },
  { key: "meet", label: "Where you meet them", Icon: Leaf },
];

function computeChainPoints(count: number) {
  const rows = Math.ceil(count / 16);
  const perRow = Math.ceil(count / rows);
  const spacing = perRow > 1 ? Math.min(54, 548 / (perRow - 1)) : 0;
  const radius = Math.min(18, Math.max(8.5, spacing * 0.35));
  const rowGap = rows > 1 ? Math.min(54, 168 / (rows - 1)) : 0;
  const y0 = 115 - ((rows - 1) * rowGap) / 2;
  const amp = rows === 1 ? (perRow <= 12 ? 24 : 14) : 6;

  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / perRow);
    const colIndex = i % perRow;
    const col = row % 2 === 1 ? perRow - 1 - colIndex : colIndex;
    const x = 320 - (spacing * (perRow - 1)) / 2 + col * spacing;
    const y = y0 + row * rowGap + Math.sin(col * (rows === 1 ? 0.9 : 0.8) + row) * amp;
    points.push({ x, y });
  }

  return { points, radius };
}

export interface ChainBuilderProps {
  className?: string;
}

/**
 * Interactive "From chain to cell" explainer rebuilt from V3 as a client island.
 * Keeps the pedagogical chain builder and receptor docking diagram; drops decorative
 * sparkles, helix ribbons, and floating beads per D11.
 */
export function ChainBuilder({ className }: ChainBuilderProps) {
  const baseId = useId();
  const [activeTab, setActiveTab] = useState<TabKey>("chain");
  const [length, setLength] = useState<number>(9);
  const [selectedExample, setSelectedExample] = useState<string | null>(
    "Oxytocin",
  );
  const [docked, setDocked] = useState<boolean>(false);

  const activeExample =
    CHAIN_EXAMPLES.find((ex) => ex.name === selectedExample) ?? null;
  const classification =
    CHAIN_CLASSES.find((cls) => length >= cls.min && length <= cls.max) ??
    CHAIN_CLASSES[CHAIN_CLASSES.length - 1];

  const { points, radius } = computeChainPoints(length);
  const sequence =
    activeExample && activeExample.sequence.length === length
      ? activeExample.sequence
      : "";
  const rangeProgress = `${((length - 2) / 58) * 100}%`;

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, idx: number) {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (event.key === "ArrowLeft")
      nextIdx = (idx + TABS.length - 1) % TABS.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      const nextKey = TABS[nextIdx].key;
      setActiveTab(nextKey);
      const nextButton = document.getElementById(`${baseId}-tab-${nextKey}`);
      nextButton?.focus();
    }
  }

  return (
    <div
      className={cn(
        "rounded-[28px] border border-[#D0DADF] bg-[#DCE5EA] p-1.5 shadow-[0_24px_48px_-28px_rgba(14,90,122,0.22)]",
        className,
      )}
    >
      <div className="overflow-hidden rounded-[22px] bg-card">
        {/* Tab bar */}
        <div
          role="tablist"
          aria-label="Peptide basics explainer"
          className="flex overflow-x-auto border-b border-[#DCE5EA] bg-[#EAF2F6] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TABS.map(({ key, label, Icon }, idx) => {
            const isSelected = activeTab === key;
            return (
              <button
                key={key}
                id={`${baseId}-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`${baseId}-panel-${key}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(event) => handleTabKeyDown(event, idx)}
                className={cn(
                  "flex flex-1 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap px-5 py-4 text-[15px] font-medium transition-colors",
                  isSelected
                    ? "bg-card text-primary-hover"
                    : "text-eyebrow hover:text-ink",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Panels */}
        <div className="bg-[radial-gradient(70%_60%_at_50%_0%,#EDF5F9_0%,#FFFFFF_72%)] p-5 sm:p-8 lg:p-10">
          {/* Tab 1: Build a chain */}
          <div
            id={`${baseId}-panel-chain`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-chain`}
            hidden={activeTab !== "chain"}
          >
            <div className="grid grid-cols-1 items-center gap-7 lg:grid-cols-[1.28fr_1fr] lg:gap-10">
              <div>
                <div
                  className="rounded-[18px] border border-[#DFE8ED] p-2.5"
                  style={{
                    backgroundColor: "#FAFCFD",
                    backgroundImage:
                      "radial-gradient(circle, #D6E1E7 1px, transparent 1.5px)",
                    backgroundSize: "22px 22px",
                  }}
                >
                  <svg
                    viewBox="0 0 640 230"
                    role="img"
                    aria-label={`Diagram of a ${length}-amino-acid ${classification.label.toLowerCase()} connected by ${length - 1} peptide bonds`}
                    className="h-auto w-full"
                  >
                    {/* Peptide bonds */}
                    <g
                      stroke="#5E9FCB"
                      strokeWidth={Math.max(2.6, radius * 0.28)}
                      strokeLinecap="round"
                    >
                      {points.slice(0, -1).map((pt, idx) => {
                        const next = points[idx + 1];
                        return (
                          <line
                            key={idx}
                            x1={pt.x.toFixed(1)}
                            y1={pt.y.toFixed(1)}
                            x2={next.x.toFixed(1)}
                            y2={next.y.toFixed(1)}
                          />
                        );
                      })}
                    </g>

                    {/* Amino acid residues */}
                    {points.map((pt, idx) => {
                      const tone = NODE_PALETTE[idx % NODE_PALETTE.length];
                      const residueCode = sequence ? sequence.charAt(idx) : "";
                      return (
                        <g key={idx}>
                          <circle
                            cx={pt.x.toFixed(1)}
                            cy={pt.y.toFixed(1)}
                            r={radius.toFixed(1)}
                            fill={tone.fill}
                            stroke="#FFFFFF"
                            strokeWidth="1.6"
                          />
                          {residueCode && radius >= 11 ? (
                            <text
                              x={pt.x.toFixed(1)}
                              y={(pt.y + 4).toFixed(1)}
                              textAnchor="middle"
                              fontFamily="var(--font-dm-mono), monospace"
                              fontSize={radius > 14 ? 12.5 : 10}
                              fontWeight="500"
                              fill="#0C1A24"
                            >
                              {residueCode}
                            </text>
                          ) : null}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="mt-3.5 flex flex-wrap gap-5 text-[13.5px] text-eyebrow">
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-block h-3.5 w-3.5 rounded-full bg-[#5E9FCB]"
                    />
                    Amino acid residue
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-block h-[4px] w-5 rounded-full bg-[#5E9FCB]"
                    />
                    Peptide bond
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <label
                    htmlFor={`${baseId}-slider`}
                    className="eyebrow text-eyebrow"
                  >
                    Chain length
                  </label>
                  <output
                    htmlFor={`${baseId}-slider`}
                    className="font-mono text-[14.5px] font-medium text-ink tabular-nums"
                  >
                    {length} amino acids
                  </output>
                </div>

                <input
                  id={`${baseId}-slider`}
                  type="range"
                  min={2}
                  max={60}
                  value={length}
                  onChange={(event) => {
                    setLength(Number(event.target.value));
                    setSelectedExample(null);
                  }}
                  style={
                    {
                      "--range-progress": rangeProgress,
                    } as React.CSSProperties
                  }
                  className="v3-range mt-2"
                />

                <p className="mt-5 font-serif text-[34px] sm:text-[42px] font-normal leading-[1.05] tracking-[-0.03em] text-ink">
                  {classification.label}
                </p>

                <p className="mt-2.5 min-h-[3.1em] text-[15.5px] leading-[1.55] text-body">
                  {activeExample ? activeExample.note : classification.description}
                </p>

                <p className="mt-2 font-mono text-[13px] font-medium text-primary-hover tabular-nums">
                  {length - 1} peptide{" "}
                  {length - 1 === 1 ? "bond holds" : "bonds hold"} the chain
                  together
                </p>

                <div className="mt-5">
                  <p className="eyebrow">Real examples</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {CHAIN_EXAMPLES.map((example) => {
                      const isPressed = selectedExample === example.name;
                      return (
                        <button
                          key={example.name}
                          type="button"
                          aria-pressed={isPressed}
                          onClick={() => {
                            setLength(example.length);
                            setSelectedExample(example.name);
                          }}
                          className="pill"
                        >
                          <span>{example.name}</span>
                          <span className="font-mono text-[12px]">
                            {example.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="mt-4 text-[13px] leading-[1.5] text-eyebrow">
                  Simplified model. Textbooks draw the peptide-to-protein line
                  at roughly 50 amino acids, though cut-offs vary by source.
                </p>
              </div>
            </div>
          </div>

          {/* Tab 2: Lock and key */}
          <div
            id={`${baseId}-panel-lock`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-lock`}
            hidden={activeTab !== "lock"}
          >
            <div
              className={cn(
                "grid grid-cols-1 items-center gap-7 lg:grid-cols-[1.28fr_1fr] lg:gap-10",
                docked && "chain-lock-docked",
              )}
            >
              <button
                type="button"
                onClick={() => setDocked((prev) => !prev)}
                aria-label={
                  docked
                    ? "Reset peptide docking diagram"
                    : "Dock peptide into cell surface receptor"
                }
                className="block w-full cursor-pointer overflow-hidden rounded-[18px] border border-[#DFE8ED] bg-gradient-to-b from-[#FAFCFD] to-[#EEF7FC] p-0 text-left"
              >
                <svg
                  viewBox="0 0 640 336"
                  role="img"
                  aria-label="Diagram of a peptide chain binding to a cell-surface receptor and triggering an intracellular signal"
                  className="h-auto w-full"
                >
                  <defs>
                    <pattern
                      id={`${baseId}-bilayer`}
                      width="24"
                      height="52"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M9.5 15v22M14.5 15v22"
                        stroke="#B8E0DB"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <circle cx="12" cy="9" r="6" fill="#7AC8BE" />
                      <circle cx="12" cy="43" r="6" fill="#7AC8BE" />
                    </pattern>
                    <linearGradient
                      id={`${baseId}-receptor`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#9BC5E2" />
                      <stop offset="100%" stopColor="#0E5A7A" />
                    </linearGradient>
                  </defs>

                  {/* Extracellular / intracellular labels */}
                  <text
                    x="18"
                    y="26"
                    fontFamily="var(--font-dm-mono), monospace"
                    fontSize="11"
                    letterSpacing="0.09em"
                    fill="#52626E"
                  >
                    OUTSIDE CELL
                  </text>
                  <text
                    x="18"
                    y="320"
                    fontFamily="var(--font-dm-mono), monospace"
                    fontSize="11"
                    letterSpacing="0.09em"
                    fill="#52626E"
                  >
                    INSIDE CELL
                  </text>

                  {/* Lipid bilayer membrane & cytoplasm tint */}
                  <rect
                    x="0"
                    y="196"
                    width="640"
                    height="52"
                    fill={`url(#${baseId}-bilayer)`}
                  />
                  <rect
                    x="0"
                    y="248"
                    width="640"
                    height="88"
                    fill="#E6F2F8"
                    opacity="0.72"
                  />

                  {/* Transmembrane receptor pocket */}
                  <g
                    fill={`url(#${baseId}-receptor)`}
                    stroke="#0E5A7A"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  >
                    <path d="M250 274V160L234 106L258 98L292 146V274Z" />
                    <path d="M390 274V160L406 106L382 98L348 146V274Z" />
                  </g>

                  {/* Clean geometric intracellular signal arrows (no decorative sparkles) */}
                  <g
                    className="chain-lock-signal"
                    stroke="#0E5A7A"
                    fill="none"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M320 282v34M312 308l8 8 8-8" />
                    <path d="M276 282l-28 28M248 298v12h12" stroke="#1FA59C" />
                    <path d="M364 282l28 28M392 298v12h-12" stroke="#1FA59C" />
                  </g>

                  {/* Peptide ligand */}
                  <g className="chain-lock-pep">
                    <path
                      d="M-24 -10 L-12 2 L0 6 L12 2 L24 -10"
                      fill="none"
                      stroke="#0D6B64"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx="-24" cy="-10" r="7.5" fill="#1FA59C" stroke="#FFFFFF" strokeWidth="1.4" />
                    <circle cx="-12" cy="2" r="7.5" fill="#E5B454" stroke="#FFFFFF" strokeWidth="1.4" />
                    <circle cx="0" cy="6" r="7.5" fill="#1FA59C" stroke="#FFFFFF" strokeWidth="1.4" />
                    <circle cx="12" cy="2" r="7.5" fill="#5E9FCB" stroke="#FFFFFF" strokeWidth="1.4" />
                    <circle cx="24" cy="-10" r="7.5" fill="#4FB38D" stroke="#FFFFFF" strokeWidth="1.4" />
                    <circle
                      cx="0"
                      cy="-34"
                      r="13"
                      fill="#FFFFFF"
                      stroke="#0E5A7A"
                      strokeWidth="1.5"
                    />
                    <text
                      x="0"
                      y="-29"
                      textAnchor="middle"
                      fontFamily="var(--font-dm-mono), monospace"
                      fontSize="13"
                      fontWeight="500"
                      fill="#0A4361"
                    >
                      1
                    </text>
                  </g>

                  {/* Step callout markers */}
                  <circle
                    cx="214"
                    cy="84"
                    r="13"
                    fill="#FFFFFF"
                    stroke="#0E5A7A"
                    strokeWidth="1.5"
                  />
                  <text
                    x="214"
                    y="89"
                    textAnchor="middle"
                    fontFamily="var(--font-dm-mono), monospace"
                    fontSize="13"
                    fontWeight="500"
                    fill="#0A4361"
                  >
                    2
                  </text>

                  <circle
                    cx="434"
                    cy="308"
                    r="13"
                    fill="#FFFFFF"
                    stroke="#0E5A7A"
                    strokeWidth="1.5"
                  />
                  <text
                    x="434"
                    y="313"
                    textAnchor="middle"
                    fontFamily="var(--font-dm-mono), monospace"
                    fontSize="13"
                    fontWeight="500"
                    fill="#0A4361"
                  >
                    3
                  </text>
                </svg>
              </button>

              <div>
                <ol className="space-y-4">
                  <li className="grid grid-cols-[32px_minmax(0,1fr)] items-start gap-3.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-primary bg-card font-mono text-[13px] font-medium text-primary-hover">
                      1
                    </span>
                    <div>
                      <p className="font-semibold text-ink text-[15.5px]">
                        A peptide carries a message.
                      </p>
                      <p className="mt-0.5 text-[14.5px] text-body">
                        It circulates through blood or tissue fluid, acting like
                        a shaped key looking for a matching lock.
                      </p>
                    </div>
                  </li>

                  <li className="grid grid-cols-[32px_minmax(0,1fr)] items-start gap-3.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-primary bg-card font-mono text-[13px] font-medium text-primary-hover">
                      2
                    </span>
                    <div>
                      <p className="font-semibold text-ink text-[15.5px]">
                        It binds a specific receptor.
                      </p>
                      <p className="mt-0.5 text-[14.5px] text-body">
                        Receptors sit on the cell membrane and only respond to
                        molecules that match their binding pocket.
                      </p>
                    </div>
                  </li>

                  <li className="grid grid-cols-[32px_minmax(0,1fr)] items-start gap-3.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-primary bg-card font-mono text-[13px] font-medium text-primary-hover">
                      3
                    </span>
                    <div>
                      <p className="font-semibold text-ink text-[15.5px]">
                        The cell receives the signal.
                      </p>
                      <p className="mt-0.5 text-[14.5px] text-body">
                        Different peptide, different receptor, different
                        cellular response. That selectivity drives both intended
                        effects and side effects.
                      </p>
                    </div>
                  </li>
                </ol>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDocked((prev) => !prev)}
                    className="btn btn-dark btn-sm"
                  >
                    {docked ? (
                      <>
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Reset diagram
                      </>
                    ) : (
                      "Dock the peptide"
                    )}
                  </button>
                  <span className="text-[13px] text-eyebrow">
                    Simplified diagram, not to scale.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Tab 3: Where you meet them */}
          <div
            id={`${baseId}-panel-meet`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-meet`}
            hidden={activeTab !== "meet"}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <article className="flex flex-col justify-between rounded-[18px] border border-border bg-paper-2 p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-status-approved-fg">
                      01 · Biology
                    </span>
                    <Leaf
                      className="h-5 w-5 text-status-approved-fg"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-3 font-serif text-[21px] font-normal leading-[1.2] text-ink">
                    In food and your body
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                    Your body produces peptide hormones such as insulin and
                    oxytocin every day. Normal digestion also breaks dietary
                    proteins like collagen into short peptide fragments.
                  </p>
                </div>
                <p className="mt-4 border-t border-border-subtle pt-3 font-mono text-[12px] text-eyebrow">
                  Everyday biology & nutrition
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-[18px] border border-border bg-paper-2 p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-teal-text">
                      02 · Topicals
                    </span>
                    <Droplets
                      className="h-5 w-5 text-teal-text"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-3 font-serif text-[21px] font-normal leading-[1.2] text-ink">
                    On skincare labels
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                    Copper peptides and signal peptides appear in creams and
                    serums. Human evidence behind topical cosmetic claims ranges
                    from modest to thin.
                  </p>
                </div>
                <p className="mt-4 border-t border-border-subtle pt-3 font-mono text-[12px] text-eyebrow">
                  Topical cosmetic ingredients
                </p>
              </article>

              <article className="flex flex-col justify-between rounded-[18px] border border-border bg-paper-2 p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow text-primary">
                      03 · Clinical
                    </span>
                    <Pill
                      className="h-5 w-5 text-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-3 font-serif text-[21px] font-normal leading-[1.2] text-ink">
                    As approved medicines
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.55] text-body">
                    Dozens of peptide drugs have cleared large clinical trials
                    and are prescribed by clinicians for defined conditions such
                    as diabetes, obesity, or hormone deficiency.
                  </p>
                </div>
                <p className="mt-4 border-t border-border-subtle pt-3 font-mono text-[12px] text-eyebrow">
                  Prescription clinical therapies
                </p>
              </article>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
