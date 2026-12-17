import { type Format, format } from "@/scripts/format";

type Fields = Record<"title" | "slug" | "description" | "body" | "section" | "published" | "seoTitle", string>;
type Post = Fields & { id: string; version: string; scheduled?: Fields; history?: Fields[] };
interface Library { hosted?: boolean; posts: Post[]; live: Post[]; media: string[]; scheduleFailed: boolean }

const element = (id: string) => document.getElementById(id)!;
const form = document.querySelector<HTMLFormElement>("#editor")!;
const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
const body = document.querySelector<HTMLTextAreaElement>("#body")!;
const history = document.querySelector<HTMLSelectElement>("#history")!;
const filter = element("filter");
const rowTemplate = document.querySelector<HTMLTemplateElement>("#post-row")!;
const dialog = document.querySelector("dialog")!;
const status = (message: string) => { element("status").textContent = message; };
const today = () => new Date().toISOString().slice(0, 10);
let library: Library;
let current: Post | undefined;
let dirty = false;
let saving: Promise<void> | undefined;
let timer: number;
let busy = false;

async function request<T>(path: string, data?: object): Promise<T> {
  const response = await fetch(`/admin/api/${path}`, data ? {
    method: "POST", body: data instanceof File ? data : JSON.stringify(data),
  } : { cache: "no-store" });
  if (response.status === 401) {
    element("login").hidden = false;
    if (!form.hidden) {
      element("login").setAttribute("target", "_blank");
      element("login").setAttribute("rel", "noopener noreferrer");
    }
    throw new Error(location.search === "?denied" ? "Only the owner’s GitHub account can sign in." :
      form.hidden ? "Sign in to manage your writing." : "Sign in again in another tab, then save your draft here.");
  }
  if (!response.headers.get("content-type")?.includes("application/json")) throw new Error("The publishing service is offline. Check the studio setup and reload.");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not complete the request. Try again.");
  element("login").hidden = true;
  return result;
}

function report(error: unknown) {
  status(error instanceof Error ? error.message : "Could not save. Keep this tab open and try again.");
  element("status").scrollIntoView({ block: "nearest" });
}

async function run(message: string, task: () => Promise<void>) {
  if (busy) return;
  busy = true;
  window.clearTimeout(timer);
  status(message);
  try {
    await save();
    form.querySelector("fieldset")!.disabled = true;
    status(message);
    await task();
  } catch (error) { report(error); }
  finally {
    form.querySelector("fieldset")!.disabled = false;
    busy = false;
  }
}

function renderList() {
  const list = element("posts");
  const selected = filter.querySelector<HTMLInputElement>(":checked")!.value;
  list.replaceChildren();
  for (const post of library.posts) {
    const live = library.live.find(item => item.id === post.id);
    const state = post.scheduled ? "Scheduled" : live ? "Published" : "Draft";
    if (selected && selected !== state) continue;

    const row = rowTemplate.content.cloneNode(true) as DocumentFragment;
    const button = row.querySelector("button")!;
    const title = post.title || "Untitled post";
    button.textContent = title;
    button.setAttribute("aria-label", `Edit ${title}`);
    button.onclick = () => edit(post);
    row.querySelector("[data-state]")!.textContent = state;
    const time = row.querySelector("time")!;
    const date = post.scheduled?.published || live?.published;
    if (date) time.textContent = time.dateTime = date;
    else time.remove();

    const description = row.querySelector("[data-description]")!;
    if (post.description) description.textContent = post.description;
    else description.remove();
    const section = post.section === "notes" ? "Engineering notes" : "Blog";
    const changed = live && live.version !== post.version && !post.scheduled;
    row.querySelector("[data-section]")!.textContent = changed ? `${section} · Unpublished changes` : section;
    list.append(row);
  }
  element("empty").hidden = list.childElementCount > 0;
}

async function refresh(message = "") {
  library = await request<Library>("posts");
  current = undefined;
  dirty = false;
  form.hidden = true;
  for (const id of ["library", "new", "logout"]) element(id).hidden = false;
  element("heading").textContent = "Posts";
  element("heading").focus();
  status(library.scheduleFailed ? "Scheduled post overdue. Check GitHub access and retry." : message);
  filter.querySelector<HTMLInputElement>("input")!.checked = true;
  renderList();
}

function fill(post: Partial<Fields>) {
  for (const key of ["title", "description", "slug", "section", "body", "published", "seoTitle"] as const) {
    field(key).value = post[key] ?? "";
  }
  element("publish").textContent = field("published").value > today() ? "Schedule" : "Publish";
}

function edit(post?: Post) {
  current = post;
  element("library").hidden = element("new").hidden = true;
  form.hidden = false;
  element("heading").textContent = post ? "Edit post" : "New post";
  const online = library.live.some(item => item.id === post?.id);
  element("unpublish").hidden = !(online || post?.scheduled);
  element("delete").hidden = online || !!post?.scheduled || !post;
  fill(post ?? { published: today(), section: "blog" });
  history.replaceChildren(new Option("Choose a revision", ""));
  post?.history?.forEach((item, index) => history.add(new Option(`${index + 1}. ${item.title || item.body.slice(0, 30) || "Untitled"}`, String(index))));
  history.disabled = !post?.history?.length;
  status(post?.scheduled ? `Scheduled for ${post.scheduled.published} UTC. Schedule again to include changes.` : "Drafts save automatically. Future dates schedule publication at midnight UTC.");
  gallery();
  field("title").focus();
}

function values() {
  return Object.fromEntries(new FormData(form)) as Fields;
}

