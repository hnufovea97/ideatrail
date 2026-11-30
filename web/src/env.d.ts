/// <reference types="astro/client" />
interface ImportMetaEnv {
  readonly PUBLIC_API_BASE?: string;
  readonly PUBLIC_SITE_URL?: string; // canonical origin of the public pages (defaults to PUBLIC_API_BASE)
  readonly PUBLIC_TEST_HOOKS?: string; // "1" only in E2E builds (playwright.config.ts)
}
