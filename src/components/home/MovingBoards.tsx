"use client";

import Link from "@/components/Link";
import { planClick, track as send, usePlan } from "@/components/plans/plan-adapter";
import { useSoftRegion } from "@/components/RegionSuggest";
import { type MovingBoard, type MovingRow } from "@/lib/home-moving";
import { thumb } from "@/lib/images";
import { PLAN_SITE } from "@/lib/plan-config";
import { has } from "@/lib/plans";
import { REGIONS, X_DEFAULT_REGION, type Region } from "@/lib/regions";
import { useMovingStage, useSwipe } from "./use-moving-stage";

// The boards lie on one stage that stands still while the page scrolls by; one fades into the next where it is, slowly, and a fast
// scroll plays them quicker but skips none (use-moving-stage.ts; owner, 2026-12-29 and 31). The visitor's tap, key or sideways swipe picks a board. Under reduced
// motion, or where the stage does not fit the window, they are plain tabs. Every row is a real link in the server's HTML, and a plain click
// opens the quick view where the product has one.
function Row({ row, n, faded, region }: { row: MovingRow; n: number; faded: boolean; region: Region }) {
  const img = row.img ? thumb(row.img, 400) : null;
  return (
    <li style={{ "--i": n } as React.CSSProperties} className={faded ? "mv-item is-faded" : "mv-item"} aria-hidden={faded || undefined}>
      <Link href={`/${region}/p/${row.slug}`} prefetch={false} tabIndex={faded ? -1 : undefined} data-qv={row.slug} data-qv-region={region} data-qv-name={row.title} data-qv-img={img ?? undefined}>
        <span className="mv-pic">
          {img && <img src={img} alt={row.title} width={200} height={200} loading="lazy" decoding="async" />}
          <span className="mv-badge" data-tone={row.tone}>
            {row.badge}
          </span>
        </span>
        <span className="mv-price">{row.price}</span>
        <span className="mv-name">{row.title}</span>
        {row.sub && <span className="mv-sub">{row.sub}</span>}
      </Link>
    </li>
  );
}

/** `region` on a region's home; without it (the landing page) the visitor's suggested or picked one. */
export function MovingBoards({ byRegion, region: fixed }: { byRegion: Partial<Record<Region, MovingBoard[]>>; region?: Region }) {
  const soft = useSoftRegion();
  const wanted = fixed ?? soft;
  const region = byRegion[wanted]?.length ? wanted : (fixed ?? X_DEFAULT_REGION);
  const { level } = usePlan();
  const boards = byRegion[region] ?? [];
  const place = REGIONS[region].inName;
  const count = boards.length;
  const { at, go, pin, stage, tabs } = useMovingStage(count, region);
  const swipe = useSwipe((by) => boards[at + by] && choose(at + by));
  if (!count) return null;
  function choose(i: number, focus = false) {
    send("home_moving", { k: `tab:${boards[i].id}` });
    go(i);
    if (focus) (tabs.current?.children[i] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }
  function onKey(e: React.KeyboardEvent) {
    const to = e.key === "ArrowRight" ? (at + 1) % count : e.key === "ArrowLeft" ? (at + count - 1) % count : e.key === "Home" ? 0 : e.key === "End" ? count - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    choose(to, true);
  }
  const member = has(level, "gold");
  const locked = !member && boards.some((b) => b.free != null);

  return (
    <section className="mv" aria-labelledby="mv-h" data-home-moving="">
      <div ref={pin} className="mv-pin" style={{ "--n": count } as React.CSSProperties}>
        <div ref={stage} className="mv-stage">
          <div className="mv-head">
            <h2 id="mv-h">See what&apos;s moving before you buy</h2>
            <p>From today&apos;s store prices in {place}</p>
          </div>
          <div ref={tabs} className="mv-tabs" role="tablist" aria-label="What's moving" onKeyDown={onKey}>
            {boards.map((b, i) => (
              <button key={b.id} type="button" role="tab" id={`mv-t-${b.id}`} aria-controls={`mv-p-${b.id}`} aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => choose(i)}>
                {b.label}
              </button>
            ))}
          </div>
          <div className="mv-boards" {...swipe}>
            {boards.map((b, i) => {
              return (
                <div
                  key={b.id}
                  role="tabpanel"
                  id={`mv-p-${b.id}`}
                  aria-labelledby={`mv-t-${b.id}`}
                  className="mv-board"
                  data-on={i === at || undefined}
                  data-past={i < at || undefined}
                >
                  <div className="mv-top">
                    <span className="mv-count" aria-hidden="true">
                      {i + 1} / {count}
                    </span>
                    <h3>{b.label}</h3>
                    <p>{b.line}</p>
                    <Link href={b.all.href} prefetch={false} className="mv-all">
                      {b.all.text} <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                  <ul role="list" className="mv-row">
                    {b.rows.map((r, n) => (
                      <Row key={r.slug} row={r} n={n} region={region} faded={!member && b.free != null && n >= b.free} />
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mv-run" aria-hidden="true" />
      </div>
      <p className="mv-foot">
        {locked && (
          <a
            href={PLAN_SITE.plansHref}
            onClick={() => {
              planClick("nav:home");
              send("premium_locked_click", { feature: `home-${boards[at]?.id}` });
            }}
          >
            Full lists with Premium
          </a>
        )}
        <Link href={`/${region}/sealed`} prefetch={false}>
          All sealed Magic
        </Link>
      </p>
    </section>
  );
}
