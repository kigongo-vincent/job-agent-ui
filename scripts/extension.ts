/**
 * The browser extension's version, package and store release. The version in
 * extension/manifest.json is the only one: the app, the download and the store
 * all follow it.
 *
 *   pnpm extension bump [patch|minor|major]   raise the version
 *   pnpm extension check <git ref>            fail if it changed without a new version
 *   pnpm extension pack                       write the store's zip to dist-extension/
 *   pnpm extension publish                    send it to the Chrome Web Store
 */
import { execFileSync } from "node:child_process";
import { createSign } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";

const root = process.cwd();
const folder = join(root, "extension");
const manifestPath = join(folder, "manifest.json");
type Manifest = { version: string; content_scripts: { matches: string[] }[] };
const manifest = () => JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;

const parts = (v: string) => [0, 1, 2].map((i) => Number(v.split(".")[i] ?? 0));
const newer = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)];
  const at = x.findIndex((n, i) => n !== y[i]);
  return at >= 0 && x[at]! > y[at]!;
};

const table = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = (data: Buffer) => {
  let c = 0xffffffff;
  for (const byte of data) c = table[(c ^ byte) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** A zip with no dates in it, so the same files always give the same bytes. */
function zip(files: { name: string; data: Buffer }[]) {
  const bodies: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const { name, data } of files) {
    const packed = deflateRawSync(data, { level: 9 });
    const title = Buffer.from(name);
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0); // version needed
    about.writeUInt16LE(8, 4); // deflate
    about.writeUInt16LE(0x21, 8); // 1 January 1980
    about.writeUInt32LE(crc32(data), 10);
    about.writeUInt32LE(packed.length, 14);
    about.writeUInt32LE(data.length, 18);
    about.writeUInt16LE(title.length, 22);
    const place = Buffer.alloc(14);
    place.writeUInt32LE(offset, 10);
    bodies.push(Buffer.from("PK\x03\x04", "latin1"), about, title, packed);
    index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), about, place, title);
    offset += 30 + title.length + packed.length;
  }
  const list = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...bodies, list, end]);
}

/** The download is a folder to load by hand. The store wants bare files, and only the live site. */
export function packExtension(forStore = false) {
  const files = readdirSync(folder)
    .filter((name) => !name.startsWith("."))
    .sort()
    .map((name) => ({ name, data: readFileSync(join(folder, name)) }));
  if (!forStore) return zip(files.map((f) => ({ ...f, name: `extension/${f.name}` })));
  const live = manifest();
  for (const script of live.content_scripts)
    script.matches = script.matches.filter((m) => !m.includes("//localhost"));
  const data = Buffer.from(JSON.stringify(live, null, 2));
  return zip(files.map((f) => (f.name === "manifest.json" ? { ...f, data } : f)));
}

function bump(size = "patch") {
  const at = ["major", "minor", "patch"].indexOf(size);
  if (at < 0) throw new Error("Say patch, minor or major.");
  const text = readFileSync(manifestPath, "utf8");
  const old = manifest().version;
  const next = parts(old).map((n, i) => (i < at ? n : i === at ? n + 1 : 0)).join(".");
  writeFileSync(manifestPath, text.replace(`"version": "${old}"`, `"version": "${next}"`));
  console.log(`${old} → ${next}`);
}

function check(ref?: string) {
  if (!ref) throw new Error("Say which commit to compare with.");
  const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" });
  if (!git("diff", "--name-only", ref, "--", "extension").trim()) return console.log("No changes.");
  const before = (JSON.parse(git("show", `${ref}:./extension/manifest.json`)) as Manifest).version;
  const now = manifest().version;
  if (!newer(now, before))
    throw new Error(`extension/ changed, but its version is still ${now}. Run: pnpm extension bump`);
  console.log(`${before} → ${now}`);
}

async function publish() {
  const { CWS_SERVICE_ACCOUNT: account, CWS_PUBLISHER_ID: publisher, CWS_ITEM_ID: item } = process.env;
  if (!account || !publisher || !item)
    return console.log("The store isn't set up yet (see docs/extension-store.md), so nothing was published.");

  const key = JSON.parse(account) as { client_email: string; private_key: string };
  const encode = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const claim = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: key.client_email,
    scope: "https://www.googleapis.com/auth/chromewebstore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 600,
  })}`;
  const signature = createSign("RSA-SHA256").update(claim).sign(key.private_key, "base64url");
  const call = async <T>(url: string, init: RequestInit): Promise<T> => {
    const res = await fetch(url, init);
    if (!res.ok) throw new Error(`${new URL(url).pathname}: ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  };
  const { access_token } = await call<{ access_token: string }>("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${claim}.${signature}`,
    }),
  });

  const name = `v2/publishers/${publisher}/items/${item}`;
  const store = "https://chromewebstore.googleapis.com";
  const headers = { Authorization: `Bearer ${access_token}` };
  type Revision = { distributionChannels?: { crxVersion?: string }[] };
  type Status = {
    publishedItemRevisionStatus?: Revision;
    submittedItemRevisionStatus?: Revision;
    lastAsyncUploadState?: string;
  };
  const status = () => call<Status>(`${store}/${name}:fetchStatus`, { headers });

  const { version } = manifest();
  const has = await status();
  const known = [has.publishedItemRevisionStatus, has.submittedItemRevisionStatus]
    .flatMap((r) => r?.distributionChannels ?? [])
    .map((c) => c.crxVersion ?? "0");
  if (known.some((v) => !newer(version, v))) return console.log(`The store already has ${known.join(" and ")}.`);

  let { uploadState } = await call<{ uploadState?: string }>(`${store}/upload/${name}:upload`, {
    method: "POST",
    headers,
    body: new Uint8Array(packExtension(true)),
  });
  for (let n = 0; uploadState === "IN_PROGRESS" && n < 30; n++) {
    await new Promise((r) => setTimeout(r, 2000));
    uploadState = (await status()).lastAsyncUploadState;
  }
  if (uploadState !== "SUCCEEDED") throw new Error(`The upload ended as ${uploadState}.`);
  await call(`${store}/${name}:publish`, { method: "POST", headers });
  console.log(`${version} was sent for review. Chrome updates everyone once it's approved.`);
}

if (process.argv[1]?.endsWith("extension.ts")) {
  const [, , command, option] = process.argv;
  const pack = () => {
    mkdirSync(join(root, "dist-extension"), { recursive: true });
    const to = join("dist-extension", `njia-${manifest().version}.zip`);
    writeFileSync(join(root, to), packExtension(true));
    console.log(to);
  };
  const run = { bump: () => bump(option), check: () => check(option), pack, publish }[command ?? ""];
  try {
    if (!run) throw new Error("Say bump, check, pack or publish.");
    await run();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  }
}