async function save(): Promise<void> {
  if (saving) await saving;
  if (!dirty) return;
  const input = { ...values(), id: current?.id, version: current?.version };
  dirty = false;
  status("Saving draft…");
  saving = request<Pick<Post, "id" | "version">>("save", input).then(result => {
    current = { ...current, ...input, ...result };
    status(dirty ? "Unsaved changes" : "Draft saved.");
  }).catch(error => { dirty = true; throw error; }).finally(() => { saving = undefined; });
  await saving;
  if (dirty) await save();
}

function changed() {
  dirty = true;
  status("Unsaved changes");
  window.clearTimeout(timer);
  timer = window.setTimeout(() => save().catch(report), library.hosted ? 6000 : 1400);
}
form.oninput = event => {
  if (event.target === history || event.target === element("upload")) return;
  element("publish").textContent = field("published").value > today() ? "Schedule" : "Publish";
  changed();
};
history.onchange = () => {
  const revision = current?.history?.[Number(history.value)];
  if (history.value && revision && confirm("Restore this version as the working draft?")) { fill(revision); changed(); }
  history.selectedIndex = 0;
};
window.onbeforeunload = event => {
  if (dirty || saving) event.preventDefault();
};

function applyFormat(action: Format) {
  const { selectionStart, selectionEnd, scrollTop } = body;
  const edit = format(body.value, selectionStart, selectionEnd, action);
  const from = edit.from ?? selectionStart;
  body.setRangeText(edit.text, from, edit.to ?? selectionEnd);
  body.focus({ preventScroll: true });
  body.setSelectionRange(from + edit.start, from + edit.end);
  body.scrollTop = scrollTop;
  changed();
}

element("formatting").onclick = event => {
  const target = event.target;
  if (target instanceof HTMLButtonElement && target.dataset.format) {
    applyFormat(target.dataset.format as Format);
  }
};

body.onkeydown = event => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.isComposing) return;
  const shortcuts: Record<string, Format> = { b: "bold", i: "italic", k: "link" };
  const action = shortcuts[event.key.toLowerCase()];
  if (!action) return;
  event.preventDefault();
  if (!event.repeat) applyFormat(action);
};

function insert(name: string) {
  const alt = prompt("Describe the image for readers", "");
  if (alt === null) return;
  body.setRangeText(`\n\n![${alt.replaceAll("[", "").replaceAll("]", "")}](/uploads/${name})\n\n`, body.selectionStart, body.selectionEnd, "end");
  changed();
}
function gallery() {
  const list = element("gallery");
  list.replaceChildren();
  for (const name of library.media) {
    const button = document.createElement("button");
    button.type = "button";
    const image = document.createElement("img");
    image.alt = "Insert uploaded image";
    image.loading = "lazy";
    image.width = 96;
    image.src = `/admin/api/media/${name}`;
    button.append(image);
    button.onclick = () => insert(name);
    list.append(button);
  }
  if (!list.children.length) list.textContent = "No images uploaded yet.";
}
function upload(file?: File) {
  if (!file) return;
  if (library.hosted && file.size > 4000000) {
    report(new Error("Choose an image smaller than 4 MB."));
    return;
  }
  void run("Uploading image…", async () => {
    const { filename } = await request<{filename: string}>("upload", file);
    library.media.unshift(filename);
    gallery();
    status("Image saved in the library.");
    insert(filename);
  });
}
const picker = document.querySelector<HTMLInputElement>("#upload")!;
picker.onchange = () => { upload(picker.files?.[0]); picker.value = ""; };
body.ondragover = event => event.preventDefault();
body.ondrop = event => { event.preventDefault(); upload(event.dataTransfer?.files[0]); };

function download(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
element("backup").onclick = () => download("writing.json", JSON.stringify(library, null, 2));
element("export").onclick = () => {
  const { slug, body, section, ...meta } = values();
  const header = Object.entries(meta).filter(([, value]) => value).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n");
  download(`${slug || section}.md`, `---\n${header}\n---\n\n${body}`);
};
filter.onchange = renderList;
element("new").onclick = () => edit();
element("back").onclick = () => run("Loading posts…", () => refresh());
element("save").onclick = () => save().catch(report);
element("logout").onclick = () => run("Signing out…", async () => { await request("logout", {}); location.replace("/admin/"); });
function apply(action: string, message: string) {
  void run("Updating posts…", async () => {
    await request(action, { id: current?.id, version: current?.version });
    const updating = library.hosted && (action === "unpublish" || (action === "publish" && field("published").value <= today()));
    await refresh(updating ? "Saved to GitHub. Check the Netlify deploy before sharing the link." : message);
  });
}
form.onsubmit = event => {
  event.preventDefault();
  const scheduled = field("published").value > today();
  const warning = library.hosted ? " Published text and images will remain in public Git history." : "";
  if (confirm(`${scheduled ? "Schedule" : "Publish"} /${field("section").value}/${field("slug").value}/?` + warning))
    apply("publish", scheduled ? "Post scheduled." : "Post published.");
};
element("unpublish").onclick = () => {
  const warning = library.hosted ? " Past versions remain in public Git history." : "";
  if (confirm("Remove this post from the site and cancel any scheduled version? The draft will stay here." + warning)) apply("unpublish", "Post returned to drafts.");
};
element("delete").onclick = () => {
  if (confirm("Permanently delete this draft and its revisions?")) apply("delete", "Draft deleted.");
};
element("preview").onclick = () => {
  if (!form.reportValidity()) return;
  void run("Building private preview…", async () => {
    const { html } = await request<{html: string}>("preview", { id: current?.id, version: current?.version });
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'), node => node.outerHTML).join("");
    dialog.querySelector("iframe")!.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:">${styles}${html}`;
    status(library.hosted ? "Private Markdown preview. Published styling may differ." : "Private preview ready.");
    dialog.showModal();
  });
};
void refresh().catch(report);
