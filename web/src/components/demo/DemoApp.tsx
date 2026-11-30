// /demo (7.1): the real dashboard parts over example data — no keys, no server, no GitHub (UX설계 ⓪).
import { useEffect, useState } from "preact/hooks";
import { Home } from "../home/Home";
import type { SourceTools } from "../home/VersionDetail";
import { fromHex } from "../../lib/commit";
import { demoModel, type DemoModel, type DemoOriginal } from "../../lib/demo/data";
import type { VersionStore } from "../../lib/engine-list";
import type { VersionView } from "../../lib/model/read-model";
import { lineDiff } from "../../lib/versions/diff";
import type { Source } from "../../lib/versions/source";
import { PUBLIC } from "../../lib/public-copy";

/** Preferences live in memory only: the demo leaves nothing behind in the browser. */
function memoryStore(): VersionStore {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}

export function demoSource(originals: ReadonlyMap<string, DemoOriginal>, v: VersionView, previous: VersionView | null): Source {
  const o = originals.get(v.recordId);
  if (!o) return { kind: "failed" };
  const before = previous ? originals.get(previous.recordId) : undefined;
  return {
    kind: "ready",
    original: { kind: "opened", same: true, files: [{ path: o.path, bytes: new TextEncoder().encode(o.text) }], nonce: fromHex(o.nonceHex), manifest: false },
    diff: before ? { lines: lineDiff(before.text, o.text) } : null,
  };
}

const NOW = new Date("2026-11-30T09:00:00Z"); // fixed so "n일 전" reads the same on every visit

export default function DemoApp() {
  const [model, setModel] = useState<DemoModel | null>(null);
  const [store] = useState(memoryStore);
  useEffect(() => { void demoModel().then(setModel); }, []);
  if (!model) return <p class="sub" role="status">{PUBLIC.demo.loading}</p>;
  const tools: SourceTools = {
    load: async (v, previous) => demoSource(model.originals, v, previous),
    connect: { phase: "idle", error: null, start: () => {} },
    tick: 0,
  };
  return <Home ideas={model.ideas} tools={tools} userId="demo" store={store} now={NOW} onRename={async () => {}} />;
}
