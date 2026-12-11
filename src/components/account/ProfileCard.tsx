"use client";

import { useEffect, useRef, useState } from "react";
import { PREMIUM_SERVICE, untilLine, type StoredPremium } from "@/lib/premium-member";
import { AVATAR_ART, AVATAR_PRESETS, Avatar, writeAvatarCache, type AvatarPick } from "./avatars";
import { COLLECTOR_STYLES, COVER_IDS, FAV_GAMES, PROFILE_COVERS, UPLOAD_PX, coverCss, gameLabel, profileCompleteness, styleLabel } from "@/lib/profile-extras";

// THE PROFILE (owner, 2026-11-30: "the profile needs to be an actual profile"). The top of /account once signed in, the same file
// on every card site of the shared account: the member's picture and community name, when they joined, their badges and what they
// have done for the community, and an "Edit profile" panel for the name and the picture. Everything is kept by the shared account
// (RiftCompare /api/community/me, /handle, /avatar) so it is the same profile on every site. It opens only when the member presses
// Edit: nothing opens by itself.
// 2026-12-11 (owner: "make accounts and profiles more appealing … like the option to choose a photo"): their own photo (cropped and
// shrunk here in the browser, shown only to them), a cover, their favourite game and what kind of collector they are, and a bar that
// says how complete the profile is and what to add next (lib/profile-extras.ts, /api/community/profile).

export type ProfileData = {
  handle: string | null;
  photo: string | null;
  avatarPick: AvatarPick;
  memberSince: string | null;
  activeDays: number;
  kinds: Record<string, number>;
  totalPoints: number;
  monthPoints: number;
  dailyCap: number;
  upload: string | null;
  cover: string | null;
  game: string | null;
  style: string | null;
};

