// DOM wiring for /verify. The checking itself is verify-page.ts (tested); this only reads the chosen files and prints.
import { browserExplorers } from "./proof/explorers";
import { PUBLIC } from "./public-copy";
import { MAX_PROOF_BYTES, checkProof, folderFiles, tooLarge } from "./verify-page";

const c = PUBLIC.verify;

export function wireVerify(doc: Document): void {
  const form = doc.getElementById("verify-form") as HTMLFormElement | null;
  if (!form) return;
  const bundle = doc.getElementById("bundle") as HTMLInputElement;
  const file = doc.getElementById("content-file") as HTMLInputElement;
  const folder = doc.getElementById("content-folder") as HTMLInputElement;
  const hint = doc.getElementById("folder-hint") as HTMLElement;
  const need = doc.getElementById("verify-need") as HTMLElement;
  const out = doc.getElementById("verify-result") as HTMLElement;
  const button = form.querySelector("button[type=submit]") as HTMLButtonElement;
  const label = button.textContent ?? "";

  for (const radio of form.querySelectorAll<HTMLInputElement>("input[name=kind]")) {
    radio.addEventListener("change", () => {
      const many = radio.value === "folder" && radio.checked;
      file.hidden = many;
      folder.hidden = !many;
      hint.hidden = !many;
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const many = !folder.hidden;
    const proofFile = bundle.files?.[0];
    const chosen = many ? [...(folder.files ?? [])] : [...(file.files ?? [])].slice(0, 1);
    if (!proofFile || chosen.length === 0) {
      need.textContent = c.needBoth;
      return;
    }
    if (tooLarge(chosen) || proofFile.size > MAX_PROOF_BYTES) {
      need.textContent = proofFile.size > MAX_PROOF_BYTES ? c.notJson : c.tooLarge;
      return;
    }
    need.textContent = "";
    out.className = "result";
    out.replaceChildren();
    button.disabled = true;
    button.textContent = button.dataset.checking ?? label;
    try {
      const content = many ? await folderFiles(chosen) : new Uint8Array(await chosen[0].arrayBuffer());
      const r = await checkProof(await proofFile.text(), content, browserExplorers((u, init) => fetch(u, init)));
      show(doc, out, r.verdict, r.title, r.body, r.time);
    } catch {
      out.className = "result bad";
      out.replaceChildren();
      need.textContent = c.readFailed; // unreadable or vanished file, or out of memory
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
}

function show(doc: Document, out: HTMLElement, verdict: string, title: string, body: string, time: string | null): void {
  out.className = `result ${verdict}`;
  out.replaceChildren();
  if (verdict === "ok") {
    const seal = doc.createElement("span");
    seal.className = "seal";
    seal.textContent = c.seal;
    out.append(seal);
  }
  const h = doc.createElement("h3");
  h.textContent = title;
  const p = doc.createElement("p");
  p.textContent = body;
  out.append(h, p);
  if (time) {
    const t = doc.createElement("p");
    t.className = "sub";
    t.textContent = c.blockTime(time);
    out.append(t);
  }
}
