import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { relative, resolve } from "node:path";

export interface FileTimestamps {
  created: number;
  updated: number;
}

interface GitRepoTimestamps {
  root: string;
  files: Map<string, FileTimestamps>;
}

const gitCache = new Map<string, GitRepoTimestamps | null>();

function loadGitTimestamps(cwd: string): GitRepoTimestamps | null {
  if (gitCache.has(cwd)) return gitCache.get(cwd)!;

  try {
    const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const files = new Map<string, FileTimestamps>();
    const output = execFileSync(
      "git",
      ["log", "--format=%x1e%ct", "--name-only", "--diff-filter=AMCR", "--no-merges"],
      {
        cwd: root,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      },
    );
    for (const commit of output.split("\x1e")) {
      const lines = commit.trim().split(/\r?\n/);
      const seconds = Number(lines[0]);
      if (!Number.isFinite(seconds) || seconds <= 0) continue;
      const ms = seconds * 1000;
      for (let i = 1; i < lines.length; i++) {
        const file = lines[i].trim();
        if (!file) continue;
        const current = files.get(file);
        if (!current) {
          files.set(file, { created: ms, updated: ms });
        } else {
          if (ms > current.updated) current.updated = ms;
          if (ms < current.created) current.created = ms;
        }
      }
    }
    const result = { root, files };
    gitCache.set(cwd, result);
    return result;
  } catch {
    // Non-git directories or shallow environments fall back to filesystem timestamps.
    gitCache.set(cwd, null);
    return null;
  }
}

export function getFileTimestamps(filePath: string, rootDir = process.cwd()): FileTimestamps {
  const fullPath = resolve(rootDir, filePath);
  const git = loadGitTimestamps(rootDir);
  if (git) {
    const relPath = relative(git.root, fullPath).replace(/\\/g, "/");
    const gitTimes = git.files.get(relPath);
    if (gitTimes) return gitTimes;
  }

  try {
    const stat = statSync(fullPath);
    const updated = stat.mtimeMs;
    const created = stat.birthtimeMs > 0 ? stat.birthtimeMs : updated;
    return { created, updated };
  } catch {
    return { created: 0, updated: 0 };
  }
}
