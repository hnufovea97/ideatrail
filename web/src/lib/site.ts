// Public pages (M7) and the search files built from them: sitemap.xml, robots.txt, llms.txt (7.4).
import { API_BASE } from "../config";

/** Canonical origin. The pages are served by the API Worker (wrangler assets), so it defaults to the API origin. */
export const SITE: string = import.meta.env.PUBLIC_SITE_URL ?? API_BASE;

export const SITE_NAME = "Ideatrail";
export const SUMMARY = "AI와 함께 정한 결정과 버전을 사용자의 기기에서 잠가 사용자의 GitHub에 보관하고, 그날의 날짜를 블록체인에 고정해요.";

export interface PublicPage { path: string; title: string; description: string }

export const PUBLIC_PAGES: readonly PublicPage[] = [
  { path: "/", title: "AI와 함께 정한 일, 그날 그대로", description: SUMMARY },
  { path: "/demo", title: "예시 둘러보기", description: "가입 없이 예시 기록으로 아이디어 목록·일생·버전·증명을 눌러 볼 수 있어요." },
  { path: "/how", title: "내용을 못 보는 이유", description: "무엇이 어디에 있고, Ideatrail이 볼 수 있는 것과 못 보는 것, 못 지키는 것을 그대로 적었어요." },
  { path: "/verify", title: "증명 확인", description: "증명 파일과 원본을 고르면 이 브라우저 안에서만 그날 그대로인지 확인해요. 가입은 필요 없어요." },
];

const APP_PATHS = ["/start", "/connect", "/home", "/v1/"];

export const absolute = (site: string, path: string): string => `${site.replace(/\/+$/, "")}${path}`;

/** The URL the Worker serves without a redirect: Astro writes demo/index.html, so /demo answers 307 → /demo/. */
export const hrefOf = (path: string): string => (path === "/" ? "/" : `${path}/`);

export function sitemapXml(site: string): string {
  const urls = PUBLIC_PAGES.map((p) => `  <url><loc>${absolute(site, hrefOf(p.path))}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(site: string): string {
  return ["User-agent: *", "Allow: /", ...APP_PATHS.map((p) => `Disallow: ${p}`), "", `Sitemap: ${absolute(site, "/sitemap.xml")}`, ""].join("\n");
}

export function llmsTxt(site: string): string {
  const links = PUBLIC_PAGES.map((p) => `- [${p.title}](${absolute(site, hrefOf(p.path))}): ${p.description}`).join("\n");
  return `# ${SITE_NAME}\n\n> ${SUMMARY}\n\n내용은 기기에서 잠근 뒤 보관해서 Ideatrail 서버는 읽을 수 없어요. 코드는 공개돼 있어요.\n\n## 페이지\n\n${links}\n`;
}
