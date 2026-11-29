const BILIBILI_CARD_API_URL = 'https://api.bilibili.com/x/web-interface/card';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function fetchBilibiliUserLevel(uid: string): Promise<number | null> {
  if (!/^\d+$/.test(uid)) {
    throw new Error(`Invalid account UID: ${uid}`);
  }

  const response = await fetch(`${BILIBILI_CARD_API_URL}?mid=${encodeURIComponent(uid)}`, {
    credentials: 'omit',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch Bilibili user card for ${uid}: ${response.status}`);
  }

  const result: unknown = await response.json();
  if (!isRecord(result) || result.code !== 0) {
    return null;
  }

  const data = result.data;
  if (!isRecord(data) || !isRecord(data.card) || !isRecord(data.card.level_info)) {
    return null;
  }

  const level = data.card.level_info.current_level;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 6) {
    return null;
  }

  return level;
}
