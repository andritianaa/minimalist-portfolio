"use client";

import { useMemo, useState, type PointerEvent } from "react";

import { grouped, sum, totalOf, type Calendar } from "@/lib/counts";
import type { Lang } from "@/lib/languages";
import { track } from "@/lib/track";
import { heights, ridgePath } from "@/lib/ridge";
import type { Labels } from "@/lib/site";

const WIDTH = 1000;
const RISE = 230;
const STEP = 34;

type Props = { calendar: Calendar; lang: Lang; t: Labels; caption: string };

// Le relief de la page : une crête par année, de la plus ancienne au fond à la
// plus récente devant. On choisit une année, on glisse, on lit chaque jour.
export function Landscape({ calendar, lang, t, caption }: Props) {
  const years = useMemo(() => Object.keys(calendar).sort().slice(-7), [calendar]);
  const [year, setYear] = useState<string | null>(null);
  const [day, setDay] = useState<number | null>(null);

  const ridges = useMemo(() => {
    const values = years.map((y) => heights(calendar[y]));
    const peak = Math.max(1, ...values.flat());
    return values.map((v) => ridgePath(v, peak, WIDTH, RISE));
  }, [calendar, years]);

  const height = RISE + STEP * (years.length - 1);
  const read = year ?? years[years.length - 1];
  const days = calendar[read];

  function choose(next: string | null) {
    setYear(next);
    if (next) track("year", next);
  }

  function scrub(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = Math.round(((event.clientX - box.left) / box.width) * 364);
    setDay(Math.min(days.length - 1, Math.max(0, at)));
  }

  const count =
    day !== null ? days[day] : year ? sum(calendar[year]) : totalOf(calendar);
  const when =
    day !== null
      ? new Date(Date.UTC(Number(read), 0, day + 1)).toLocaleDateString(
          lang === "en" ? "en-GB" : `${lang}-u-nu-latn`,
          { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" },
        )
      : null;

  return (
    <figure className="land">
      <svg
        className="land-view"
        viewBox={`0 0 ${WIDTH} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={caption}
        onPointerMove={scrub}
        onPointerDown={scrub}
        onPointerLeave={() => setDay(null)}
      >
        {ridges.map((d, i) => (
          <g key={years[i]} transform={`translate(0 ${i * STEP})`}>
            <g
              className="ridge"
              data-tone={6 - (years.length - 1 - i)}
              data-on={years[i] === year || undefined}
              style={{ animationDelay: `${i * 90}ms` }}
            >
              <path d={d} />
              <rect y={RISE - 0.5} width={WIDTH} height={height} />
            </g>
          </g>
        ))}
        {day !== null && (
          <line className="land-mark" x1={(day / 364) * WIDTH} x2={(day / 364) * WIDTH} y1="0" y2={height} />
        )}
      </svg>
      <figcaption className="land-foot">
        <p className="land-read" aria-live="off">
          <strong>{grouped(count, lang)}</strong>{" "}
          {when ? `${t.contributions} ${t.contributionsOn} ${when}` : t.contributions}
        </p>
        <p className="land-note">{caption}</p>
        <div className="land-years" role="group" aria-label={t.pickYear}>
          <button type="button" aria-pressed={year === null} onClick={() => choose(null)}>
            {t.allYears.replace("{first}", years[0] ?? "")}
          </button>
          {years.map((y) => (
            <button key={y} type="button" aria-pressed={year === y} onClick={() => choose(y)}>
              {y}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
