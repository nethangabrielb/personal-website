import ProjectStars from "@/components/ProjectStars";
import { scatter } from "@/data/scatter";

const opening = "M16 300V112C16 62 38 28 70 8 102 28 124 62 124 112V300Z";

// A lancet window onto the night, holding one project's constellation.
export default function ArchWindow({ slug }: { slug: string }) {
  const random = scatter([...slug].reduce((sum, char) => sum * 31 + char.charCodeAt(0) | 0, 7));
  const dust = Array.from({ length: 46 }, () => {
    const y = 24 + random() * 230;
    const half = Math.min(50, 8 + (y - 24) * .55);
    return `M${Math.round(70 + (random() * 2 - 1) * half)} ${Math.round(y)}h0`;
  }).join("");
  // Three distant towers, arranged differently in every window.
  const towers = [34, 70, 104].map((x, index) => {
    const top = 214 + Math.round(random() * 40) + (index === 1 ? 8 : 0);
    const left = Math.round(x + random() * 8 - 4);
    return `M${left} ${top}l3 26h3v14h4V300H${left - 10}V${top + 40}h4V${top + 26}h3Z`;
  }).join("");
  return (
    <svg className="arch-window" viewBox="0 0 140 312" aria-hidden="true">
      <path className="pane" d={opening} />
      <path d={dust} stroke="var(--ink)" strokeWidth="1" strokeLinecap="round" opacity=".55" />
      <path d={towers} fill="var(--ruin-mid)" />
      <ProjectStars slug={slug} x="24" y="104" width="92" height="61" />
      <g fill="none" stroke="var(--stone-line)">
        <path d={opening} />
        <path d="M10 300V112C10 58 34 22 70 0 106 22 130 58 130 112V300" />
        <path d="M6 108h12M6 113h12M122 108h12M122 113h12M4 300h132M0 306h140M0 311h140" />
      </g>
    </svg>
  );
}
