import { SITE, robotsTxt } from "../lib/site";

export const GET = () => new Response(robotsTxt(SITE), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
