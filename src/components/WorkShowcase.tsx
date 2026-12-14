import type { CollectionEntry } from "astro:content";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import Arrow from "@/components/Arrow";
import Benchmark from "@/components/Benchmark";

export type ShowcaseProject = Pick<CollectionEntry<"work">["data"],
  "title" | "year" | "subtitle" | "archNote" | "links" | "primaryImage" | "benchmark"
> & { slug: string };

function Details({ project }: { project: ShowcaseProject }) {
  return (
    <>
      <p className="mt-2 text-[0.84375rem] leading-[1.45] text-ink-secondary lg:mt-0">{project.archNote}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[0.84375rem]">
        <a href={`/work/${project.slug}/`} className="primary-link">Read case study <Arrow /></a>
        {project.links.map(({ label, href }) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="quiet-link">{label}</a>
        ))}
      </div>
    </>
  );
}

function Preview({ project, eager }: { project: ShowcaseProject; eager: boolean }) {
  const { primaryImage: image, benchmark } = project;
  if (benchmark) return <Benchmark data={benchmark} />;
  if (!image) return null;
  return (
    <img
      src={image.src} srcSet={image.srcSet}
      sizes="(min-width: 1024px) 570px, (min-width: 640px) calc(100vw - 122px), calc(100vw - 78px)"
      width={image.width} height={image.height} alt={image.alt}
      loading={eager ? "eager" : "lazy"} decoding={eager ? "sync" : "async"}
      className="block h-auto w-full lg:h-full lg:object-contain"
    />
  );
}

export default function WorkShowcase({ projects }: { projects: ShowcaseProject[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const rowRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const stageId = useId();
  const active = projects[activeIndex];

  // Restore only this history entry. A fresh visit always starts with the first project.
  useEffect(() => {
    const restored = projects.findIndex(({ slug }) => slug === history.state?.selectedWork);
    if (restored >= 0) setActiveIndex(restored);
  }, [projects]);

  function select(index: number) {
    setActiveIndex(index);
    history.replaceState({ ...history.state, selectedWork: projects[index].slug }, "");
  }

  function handleKey(event: KeyboardEvent<HTMLAnchorElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowDown": next = (index + 1) % projects.length; break;
      case "ArrowUp": next = (index - 1 + projects.length) % projects.length; break;
      case "Home": next = 0; break;
      case "End": next = projects.length - 1; break;
      case " ": event.preventDefault(); event.currentTarget.click(); return;
      default: return;
    }
    event.preventDefault();
    rowRefs.current[next]?.focus();
  }

  if (!active) return null;
  const frame = "block overflow-hidden rounded-[4px] border border-border-strong bg-bg shadow-[0_4px_20px_-8px_rgba(9,9,11,0.12)]";
  return (
    <>
      <div className="hidden lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-10">
        <ul className="divide-y divide-border border-y border-border" aria-label="Selected projects">
          {projects.map((project, index) => {
            const selected = index === activeIndex;
            return (
              <li key={project.slug}>
                <a
                  ref={(el) => { rowRefs.current[index] = el; }}
                  href={`/work/${project.slug}/`}
                  aria-current={selected ? "true" : undefined} aria-controls={stageId}
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") select(index); }}
                  onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) select(index); }}
                  onKeyDown={(event) => handleKey(event, index)}
                  onClick={(event) => {
                    if (!selected && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                      event.preventDefault();
                      select(index);
                    }
                  }}
                  className={`group block border-l-2 py-4 pl-3.5 pr-3 transition-colors duration-150 ${selected ? "border-ink bg-surface-hover text-ink" : "border-transparent text-ink-secondary hover:bg-surface-hover/60"}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium leading-[1.35] tracking-[-0.015em] group-hover:text-ink">
                      {project.title} {selected && <span className="text-sm text-ink-muted"><Arrow /></span>}
                    </span>
                    <span className="mono-data shrink-0 text-ink-muted">{project.year}</span>
                  </span>
                  <span className="mt-1.5 block text-[0.84375rem] leading-[1.5] text-ink-secondary">{project.subtitle}</span>
                </a>
              </li>
            );
          })}
        </ul>
        <div id={stageId} aria-live="polite" className="min-w-0 rounded-[6px] border border-border bg-surface p-6">
          <a href={`/work/${active.slug}/`} tabIndex={-1} aria-label={`Read ${active.title} case study`} className={`${frame} relative aspect-video w-full`}>
            {projects.map((project, index) => (
              <div key={project.slug} aria-hidden={index !== activeIndex}
                className={`absolute inset-0 transition-opacity duration-[180ms] ease-out motion-reduce:transition-none ${index === activeIndex ? "opacity-100" : "pointer-events-none opacity-0"}`}>
                <Preview project={project} eager={index === 0} />
              </div>
            ))}
          </a>
          <div className="mt-4 border-t border-border pt-3.5"><Details project={active} /></div>
        </div>
      </div>
      <div className="space-y-12 lg:hidden">
        {projects.map((project, index) => (
          <article key={project.slug}>
            <a href={`/work/${project.slug}/`} aria-label={`Read ${project.title} case study`}
              className="block rounded-[6px] border border-border bg-surface p-3.5 sm:p-5">
              <div className={frame}><Preview project={project} eager={index === 0} /></div>
            </a>
            <div className="mt-4 flex items-baseline justify-between gap-4">
              <h3 className="text-[1.0625rem] font-medium tracking-[-0.015em] text-ink">
                <a href={`/work/${project.slug}/`} className="hover:opacity-80">{project.title}</a>
              </h3>
              <span className="mono-data shrink-0 text-ink-muted">{project.year}</span>
            </div>
            <p className="mt-1.5 text-[0.90625rem] leading-[1.55] text-pretty text-ink-secondary">{project.subtitle}</p>
            <Details project={project} />
          </article>
        ))}
      </div>
    </>
  );
}
