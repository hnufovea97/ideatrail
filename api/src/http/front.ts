/**
 * Front door for every request (production runs this Worker before static assets):
 * plain-http visits go to https, /v1/ goes to the API, everything else to the static pages.
 * HSTS rides on every https answer so browsers stop trying http after the first visit.
 */
export const HSTS = "max-age=31536000";

interface FrontEnv {
  APP_ORIGIN: string;
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
}

type Handler = (req: Request) => Response | Promise<Response>;

function cameOverHttp(req: Request): boolean {
  return new URL(req.url).protocol === "http:" || req.headers.get("x-forwarded-proto") === "http";
}

function withHsts(res: Response): Response {
  const out = new Response(res.body, res);
  out.headers.set("strict-transport-security", HSTS);
  return out;
}

export async function front(req: Request, env: FrontEnv, api: Handler): Promise<Response> {
  const onHttps = env.APP_ORIGIN.startsWith("https://");
  if (!onHttps) return api(req);
  if (cameOverHttp(req)) {
    const to = new URL(req.url);
    to.protocol = "https:";
    to.port = "";
    return new Response(null, { status: 308, headers: { location: to.toString() } });
  }
  const isApi = new URL(req.url).pathname.startsWith("/v1/");
  const res = isApi || !env.ASSETS ? await api(req) : await env.ASSETS.fetch(req);
  return withHsts(res);
}
