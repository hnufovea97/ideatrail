import { SITE, sitemapXml } from "../lib/site";

export const GET = () => new Response(sitemapXml(SITE), { headers: { "Content-Type": "application/xml; charset=utf-8" } });
