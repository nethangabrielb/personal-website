import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, readdir, readlink, rename, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { parseFrontmatter } from "astro/markdown";

import { markdown, snapshot, validate } from "./posts.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
export { authorize, InputError, save, snapshot, today, validate } from "./posts.mjs";

export async function seed() {
  const posts = [];
  for (const section of ["notes", "blog"]) {
    const path = join(root, "src/content", section);
    for (const file of await readdir(path).catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return [];
    })) {
      if (!/\.mdx?$/.test(file)) continue;
      const { frontmatter, content } = parseFrontmatter(await readFile(join(path, file), "utf8"));
      const slug = file.replace(/\.mdx?$/, "");
      // The original DiffRadius note uses an MDX string literal for its example.
      const body = content.trim().replace(/<pre><code>\{`([\s\S]*?)`\}<\/code><\/pre>/g, "```text\n$1\n```");
      posts.push({ id: `${section}-${slug}`, section, slug, body, published: "", ...frontmatter });
    }
  }
  return posts;
}

export async function writeJson(path, value) {
  await writeFile(`${path}.tmp`, JSON.stringify(value), { mode: 0o600 });
  await rename(`${path}.tmp`, path);
}

export async function build(dir, posts) {
  const release = await mkdtemp(join(dir, "release-"));
  const workspace = await mkdtemp(join(root, ".studio-build-"));
  try {
    for (const name of ["src", "public", "package.json", "astro.config.mjs", "tsconfig.json", "scripts/generate-seo-files.mjs"]) {
      await cp(join(root, name), join(workspace, name), { recursive: true,
        filter: source => ![join(root, "src/content/notes"), join(root, "src/content/blog")].includes(source) });
    }
    await mkdir(join(workspace, "public/uploads"), { recursive: true });
    for (const post of posts) {
      validate(post, posts);
      const path = join(workspace, "src/content", post.section);
      await mkdir(path, { recursive: true });
      await writeFile(join(path, `${post.slug}.md`), markdown(post));
      for (const [, name] of post.body.matchAll(/\/uploads\/([a-f0-9-]{36}\.webp)/g)) {
        await cp(join(dir, "media", name), join(workspace, "public/uploads", name));
      }
    }
    const options = { cwd: workspace, timeout: 120000, env: { PATH: process.env.PATH, HOME: workspace, ASTRO_TELEMETRY_DISABLED: "1" } };
    await promisify(execFile)(process.execPath, [join(root,"node_modules/astro/bin/astro.mjs"), "build"], options);
    await promisify(execFile)(process.execPath, ["scripts/generate-seo-files.mjs"], options);
    for (const post of posts) await readFile(join(workspace, "dist", post.section, post.slug, "index.html"));
    await cp(join(workspace, "dist"), join(release, "dist"), { recursive: true });
    await writeJson(join(release, "live.json"), posts.map(snapshot));
    return release;
  } catch (error) {
    await rm(release, { recursive: true, force: true });
    throw error;
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}

export async function publish(dir, posts) {
  const release = await build(dir, posts);
  const current = join(dir, "current");
  const old = await readlink(current).catch(() => null);
  const next = join(dir, randomUUID());
  await symlink(release, next);
  await rename(next, current);
  if (old?.startsWith(join(dir,"release-"))) {
    setTimeout(() => rm(old, { recursive: true, force: true }).catch(() => {}), 60000).unref();
  }
}
