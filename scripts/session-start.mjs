// 클라우드 세션 시작 때 의존성만 준비한다. 로컬에서는 아무것도 하지 않는다.
import { spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";

const installed = "node_modules/.package-lock.json";
if (process.env.CLAUDE_CODE_REMOTE === "true") {
  const fresh =
    existsSync(installed) && statSync(installed).mtimeMs >= statSync("package-lock.json").mtimeMs;
  if (!fresh) {
    const r = spawnSync("npm ci --no-audit --no-fund", { shell: true, encoding: "utf8" });
    console.log(r.status === 0 ? "npm ci: ok" : `npm ci 실패\n${(r.stderr ?? "").slice(-1500)}`);
  }
}
