// Example data for /demo (UX설계 ⓪): shaped like model/read-model.ts builds it, with real fingerprints of the example
// texts so the proof journey and "증명 내보내기" behave like the real thing. No keys, no server, no GitHub.
import { commit, fromHex, toHex } from "../commit";
import { fingerprint, type AnchorView, type IdeaView, type StageView, type VersionView } from "../model/read-model";
import { ROUTINE_SLOTS, type Milestone, type RoutineSlot } from "../model/meta";
import type { StageNo } from "../model/stage";

export interface DemoOriginal { nonceHex: string; text: string; path: string }
export interface DemoModel { ideas: IdeaView[]; originals: ReadonlyMap<string, DemoOriginal> }

interface V { id: string; at: string; label: string; milestone: Milestone; anchor: AnchorView; height: number | null; path: string; text: string; seed: string }

const PLAN = "docs/기획.md";
const BUDGET: V[] = [
  { id: "01jdxm0a0000000000000000a1", at: "2026-11-03T09:12:00Z", label: "처음 생각", milestone: "idea", anchor: "confirmed", height: 975_755, path: PLAN, seed: "11",
    text: "# 가계부 앱\n\n- 영수증 사진만 찍으면 저절로 적히게\n- 한 달 끝에 어디에 많이 썼는지 한 줄로\n" },
  { id: "01jdxm0a0000000000000000a2", at: "2026-11-10T21:40:00Z", label: "기획 확정", milestone: "plan_decided", anchor: "confirmed", height: 976_802, path: PLAN, seed: "22",
    text: "# 가계부 앱\n\n- 영수증 사진만 찍으면 저절로 적히게\n- 한 달 끝에 어디에 많이 썼는지 한 줄로\n- 은행 연결은 하지 않기 (직접 찍은 것만)\n\n결정: 첫 버전은 휴대폰 웹으로만\n" },
  { id: "01jdxm0a0000000000000000a3", at: "2026-11-24T08:05:00Z", label: "첫 화면 완성", milestone: "none", anchor: "pending", height: null, path: PLAN, seed: "33",
    text: "# 가계부 앱\n\n- 영수증 사진만 찍으면 저절로 적히게\n- 한 달 끝에 어디에 많이 썼는지 한 줄로\n- 은행 연결은 하지 않기 (직접 찍은 것만)\n\n결정: 첫 버전은 휴대폰 웹으로만\n진행: 첫 화면과 사진 올리기 완성\n" },
];
const BOOK: V[] = [
  { id: "01jdxm0b0000000000000000b1", at: "2026-11-18T12:30:00Z", label: "처음 생각", milestone: "idea", anchor: "pending", height: null, path: "독서모임.md", seed: "44",
    text: "# 독서 모임 앱\n\n- 이번 달 책과 모임 날짜를 한 화면에\n" },
];

async function versionOf(rootId: string, v: V, prev: V | null): Promise<[VersionView, DemoOriginal]> {
  const nonceHex = v.seed.repeat(32);
  const commitment = toHex(await commit(fromHex(nonceHex), new TextEncoder().encode(v.text)));
  const view: VersionView = {
    recordId: v.id, rootId, parentIds: prev ? [prev.id] : [],
    server: { recordedAt: v.at, commitment, fingerprint: fingerprint(commitment), anchor: v.anchor, blockHeight: v.height, receipt: null, engineId: "demo", logSeq: "1", deletedMark: false },
    locked: {
      title: "", milestone: v.milestone, milestoneCertain: v.milestone !== "none", files: [{ path: v.path, size: v.text.length, original: true }], moreFiles: 0, mainFile: v.path,
      tags: [], routine: [], decided: null, deferred: null, turn: null, label: v.label,
    },
  };
  return [view, { nonceHex, text: v.text, path: v.path }];
}

const stage = (no: StageNo, reached: V[], estimated = false): StageView => ({
  no, reached: reached.length > 0, estimated, firstAt: reached[0]?.at ?? null, lastAt: reached.at(-1)?.at ?? null, recordIds: reached.map((v) => v.id), decided: null, deferred: null, turn: null,
});

async function ideaOf(o: { rootId: string; title: string; tags: string[]; visibility: "private" | "public"; stage: StageNo; list: V[]; stages: StageView[]; filled: RoutineSlot[] },
  originals: Map<string, DemoOriginal>): Promise<IdeaView> {
  const versions: VersionView[] = [];
  for (const [i, v] of o.list.entries()) {
    const [view, original] = await versionOf(o.rootId, v, o.list[i - 1] ?? null);
    versions.push({ ...view, locked: { ...view.locked, title: o.title, tags: o.tags } });
    originals.set(v.id, original);
  }
  return {
    rootId: o.rootId,
    server: { visibility: o.visibility, firstAt: o.list[0].at, lastAt: o.list.at(-1)!.at, versionCount: o.list.length },
    locked: {
      title: o.title, tags: o.tags, stagePreset: "build", stageNames: null, stage: o.stage, paused: false, stages: o.stages,
      routine: ROUTINE_SLOTS.map((slot) => ({ slot, filled: o.filled.includes(slot), estimated: false, recordId: o.filled.includes(slot) ? o.list[0].id : null, at: o.filled.includes(slot) ? o.list[0].at : null })),
    },
    versions: versions.reverse(), // newest first
  };
}

export async function demoModel(): Promise<DemoModel> {
  const originals = new Map<string, DemoOriginal>();
  const [b1, b2, b3] = BUDGET;
  const ideas = [
    await ideaOf({ rootId: "01jdxm0a00000000000000000r", title: "가계부 앱", tags: ["기획", "가계"], visibility: "private", stage: 4, list: BUDGET,
      stages: [stage(1, [b1]), stage(2, [b1, b2]), stage(3, [b2]), stage(4, [b3], true), stage(5, [])], filled: ["problem", "audience", "decision_reason"] }, originals),
    await ideaOf({ rootId: "01jdxm0b00000000000000000r", title: "독서 모임 앱", tags: ["모임"], visibility: "public", stage: 1, list: BOOK,
      stages: [stage(1, BOOK), stage(2, []), stage(3, []), stage(4, []), stage(5, [])], filled: ["problem"] }, originals),
  ];
  return { ideas, originals };
}
