import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const readmePath = path.join(projectRoot, 'README.md');
const flagsApiUrl = 'https://bilibili-blocker.guoyunhe.me/api/flags';
const sectionHeading = '## 屏蔽规则';

interface FlagGroup {
  id: number;
  code: string;
  name: string;
  order: number;
}

interface FlagDefinition {
  code: string;
  name: string;
  description: string;
  group: FlagGroup | null;
}

function isFlagDefinition(value: unknown): value is FlagDefinition {
  if (typeof value !== 'object' || value === null) return false;
  const flag = value as Record<string, unknown>;
  const group = flag.group;
  const validGroup =
    group === null ||
    (typeof group === 'object' &&
      group !== null &&
      typeof (group as Record<string, unknown>).id === 'number' &&
      typeof (group as Record<string, unknown>).name === 'string' &&
      typeof (group as Record<string, unknown>).order === 'number');
  return (
    typeof flag.code === 'string' &&
    typeof flag.name === 'string' &&
    typeof flag.description === 'string' &&
    validGroup
  );
}

async function fetchFlagDefinitions(): Promise<FlagDefinition[]> {
  const response = await fetch(flagsApiUrl, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`Failed to fetch flags: HTTP ${response.status}`);
  }
  const result: unknown = await response.json();
  if (
    typeof result !== 'object' ||
    result === null ||
    !('data' in result) ||
    !Array.isArray(result.data) ||
    !result.data.every(isFlagDefinition)
  ) {
    throw new Error('Invalid flags API response');
  }
  return result.data;
}

function buildFlagsSection(flags: FlagDefinition[]): string {
  const groups = new Map<
    string,
    { name: string; order: number; id: number; flags: FlagDefinition[] }
  >();

  for (const flag of flags) {
    const key = flag.group ? String(flag.group.id) : 'ungrouped';
    const existing = groups.get(key);
    if (existing) {
      existing.flags.push(flag);
    } else {
      groups.set(key, {
        id: flag.group?.id ?? Number.MAX_SAFE_INTEGER,
        name: flag.group?.name ?? '未分组',
        order: flag.group?.order ?? Number.MAX_SAFE_INTEGER,
        flags: [flag],
      });
    }
  }

  return [...groups.values()]
    .toSorted((a, b) => a.order - b.order || a.id - b.id)
    .map((group) => {
      const items = group.flags.map((flag) => `- **${flag.name}**：${flag.description}`);
      return [`### ${group.name}`, '', ...items].join('\n');
    })
    .join('\n\n');
}

function updateReadmeFlagSection(readme: string, section: string): string {
  const headingIndex = readme.indexOf(sectionHeading);
  if (headingIndex === -1) {
    throw new Error(`Could not find "${sectionHeading}" section in README.md`);
  }
  const contentStart = headingIndex + sectionHeading.length;
  const nextHeadingIndex = readme.indexOf('\n## ', contentStart);
  const prefix = `${readme.slice(0, contentStart)}\n\n${section}\n`;
  if (nextHeadingIndex === -1) return prefix;
  return `${prefix}${readme.slice(nextHeadingIndex)}`;
}

async function main(): Promise<void> {
  const flags = await fetchFlagDefinitions();
  const readme = await readFile(readmePath, 'utf8');
  const section = buildFlagsSection(flags);
  const updated = updateReadmeFlagSection(readme, section);
  await writeFile(readmePath, updated);
  console.log(`Updated ${path.relative(projectRoot, readmePath)} with ${flags.length} flags`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
