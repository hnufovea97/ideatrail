// "지문이 뭔가요?" (UX설계 /demo, founder 2026-11-24): four rows computed at build time with the real fingerprint
// function — never written by hand. Fixed demo seeds so the page is the same on every build.
import { commit, fromHex, toHex } from "../commit";

export const FP_SHOWN = 12;
const SEED_A = "5eed".repeat(16);
const SEED_B = "a1b2".repeat(16);

export interface FpRow { label: string; input: string; nonceHex: string | null; full: string; shown: string }

const enc = (s: string) => new TextEncoder().encode(s);
const short = (hex: string) => `${hex.slice(0, FP_SHOWN)}…`;
const row = (label: string, input: string, nonceHex: string | null, full: string): FpRow => ({ label, input, nonceHex, full, shown: short(full) });

export async function fingerprintRows(): Promise<FpRow[]> {
  const withSeed = async (text: string, seed: string) => toHex(await commit(fromHex(seed), enc(text)));
  const plain = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc("안녕하세요"))));
  return [
    row("원문", "안녕하세요", SEED_A, await withSeed("안녕하세요", SEED_A)),
    row("느낌표 하나 추가", "안녕하세요!", SEED_A, await withSeed("안녕하세요!", SEED_A)),
    row("씨앗만 다름", "안녕하세요", SEED_B, await withSeed("안녕하세요", SEED_B)),
    row("씨앗 없는 보통 SHA-256", "안녕하세요", null, plain),
  ];
}
