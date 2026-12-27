import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import ArchWindow from "@/components/ArchWindow";
import Arrow from "@/components/Arrow";
import type { ShowcaseProject } from "@/data/projects";

function Chamber({ project }: { project: ShowcaseProject }) {
  const { path, note, links, primaryImage: image, benchmark } = project;
  const preview = (
    <img src={image.src} srcSet={image.srcSet} sizes={image.srcSet ? "(min-width: 1200px) 660px, (min-width: 1024px) 56vw, 90vw" : undefined}
      width={image.width} height={image.height} alt={image.alt} loading="lazy" decoding="async" className="block h-auto w-full" />
  );
  return (
    <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-6 sm:px-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
      <figure className="border border-border-strong bg-bg p-2 sm:p-3">
        {path
          ? <a href={path} aria-label={`Read ${project.title} case study`} className="block">{preview}</a>
          : preview}
        {benchmark && (
          <figcaption className="px-1 pt-3 pb-1 text-sm text-ink-secondary">
            {benchmark.model}, {benchmark.context} context, {benchmark.hardware}.{" "}
            {benchmark.structured} tok/s peak structured decoding, {benchmark.conversation} tok/s in conversation.
          </figcaption>
        )}
      </figure>
      <div className="max-lg:text-center">
        <h3 className="display text-[2.25rem] sm:text-[2.75rem]">{project.title}</h3>
        <p className="mt-3 text-xl leading-snug text-ink italic text-balance">{project.subtitle}</p>
        <p className="mt-4 text-ink-secondary text-pretty">{project.summary}</p>
        <p className="mt-4 text-sm text-ink-muted">{project.archNote}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 max-lg:justify-center">
          {path && <a href={path} className="primary-link">Read case study <Arrow /></a>}
          {note && <a href={note} className="inline-link">Engineering note</a>}
          {links.map(({ label, href }) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="inline-link">{label}</a>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Colonnade({ projects }: { projects: ShowcaseProject[] }) {
  const [selected, setSelected] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  // Returning from a case study reopens the window the visitor left from.
  useEffect(() => {
    const index = projects.findIndex(({ slug }) => slug === history.state?.project);
    if (index > 0) setSelected(index);
  }, [projects]);

  function select(index: number) {
    setSelected(index);
    history.replaceState({ ...history.state, project: projects[index].slug }, "");
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    tabs.current[index]?.scrollIntoView({ block: "nearest", inline: "center", behavior: calm ? "auto" : "smooth" });
  }

  function handleKey(event: KeyboardEvent, index: number) {
    const next = {
      ArrowRight: (index + 1) % projects.length,
      ArrowLeft: (index - 1 + projects.length) % projects.length,
      Home: 0,
      End: projects.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs.current[next]?.focus({ preventScroll: true });
    select(next);
  }

  return (
    <>
      <div role="tablist" aria-label="Projects" className="colonnade">
        {projects.map((project, index) => (
          <button key={project.slug} type="button" role="tab" id={`tab-${project.slug}`} className="window"
            aria-selected={index === selected} aria-controls={`panel-${project.slug}`} tabIndex={index === selected ? 0 : -1}
            ref={(element) => { tabs.current[index] = element; }}
            onClick={() => select(index)} onKeyDown={(event) => handleKey(event, index)}>
            <ArchWindow slug={project.slug} />
            <span className="display mt-3 block text-[1.3rem] leading-tight">{project.title}</span>
          </button>
        ))}
      </div>
      {projects.map((project, index) => (
        <div key={project.slug} role="tabpanel" id={`panel-${project.slug}`} aria-labelledby={`tab-${project.slug}`}
          hidden={index !== selected} className="chamber pt-10 pb-16 sm:pt-14 sm:pb-20">
          <Chamber project={project} />
        </div>
      ))}
    </>
  );
}
