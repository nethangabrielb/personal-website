import { scheduled } from "../studio/hosted.mjs";

export default async () => {
  if (process.env.STUDIO_REPO_KEY) await scheduled(process.env.STUDIO_REPO_KEY);
};

export const config = { schedule: "*/15 * * * *" };
