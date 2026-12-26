import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vite-plus/test";
import { getFileTimestamps } from "../src/lib/notes";

test("reads creation and update times for paths Git normally quotes", () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "astroscrap-")));
  const file = '日本語 "note".md';
  const dates = ["2025-01-01T00:00:00Z", "2025-02-01T00:00:00Z"];
  try {
    execFileSync("git", ["init", "-q"], { cwd });
    for (const date of dates) {
      writeFileSync(join(cwd, file), date);
      execFileSync("git", ["add", "."], { cwd });
      execFileSync(
        "git",
        [
          "-c",
          "user.name=Test",
          "-c",
          "user.email=test@example.com",
          "commit",
          "--no-gpg-sign",
          "-qm",
          date,
        ],
        {
          cwd,
          env: { ...process.env, GIT_COMMITTER_DATE: date },
        },
      );
    }
    expect(getFileTimestamps(file, cwd)).toEqual({
      created: Date.parse(dates[0]),
      updated: Date.parse(dates[1]),
    });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
