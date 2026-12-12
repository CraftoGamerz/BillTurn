import { FoodCatalogItem } from '../types';

export const catalogueJson = (items: FoodCatalogItem[]) => JSON.stringify(items.map(({ id, name, category, defaultPrice, isActive }) =>
  ({ id, name, category, defaultPrice, isActive })).sort((a, b) => a.name.localeCompare(b.name)), null, 2);

export function parseCatalogueJson(text: string): Array<Omit<FoodCatalogItem, 'roomId' | 'id'> & { id?: string }> {
  if (text.length > 250000) throw new Error('JSON must be smaller than 250 KB.');
  let rows: unknown;
  try { rows = JSON.parse(text); } catch { throw new Error('Invalid JSON. Paste an array of catalogue items.'); }
  if (!Array.isArray(rows) || rows.length > 400) throw new Error('Use an array of at most 400 items.');
  const seen = new Set<string>();
  const ids = new Set<string>();
  return rows.map((row, index) => {
    if (!row || typeof row !== 'object') throw new Error(`Item ${index + 1} must be an object.`);
    const { id, name, category, defaultPrice, isActive = true } = row;
    if (typeof name !== 'string' || !name.trim() || name.length > 120 || typeof category !== 'string' || !category.trim() || category.length > 80)
      throw new Error(`Item ${index + 1} needs a name and category (max 120 / 80 characters).`);
    if (defaultPrice !== null && (typeof defaultPrice !== 'number' || !Number.isFinite(defaultPrice) || defaultPrice < 0 || defaultPrice > 10000000))
      throw new Error(`Item ${index + 1}: price must be a nonnegative number or null.`);
    if (typeof isActive !== 'boolean' || (id !== undefined && (typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id))))
      throw new Error(`Item ${index + 1}: invalid ID or active flag.`);
    const key = name.trim().replace(/\s+/g, ' ').toLowerCase();
    if (seen.has(key) || (id && ids.has(id))) throw new Error(`Duplicate catalogue item: ${name}`);
    seen.add(key); if (id) ids.add(id);
    return { ...(id ? { id } : {}), name: name.trim(), category: category.trim(), defaultPrice: defaultPrice === null ? null : Math.round(defaultPrice * 100) / 100, isActive };
  });
}
