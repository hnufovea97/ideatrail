import { SITE, llmsTxt } from "../lib/site";

export const GET = () => new Response(llmsTxt(SITE), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
