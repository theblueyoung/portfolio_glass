"use client";

import { useCallback, useRef, useState } from "react";
import GlassGrid from "@/components/GlassGrid";
import { projects, type Project } from "@/src/data/projects";

const EMAIL = "yooyoungjeon.design@gmail.com";

export default function Portfolio() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<Project | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  // copied: email is on the clipboard; manual: clipboard blocked, so show the address instead
  const [contactState, setContactState] = useState<"idle" | "copied" | "manual">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const open = useCallback((p: Project) => {
    setDetail(p);
    setModalOpen(true);
    dialog.current?.showModal();
  }, []);

  const contact = async () => {
    const next = await navigator.clipboard.writeText(EMAIL).then(
      () => "copied" as const,
      () => "manual" as const,
    );
    setContactState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setContactState("idle"), next === "copied" ? 2400 : 6000);
  };

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#07090E] bg-[radial-gradient(ellipse_80%_70%_at_50%_45%,#0b1322_0%,#07090E_70%)] text-[#eef0f5]">
      <GlassGrid onOpen={open} paused={modalOpen} />

      {/* the grid is pointer-only; keyboard and screen-reader users get the same projects here */}
      <nav
        aria-label="Projects"
        className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:top-6 focus-within:left-6 focus-within:z-20 focus-within:rounded-2xl focus-within:bg-[#0d1017] focus-within:p-3 focus-within:shadow-[0_0_0_1px_rgba(255,255,255,0.1)]"
      >
        <ul>
          {projects.map((p) => (
            <li key={p.slug}>
              <button
                type="button"
                onClick={() => open(p)}
                className="w-full rounded-lg px-3 py-2 text-left text-[15px] focus-visible:outline-2 focus-visible:outline-white"
              >
                {p.title}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* soft floor so the HUD stays readable over bright cards */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#07090E] via-[#07090E]/70 to-transparent" />

      <footer className="pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between gap-6 p-5 sm:p-8">
        <p className="font-mono text-[11px] tracking-[0.2em] text-[#eef0f5]/80">YOOYOUNG JEON · INTERACTION DESIGNER</p>

        <div className="pointer-events-auto relative">
          <p
            aria-live="polite"
            className={`absolute right-0 bottom-full mb-3 whitespace-nowrap rounded-full bg-[#eef0f5] px-3.5 py-1.5 text-[13px] text-[#07090E] transition-[opacity,translate] duration-200 ease-out ${
              contactState === "idle" ? "pointer-events-none translate-y-1 opacity-0" : "translate-y-0 opacity-100"
            }`}
          >
            {contactState === "copied" && `Copied ${EMAIL}`}
            {contactState === "manual" && (
              <a href={`mailto:${EMAIL}`} className="select-text underline underline-offset-4">
                {EMAIL}
              </a>
            )}
          </p>
          <button
            type="button"
            onClick={contact}
            aria-label={`Contact: copy ${EMAIL}`}
            className="group flex h-11 items-center gap-3 rounded-full border border-white/15 bg-white/[0.07] pr-1.5 pl-5 font-mono text-[11px] tracking-[0.2em] text-[#eef0f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_8px_24px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-[background-color,scale] duration-150 ease-out hover:bg-white/[0.12] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            CONTACT
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-full border border-white/20 text-[13px] tracking-normal transition-transform duration-200 ease-out group-hover:translate-x-px group-hover:-translate-y-px"
            >
              ↗
            </span>
          </button>
        </div>
      </footer>

      <dialog
        ref={dialog}
        aria-labelledby="detail-title"
        onClick={(e) => e.target === dialog.current && dialog.current.close()} // backdrop click closes
        onClose={() => setModalOpen(false)}
        className="m-auto max-h-[min(92dvh,900px)] w-[min(92vw,760px)] translate-y-3 overflow-y-auto rounded-3xl bg-[#0d1017] p-0 text-[#eef0f5] opacity-0 shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_40px_120px_-30px_rgba(0,0,0,0.9)] transition-all transition-discrete duration-300 ease-out backdrop:bg-[#07090E]/0 backdrop:backdrop-blur-0 backdrop:transition-all backdrop:transition-discrete backdrop:duration-300 open:translate-y-0 open:opacity-100 open:backdrop:bg-[#07090E]/70 open:backdrop:backdrop-blur-sm starting:open:translate-y-3 starting:open:opacity-0 starting:open:backdrop:bg-[#07090E]/0 motion-reduce:transition-none"
      >
        {detail && (
          <article>
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- static placeholder art */}
              <img
                src={detail.images[0]}
                onError={(e) => (e.currentTarget.src = detail.thumbnail)}
                alt={`${detail.title}, cover image`}
                className="aspect-[16/9] w-full object-cover"
              />
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close"
                className="absolute top-4 right-4 grid size-11 place-items-center rounded-full border border-white/15 bg-[#07090E]/55 backdrop-blur-md transition-colors hover:bg-[#07090E]/80 focus-visible:outline-2 focus-visible:outline-white"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="space-y-8 p-6 sm:p-10">
              <header>
                <p className="text-[14px] text-[#a3a9b6]">
                  {detail.category} · <span className="tabular-nums">{detail.year}</span>
                </p>
                <h2 id="detail-title" className="mt-2 text-[clamp(1.75rem,4vw,2.5rem)] font-semibold leading-tight tracking-[-0.02em] text-balance">
                  {detail.title}
                </h2>
                <p className="mt-4 text-lg leading-relaxed text-[#d6d9e0]">{detail.summary}</p>
              </header>

              <dl className="grid grid-cols-1 gap-x-8 gap-y-4 border-y border-white/10 py-5 text-[15px] sm:grid-cols-2">
                <div>
                  <dt className="text-[#a3a9b6]">Role</dt>
                  <dd className="mt-1">{detail.role}</dd>
                </div>
                <div>
                  <dt className="text-[#a3a9b6]">Focus</dt>
                  <dd className="mt-1">{detail.tags.join(" · ")}</dd>
                </div>
              </dl>

              <div className="space-y-4 text-[17px] leading-[1.75] text-[#c9cdd6]">
                {detail.description.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>

              {detail.images[1] && (
                // eslint-disable-next-line @next/next/no-img-element -- stand-in photo from the Unsplash CDN
                <img
                  src={detail.images[1]}
                  onError={(e) => (e.currentTarget.style.display = "none")}
                  alt={`${detail.title}, secondary image`}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-2xl object-cover outline outline-1 -outline-offset-1 outline-white/10"
                />
              )}

              <p className="text-[13px] text-[#a3a9b6]">Photos: {detail.credits.join(", ")} / Unsplash</p>

              {detail.link && (
                <a
                  href={detail.link}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-[15px] underline decoration-white/30 underline-offset-[6px] hover:decoration-white"
                >
                  Visit site ↗
                </a>
              )}
            </div>
          </article>
        )}
      </dialog>
    </main>
  );
}
