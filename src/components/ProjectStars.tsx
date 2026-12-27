import type { SVGProps } from "react";

import { projectStars } from "@/data/project-stars";

// Lights up inside a hovered, focused, or selected `.window`. Styles: global.css.
export default function ProjectStars({ slug, ...props }: { slug: string } & SVGProps<SVGSVGElement>) {
  const { lines, stars } = projectStars(slug);
  return (
    <svg {...props} aria-hidden="true" viewBox="0 0 96 64" fill="none" strokeLinecap="round" className="project-stars">
      {lines.map((line, index) => {
        const points = line.map(({ x, y }) => `${x},${y}`).join(" ");
        return (
          <g key={index}>
            <polyline points={points} className="faint" />
            <polyline points={points} pathLength="1" className="thread" />
          </g>
        );
      })}
      {stars.map(({ x, y }, index) => index === 1
        ? <path key={index} className="dot" transform={`translate(${x} ${y})`} d="M0-8Q.7-.7 6 0 .7.7 0 8-.7.7-6 0-.7-.7 0-8Z" />
        : <circle key={index} className="dot" cx={x} cy={y} r={index % 3 ? 1.6 : 2.2} />)}
    </svg>
  );
}
