import { positions } from "@/data/constellation";
import { framesFor, type View } from "@/data/journey";

// A synthetic deep route for pnpm dev. No live article or storage is involved.
export function demoSky(): View {
  const mine = [{x:24,y:74},{x:82,y:26},{x:119,y:92},{x:165,y:54},{x:215,y:36}];
  const drawings = Array.from({length: 2000}, (_, i) => {
    const points = positions(`demo-${i}`);
    return Array.from({length: 5}, (_, j) => points[(i + j * 13) % points.length]);
  });
  drawings[473] = mine;
  return { frames: framesFor(drawings, 473), mine, dust: [] };
}
