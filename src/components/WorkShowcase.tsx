import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import Arrow from "@/components/Arrow";
import type { ShowcaseProject } from "@/data/projects";

function Details({ project }: { project: ShowcaseProject }) {
  const { path, note, links, primaryImage: image, benchmark } = project;
  const preview = (
    <img src={image.src} srcSet={image.srcSet}
      sizes={image.srcSet ? "(min-width: 1600px) 452px, (min-width: 1024px) calc(36vw - 84px), (min-width: 768px) calc(57vw - 84px), 90vw" : undefined}
      width={image.width} height={image.height} alt={image.alt}
      loading="lazy" decoding="async" className="block h-auto w-full" />
  );
  return (
    <>
      <p className="text-[0.84375rem] leading-[1.5] text-ink-secondary">{project.archNote}</p>
      <figure className="my-5 rounded-[6px] border border-border bg-surface p-3.5 xl:p-5">
        <div className="overflow-hidden rounded-[4px] border border-border-strong bg-bg shadow-[0_4px_20px_-8px_rgba(9,9,11,0.12)]">
          {path ? (
            <a href={path} aria-label={`Read ${project.title} case study`} className="block focus-visible:-outline-offset-2">
              {preview}
            </a>
          ) : preview}
        </div>
        {benchmark && (
          <figcaption className="mt-3 text-[0.84375rem] leading-[1.55] text-ink-secondary">
            {benchmark.model} · {benchmark.context} context · {benchmark.hardware}<br />
            {benchmark.structured} tok/s peak structured decoding · {benchmark.conversation} tok/s in conversation
          </figcaption>
        )}
      </figure>
      <p className="max-w-[62ch] text-pretty leading-[1.6] text-ink-secondary">{project.summary}</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.84375rem]">
        {path && !project.linkFromArtwork && <a href={path} className="primary-link">Read case study <Arrow /></a>}
        {note && <a href={note} className="primary-link">Engineering note <Arrow /></a>}
        {links.map(({ label, href }) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="inline-link">{label}</a>
        ))}
      </div>
    </>
  );
}

export default function WorkShowcase({ projects }: { projects: ShowcaseProject[] }) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const rowRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    if (history.state?.expandedWork) setExpanded(history.state.expandedWork);
  }, []);

  function togglePreview(slug: string, details: HTMLDetailsElement) {
    if (expanded.includes(slug) === details.open) return;
    const next = details.open ? [...expanded, slug] : expanded.filter((item) => item !== slug);
    setExpanded(next);
    history.replaceState({ ...history.state, expandedWork: next }, "");
  }

  function handleKey(event: KeyboardEvent<HTMLElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowDown": next = (index + 1) % projects.length; break;
      case "ArrowUp": next = (index - 1 + projects.length) % projects.length; break;
      case "Home": next = 0; break;
      case "End": next = projects.length - 1; break;
      default: return;
    }
    event.preventDefault();
    rowRefs.current[next]?.focus();
  }

  return projects.map((project, index) => (
    <div key={project.slug}>
      {project.category !== projects[index - 1]?.category && (
        <div className={`flex items-baseline justify-between gap-2 pb-2 ${index ? "mt-4 border-t border-border pt-8" : ""}`}>
          <h2 className="text-xl font-semibold tracking-tight">{project.category}</h2>
          {index === 0 && <a href="/work/" className="inline-link text-[0.84375rem]">All projects <Arrow /></a>}
        </div>
      )}
      <details className="workspace-disclosure group scroll-my-4" open={expanded.includes(project.slug)}
        onToggle={(event) => togglePreview(project.slug, event.currentTarget)}>
        <summary className="flex cursor-pointer list-none items-center gap-3 -mx-2 px-2 py-3.5 transition-colors hover:bg-surface [&::-webkit-details-marker]:hidden"
          ref={(el) => { rowRefs.current[index] = el; }}
          onKeyDown={(event) => handleKey(event, index)}>
          <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-medium leading-[1.35] tracking-[-0.015em] text-ink">{project.title}</span>
          <span className="mono-data shrink-0 text-ink-muted">{project.year}</span>
        </span>
        <span className="mt-1 block text-[0.84375rem] leading-[1.5] text-ink-secondary">{project.subtitle}</span>
          </span>
          <span className="text-ink-secondary transition-transform duration-[220ms] ease-out"><Arrow /></span>
        </summary>
        <div><div className="pb-6"><Details project={project} /></div></div>
      </details>
    </div>
  ));
}
