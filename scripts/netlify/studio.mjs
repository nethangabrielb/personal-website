import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

import { handle } from "../studio/hosted.mjs";
import { authorize, InputError } from "../studio/posts.mjs";

const prefix = "/admin/api/";
const attrs = `Path=${prefix}; HttpOnly; Secure; SameSite=Lax`;
const sessionName = "__Secure-studio";
const loginName = "__Secure-studio-login";
const json = (status, error) => Response.json({ error }, { status });

function signature(value, secret) {
  return createHmac("sha256", secret).update("studio-v1:" + value).digest("base64url");
}

function cookie(request, name) {
  return request.headers.get("cookie")?.split(/;\s*/).find(entry => entry.startsWith(name + "="))?.slice(name.length + 1);
}

function redirect(location, value) {
  const headers = new Headers({ location });
  if (value) headers.set("Set-Cookie", value + "; " + attrs);
  return new Response(null, { status: 303, headers });
}

async function route(request) {
  const { STUDIO_ORIGIN: origin, STUDIO_OWNER: owner, STUDIO_REPO_KEY: key,
    GITHUB_CLIENT_ID: client, GITHUB_CLIENT_SECRET: secret } = process.env;
  const url = new URL(request.url);
  if (!key || !client || !secret || !/^\d+$/.test(owner ?? "") || !origin || url.origin !== origin || url.protocol !== "https:")
    return json(503, "Studio is not configured for this domain.");
  const name = url.pathname.replace(/^\/(?:admin\/api|\.netlify\/functions\/studio)\//, "");
  const callback = origin + prefix + "callback";
  const get = request.method === "GET";
  if (name === "login" && get) {
    const state = randomUUID();
    const query = new URLSearchParams({ client_id: client, redirect_uri: callback, state });
    return redirect("https://github.com/login/oauth/authorize?" + query, `${loginName}=${state}; Max-Age=600`);
  }
  if (name === "callback" && get) {
    const state = cookie(request, loginName);
    const code = url.searchParams.get("code");
    if (!state || state !== url.searchParams.get("state") || !code) return redirect("/admin/?denied");
    const exchange = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ client_id: client, client_secret: secret, code, redirect_uri: callback }),
    });
    const grant = await exchange.json();
    if (!exchange.ok || !grant.access_token) return redirect("/admin/?denied");
    const profile = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${grant.access_token}` }, signal: AbortSignal.timeout(10000),
    });
    if (!profile.ok || String((await profile.json()).id) !== owner) return redirect("/admin/?denied");
    const value = owner + "." + (Date.now() + 28800000);
    return redirect("/admin/", `${sessionName}=${value}.${signature(value, secret)}; Max-Age=28800`);
  }
  const [user, expires, proof] = cookie(request, sessionName)?.split(".") ?? [];
  const expected = signature(user + "." + expires, secret);
  if (!proof || !/^\d+$/.test(expires) || Number(expires) <= Date.now() ||
      Buffer.byteLength(proof) !== expected.length || !timingSafeEqual(Buffer.from(proof), Buffer.from(expected)))
    return json(401, "Sign in with GitHub.");
  if ((!get && request.method !== "POST") || !authorize(owner, user, get ? origin : request.headers.get("origin"), origin))
    return json(403, "Access denied.");
  if (name === "logout" && !get) return Response.json({}, { headers: { "Set-Cookie": `${sessionName}=; Max-Age=0; ${attrs}` } });
  const result = await handle(name, request, key);
  return result instanceof Response ? result : Response.json(result);
}

export default async function studio(request) {
  let response;
  try { response = await route(request); }
  catch (error) {
    response = error instanceof InputError ? json(400, error.message) : json(502, "Studio request failed. Check GitHub access and retry.");
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
