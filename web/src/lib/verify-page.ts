// /verify (7.3): everything happens in this browser. Files are read locally; only the two block explorers are asked
// for the block at the receipt's height (no file, no fingerprint is sent). The Ideatrail server is never called.
import { PUBLIC, verifyLine } from "./public-copy";
import { verifyBundleDetail, type BundleFile, type Verdict } from "./proof/bundle";
import type { Explorers } from "./proof/confirm";

export interface CheckResult { verdict: Verdict; title: string; body: string; time: string | null }

const bytesOf = async (f: Blob) => new Uint8Array(await f.arrayBuffer());

/** A chosen folder: paths relative to the folder itself (its own name dropped), as the engine recorded them. */
export async function folderFiles(files: readonly File[]): Promise<BundleFile[]> {
  return Promise.all(files.map(async (f) => ({ path: f.webkitRelativePath.split("/").slice(1).join("/") || f.name, content: await bytesOf(f) })));
}

export async function checkProof(bundleText: string, content: Uint8Array | readonly BundleFile[], explorers: Explorers): Promise<CheckResult> {
  let bundle: unknown;
  try {
    bundle = JSON.parse(bundleText);
  } catch {
    return { verdict: "bad", title: verifyLine("bad", null).title, body: PUBLIC.verify.notJson, time: null };
  }
  const d = await verifyBundleDetail(bundle, content, explorers);
  return { verdict: d.verdict, ...verifyLine(d.verdict, d.height), time: d.time };
}