/** The member's photo, cropped to a centred square of UPLOAD_PX and encoded small (WebP, else JPEG), all in this browser. */
async function shrinkPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Use a JPG, PNG or WebP photo.");
  if (file.size > 20_000_000) throw new Error("That photo is too big. Try another one.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("That photo couldn't be read. Try another one."));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("That photo couldn't be read. Try another one.");
    const c = document.createElement("canvas");
    c.width = c.height = UPLOAD_PX;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("This browser can't resize photos.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, UPLOAD_PX, UPLOAD_PX);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, UPLOAD_PX, UPLOAD_PX);
    try {
      const webp = c.toDataURL("image/webp", 0.82);
      return webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/jpeg", 0.85);
    } catch {
      // A drawing the browser won't let a canvas export (an SVG with embedded content): say so in our words, not the browser's.
      throw new Error("That photo couldn't be read. Try another one.");
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** What the header shows: an uploaded photo is cached as a plain photo, so the header needs nothing new. */
const headerPic = (d: ProfileData) => (d.avatarPick === "upload" && d.upload ? { pick: "photo" as const, photo: d.upload } : { pick: d.avatarPick, photo: d.photo });

async function post(path: string, body: Record<string, unknown>) {
  const r = await fetch(`${PREMIUM_SERVICE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, j: (await r.json().catch(() => ({}))) as Record<string, unknown> };
}

const sinceLine = (iso: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-AU", { month: "long", year: "numeric" });
};

type Badge = { key: string; label: string; how: string; got: boolean };

/** Earned from what the account has done; the ones not earned yet show greyed with how to earn them. */
export function badgesFor(p: ProfileData, premium: boolean): Badge[] {
  const k = (x: string) => p.kinds[x] ?? 0;
  const joined = p.memberSince ? new Date(p.memberSince).getTime() : NaN;
  return [
    { key: "complete", label: "Profile complete", how: "Fill in every part of your profile", got: completeness(p).done === completeness(p).total },
    { key: "founder", label: "Founding member", how: "Joined before 2027", got: joined < Date.UTC(2027, 0, 1) },
    { key: "hunter", label: "Deal hunter", how: "Vote on 10 deals", got: k("hot") + k("cold") >= 10 },
    { key: "watchdog", label: "Watchdog", how: "Flag 5 deals that sold out", got: k("flag") >= 5 },
    { key: "puller", label: "Pull logger", how: "Log what you pulled", got: k("pull") >= 1 },
    { key: "regular", label: "Regular", how: "Visit on 7 different days", got: p.activeDays >= 7 },
    { key: "premium", label: "Premium", how: "Become a Premium member", got: premium },
  ];
}

const completeness = (p: ProfileData) =>
  profileCompleteness({ handle: p.handle, hasPicture: !!p.avatarPick || !!p.photo, profileCover: p.cover, favGame: p.game, collectorStyle: p.style });

const chipBtn = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? "border-brand bg-brand-soft text-brand-strong" : "border-line text-muted hover:border-ink/30 hover:text-ink"}`;

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-raised px-3 py-2.5 text-center">
      <div className="font-display text-lg font-bold tabular-nums leading-tight sm:text-xl">{value}</div>
      <div className="text-[10px] font-semibold uppercase leading-tight tracking-wide text-muted sm:text-[11px]">{label}</div>
    </div>
  );
}

export function ProfileCard({ info, onProfile, editSignal = 0 }: { info: StoredPremium; onProfile?: (p: ProfileData) => void; editSignal?: number }) {
  const member = info.premium;
  const [p, setP] = useState<ProfileData | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pick, setPick] = useState<AvatarPick>(null);
  const [upload, setUpload] = useState<string | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [game, setGame] = useState<string | null>(null);
  const [style, setStyle] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    post("/api/community/me", { token: info.t })
      .then(({ ok, j }) => {
        if (!ok || !j.ok) return setFailed(true);
        const d: ProfileData = {
          handle: typeof j.handle === "string" ? j.handle : null,
          photo: typeof j.photo === "string" ? j.photo : null,
          avatarPick: (typeof j.avatarPick === "string" ? j.avatarPick : null) as AvatarPick,
          memberSince: typeof j.memberSince === "string" ? j.memberSince : null,
          activeDays: Number(j.activeDays) || 0,
          kinds: (j.kinds && typeof j.kinds === "object" ? j.kinds : {}) as Record<string, number>,
          totalPoints: Number(j.totalPoints) || 0,
          monthPoints: Number(j.monthPoints) || 0,
          dailyCap: Number(j.dailyCap) || 5,
          upload: typeof j.upload === "string" ? j.upload : null,
          cover: typeof j.cover === "string" ? j.cover : null,
          game: typeof j.game === "string" ? j.game : null,
          style: typeof j.style === "string" ? j.style : null,
        };
        setP(d);
        resetDraft(d);
        onProfile?.(d);
        writeAvatarCache({ who: info.who, ...headerPic(d), handle: d.handle });
      })
      .catch(() => setFailed(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.t]);

  // "Pick a name and a picture" in the checklist opens the editor here.
  useEffect(() => {
    if (!editSignal) return;
    setEditing(true);
    document.getElementById("profile")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [editSignal]);

  function resetDraft(d: ProfileData) {
    setDraft(d.handle ?? "");
    setPick(d.avatarPick);
    setUpload(d.upload);
    setCover(d.cover);
    setGame(d.game);
    setStyle(d.style);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setMsg(null);
    try {
      setUpload(await shrinkPhoto(f));
      setPick("upload");
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "That photo couldn't be read. Try another one." });
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!p) return;
    setBusy(true);
    setMsg(null);
    try {
      let next = p;
      if (draft.trim().replace(/^@/, "").toLowerCase() !== (p.handle ?? "")) {
        const { ok, j } = await post("/api/community/handle", { token: info.t, handle: draft });
        if (!ok || !j.ok) return setMsg({ ok: false, text: typeof j.error === "string" ? j.error : "Couldn't save your name. Try again." });
        next = { ...next, handle: typeof j.handle === "string" ? j.handle : null };
      }
      if (pick !== p.avatarPick || (pick === "upload" && upload !== p.upload)) {
        const { ok, j } = await post("/api/community/avatar", { token: info.t, pick: pick ?? "", ...(pick === "upload" ? { image: upload } : {}) });
        if (!ok || !j.ok) return setMsg({ ok: false, text: typeof j.error === "string" ? j.error : "Couldn't save your picture. Try again." });
        next = { ...next, avatarPick: (typeof j.avatarPick === "string" ? j.avatarPick : null) as AvatarPick, upload: typeof j.upload === "string" ? j.upload : null };
      }
      if (cover !== p.cover || game !== p.game || style !== p.style) {
        const { ok, j } = await post("/api/community/profile", { token: info.t, cover: cover ?? "", game: game ?? "", style: style ?? "" });
        if (!ok || !j.ok) return setMsg({ ok: false, text: typeof j.error === "string" ? j.error : "Couldn't save your profile. Try again." });
        next = { ...next, cover: typeof j.cover === "string" ? j.cover : null, game: typeof j.game === "string" ? j.game : null, style: typeof j.style === "string" ? j.style : null };
      }
      setP(next);
      onProfile?.(next);
      writeAvatarCache({ who: info.who, ...headerPic(next), handle: next.handle });
      setEditing(false);
      setMsg({ ok: true, text: "Saved. Your profile is the same on every one of our card sites." });
    } catch {
      setMsg({ ok: false, text: "Couldn't save. Try again." });
    } finally {
      setBusy(false);
    }
  }

  const name = p?.handle ? `@${p.handle}` : "Your profile";
  const since = sinceLine(p?.memberSince ?? null);
  const badges = p ? badgesFor(p, member) : [];
  const contributions = p ? Object.values(p.kinds).reduce((a, b) => a + b, 0) : 0;
  const shownPick = editing ? pick : p?.avatarPick ?? null;
  const shownUpload = editing ? upload : p?.upload ?? null;
  const shownCover = coverCss(editing ? cover : p?.cover);
  const shownGame = gameLabel(editing ? game : p?.game);
  const shownStyle = styleLabel(editing ? style : p?.style);
  const done = p ? completeness(p) : null;

  return (
    <section id="profile" className="card scroll-mt-24 overflow-hidden" aria-labelledby="profile-h">
      <div className={`h-20 sm:h-24 ${shownCover ? "" : "signin-panel"}`} style={shownCover ? { background: shownCover } : undefined} />
      <div className="-mt-9 flex flex-col items-start gap-3 px-5 sm:-mt-10 sm:flex-row sm:items-start sm:gap-4 sm:px-6">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="group relative shrink-0 rounded-[28%] border-4 border-surface shadow-lift"
          aria-label="Change your profile picture"
        >
          <Avatar pick={shownPick} photo={p?.photo} upload={shownUpload} who={p?.handle || info.who} size={80} />
          <span aria-hidden className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full border-2 border-surface bg-brand text-xs text-brand-ink transition group-hover:scale-110">✎</span>
        </button>
        <div className="w-full min-w-0 flex-1 pb-1 sm:mt-11">
          <h1 id="profile-h" className="page-title truncate">{name}</h1>
          <p className="text-sm text-muted">
            {info.who ? info.who : "Signed in"}
            {since ? ` · Member since ${since}` : ""}
          </p>
          {(shownGame || shownStyle) && (
            <p className="mt-1.5 flex flex-wrap gap-1.5">
              {shownGame && <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-strong"><span aria-hidden>♥</span> {shownGame}</span>}
              {shownStyle && <span className="inline-flex items-center rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted">{shownStyle}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 pb-1 sm:mt-12">
          {member ? (
            <span className="profile-premium-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold">★ Premium{untilLine(info.until) ? ` · until ${untilLine(info.until)}` : ""}</span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted">Free account</span>
          )}
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} className="btn-ghost min-h-8 px-3 py-1 text-xs">
              Edit profile
            </button>
          )}
        </div>
      </div>

      {p && done && done.next && !editing && (
        <div className="mx-5 mt-4 rounded-xl border border-line p-3 sm:mx-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              Your profile is {done.pct}% done
              <span className="block text-xs font-normal text-muted">Next: add {done.next.label}.</span>
            </p>
            <button type="button" onClick={() => setEditing(true)} className="btn-primary min-h-9 px-4 text-xs">Finish my profile</button>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Profile complete" aria-valuemin={0} aria-valuemax={done.total} aria-valuenow={done.done}>
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.max(done.pct, 6)}%` }} />
          </div>
        </div>
      )}

      {editing && p && (
        <form onSubmit={save} className="mx-5 mt-4 rounded-xl border border-line p-4 sm:mx-6">
          <label className="block text-sm font-semibold" htmlFor="profile-name">Community name</label>
          <p className="text-xs text-muted">Shown on the deals you vouch for and on the monthly Top deal hunters. Letters, numbers and _.</p>
          <span className="mt-2 flex items-center rounded-lg border border-line bg-surface px-3 focus-within:ring-2 focus-within:ring-brand">
            <span className="text-muted" aria-hidden>@</span>
            <input id="profile-name" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={21} placeholder="pick_a_name" autoComplete="off" className="min-w-0 flex-1 bg-transparent py-2 pl-1 text-ink outline-none" />
          </span>

          <p className="mt-4 text-sm font-semibold">Picture</p>
          <div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-7" role="radiogroup" aria-label="Profile picture">
            {p.photo && (
              <button type="button" role="radio" aria-checked={pick === "photo" || (pick === null && !!p.photo)} onClick={() => setPick("photo")} className={`rounded-[30%] p-0.5 ring-2 ring-offset-2 ring-offset-surface transition ${pick === "photo" || pick === null ? "ring-brand" : "ring-transparent hover:ring-line"}`} title="Your account photo">
                <Avatar pick="photo" photo={p.photo} who={info.who} size={48} fluid />
              </button>
            )}
            {!p.photo && (
              <button type="button" role="radio" aria-checked={pick === null} onClick={() => setPick(null)} className={`rounded-[30%] p-0.5 ring-2 ring-offset-2 ring-offset-surface transition ${pick === null ? "ring-brand" : "ring-transparent hover:ring-line"}`} title="Your initial">
                <Avatar pick={null} who={draft || info.who} size={48} fluid />
              </button>
            )}
            {upload && (
              <button type="button" role="radio" aria-checked={pick === "upload"} onClick={() => setPick("upload")} className={`rounded-[30%] p-0.5 ring-2 ring-offset-2 ring-offset-surface transition ${pick === "upload" ? "ring-brand" : "ring-transparent hover:ring-line"}`} title="Your photo">
                <Avatar pick="upload" upload={upload} who={info.who} size={48} fluid />
              </button>
            )}
            <button type="button" onClick={() => fileRef.current?.click()} className="grid aspect-square place-items-center rounded-[28%] border-2 border-dashed border-line text-center text-[10px] font-semibold leading-tight text-muted transition hover:border-brand hover:text-brand-strong" title="Upload your own photo">
              <span><span aria-hidden className="block text-lg leading-none">+</span>{upload ? "New photo" : "Your photo"}</span>
            </button>
            {AVATAR_PRESETS.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={pick === id} onClick={() => setPick(id)} title={AVATAR_ART[id].label} className={`rounded-[30%] p-0.5 ring-2 ring-offset-2 ring-offset-surface transition ${pick === id ? "ring-brand" : "ring-transparent hover:ring-line"}`}>
                <Avatar pick={id} who="" size={48} fluid />
              </button>
            ))}
          </div>
          <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden />
          <p className="mt-1.5 text-xs text-muted">Your own photo is shrunk to a small square on this device and only you ever see it.</p>

          <p className="mt-4 text-sm font-semibold">Cover</p>
          <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-9" role="radiogroup" aria-label="Profile cover">
            <button type="button" role="radio" aria-checked={cover === null} onClick={() => setCover(null)} title="Site colours" className={`signin-panel h-10 rounded-lg ring-2 ring-offset-2 ring-offset-surface transition ${cover === null ? "ring-brand" : "ring-transparent hover:ring-line"}`}><span className="sr-only">Site colours</span></button>
            {COVER_IDS.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={cover === id} onClick={() => setCover(id)} title={PROFILE_COVERS[id].label} style={{ background: PROFILE_COVERS[id].css }} className={`h-10 rounded-lg ring-2 ring-offset-2 ring-offset-surface transition ${cover === id ? "ring-brand" : "ring-transparent hover:ring-line"}`}>
                <span className="sr-only">{PROFILE_COVERS[id].label}</span>
              </button>
            ))}
          </div>

          <p className="mt-4 text-sm font-semibold">Favourite game</p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Favourite game">
            {FAV_GAMES.map((g) => (
              <button key={g.id} type="button" role="radio" aria-checked={game === g.id} onClick={() => setGame(game === g.id ? null : g.id)} className={chipBtn(game === g.id)}>{g.label}</button>
            ))}
          </div>

          <p className="mt-4 text-sm font-semibold">I&apos;m a…</p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="What kind of collector you are">
            {COLLECTOR_STYLES.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={style === x.id} onClick={() => setStyle(style === x.id ? null : x.id)} className={chipBtn(style === x.id)}>{x.label}</button>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="btn-primary min-h-10 px-5">{busy ? "Saving…" : "Save profile"}</button>
            <button type="button" onClick={() => { setEditing(false); resetDraft(p); setMsg(null); }} className="btn-ghost min-h-10 px-4">Cancel</button>
          </div>
        </form>
      )}
      <p role="status" aria-live="polite" className={`px-5 text-sm sm:px-6 ${msg ? "mt-3" : ""} ${msg?.ok ? "text-open" : "text-down"}`}>{msg?.text ?? ""}</p>

      {p && (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2 px-5 sm:px-6">
            <Stat value={p.totalPoints.toLocaleString("en-AU")} label="Points" />
            <Stat value={contributions.toLocaleString("en-AU")} label="Times helped" />
            <Stat value={p.activeDays.toLocaleString("en-AU")} label="Days active" />
          </div>
          <div className="px-5 pb-5 pt-4 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Badges</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {badges.map((b) => (
                <li key={b.key} title={b.got ? b.label : `${b.label}: ${b.how}`} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${b.got ? "border-brand/40 bg-brand-soft text-brand-strong" : "border-dashed border-line text-faint"}`}>
                  <span aria-hidden>{b.got ? "★" : "○"}</span>
                  {b.label}
                  {!b.got && <span className="sr-only">: not yet. {b.how}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">
              Vote on deals, flag sold-out ones, answer the collector pulse and log your pulls to earn points (up to {p.dailyCap} a day). This month: {p.monthPoints} {p.monthPoints === 1 ? "point" : "points"}.
            </p>
          </div>
        </>
      )}
      {!p && !failed && <div className="mt-4 h-24 animate-pulse px-5 pb-5 sm:px-6" aria-busy="true"><div className="h-full rounded-xl bg-raised" /></div>}
      {failed && <p className="px-5 pb-5 pt-3 text-sm text-muted sm:px-6">Your profile couldn&apos;t load just now. Your alerts and collection below still work.</p>}
    </section>
  );
}
