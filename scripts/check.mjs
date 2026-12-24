// 품질 검사 하나로 끝내기: npm run check
//   (기본)   바뀐 파일을 보고, 문서뿐이면 건너뛴다
//   --full   범위와 관계없이 전부 실행
//   --scope  범위(docs|code)만 출력. CI가 설치 여부를 정할 때 쓴다
// 통과한 단계는 한 줄, 실패한 단계는 출력의 끝부분만 보여 준다.
import { execFileSync, spawnSync } from "node:child_process";
import { scopeOf } from "./scope.mjs";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const list = (out) => out.split("\0").filter(Boolean);

function changedFiles() {
  try {
    const base = git("merge-base", process.env.CHECK_BASE || "origin/main", "HEAD").trim();
    return [
      ...list(git("diff", "--name-only", "--no-renames", "-z", base)),
      ...list(git("ls-files", "--others", "--exclude-standard", "-z")),
    ];
  } catch {
    return null;
  }
}

const args = process.argv.slice(2);
const scope = args.includes("--full") ? "code" : scopeOf(changedFiles());

if (args.includes("--scope")) {
  console.log(scope);
  process.exit(0);
}
if (scope === "docs") {
  console.log("ok: 문서만 바뀌어 코드 검사를 건너뜀 (전부 돌리려면 --full)");
  process.exit(0);
}

const steps = [
  ["타입", "npm run typecheck"],
  ["린트", "npm run lint"],
  ["테스트", "npm test"],
  ["빌드", "npm run build"],
];

for (const [name, command] of steps) {
  const start = Date.now();
  const r = spawnSync(command, { shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) {
    const tail = `${r.stdout ?? ""}${r.stderr ?? ""}`.trimEnd().split("\n").slice(-40).join("\n");
    console.error(`실패: ${name} (${command})\n${tail}`);
    process.exit(1);
  }
  console.log(`ok: ${name} (${((Date.now() - start) / 1000).toFixed(1)}초)`);
}
