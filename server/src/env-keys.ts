/**
 * API keys from the environment, in order: NAME, then NAME_1, NAME_2, ... (each may also
 * hold several keys separated by commas). A key can be added as a variable of its own,
 * without knowing the value of the ones already set (Vercel never shows a secret again).
 * Empty values and doubles are left out.
 */
export function keysFromEnv(env: Record<string, string | undefined>, name: string): string[] {
  const pattern = new RegExp(`^${name}(_(\\d+))?$`);
  const names = Object.keys(env)
    .map((key) => ({ key, match: pattern.exec(key) }))
    .filter((entry) => entry.match)
    .sort((a, b) => order(a.match!) - order(b.match!))
    .map((entry) => entry.key);
  const keys = names.flatMap((key) => (env[key] ?? '').split(','));
  return [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
}

/** NAME counts as 0, NAME_1 as 1, NAME_2 as 2, ... */
function order(match: RegExpExecArray): number {
  return Number(match[2] ?? 0);
}
