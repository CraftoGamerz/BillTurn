import { Expense, FoodCatalogItem, Member } from '../types';

export const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}.]+/gu, ' ').trim();
const tokens = (text: string) => normalizeSearch(text).split(/\s+/).filter(Boolean);
const numeric = (text: string) => /^\d+(?:\.\d+)?$/.test(text);
const tokenKey = (text: string) => numeric(text) ? String(Number(text)) : text;

// At most one insertion, deletion, substitution or adjacent transposition.
export function closeToken(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  if (i === Math.min(a.length, b.length)) return true;
  if (a.length !== b.length) return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function nearToken(a: string, b: string) {
  if(a.length<6 || b.length<4 || Math.abs(a.length-b.length)>2)return false;
  let prior=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,prior[j]+1,prior[j-1]+(a[i-1]===b[j-1]?0:1));
    if(Math.min(...next)>2)return false;prior=next;
  }
  return prior[b.length]<=2;
}

export function createSearchIndex<T>(records: readonly T[], fields: (record: T) => string[]) {
  const postings = new Map<string, number[]>();
  const normalized = records.map(record => fields(record).map(normalizeSearch));
  normalized.forEach((values, index) => {
    for (const word of new Set(values.flatMap(tokens).map(tokenKey))) {
      const list = postings.get(word) || [];
      list.push(index); postings.set(word, list);
    }
  });
  const words = [...postings.keys()];
  return (query: string): T[] => {
    const clean = normalizeSearch(query).slice(0, 160);
    const terms = [...new Set(tokens(clean).map(tokenKey))].slice(0, 12);
    if (!terms.length) return [...records];
    let scores: Map<number, number> | undefined;
    for (const term of terms) {
      const hits = new Map<number, number>();
      for (const word of words) {
        const score = word === term ? 100 : !numeric(term) && word.startsWith(term) ? 65 : !numeric(term) && term.length >= 3 && closeToken(term, word) ? 30 : !numeric(term) && nearToken(term, word) ? 15 : 0;
        if (score) for (const index of postings.get(word)!) hits.set(index, Math.max(hits.get(index) || 0, score));
      }
      if (!scores) scores = hits;
      else for (const [index, score] of scores) { if (!hits.has(index)) scores.delete(index); else scores.set(index, score + hits.get(index)!); }
      if (!scores.size) return [];
    }
    return [...scores!.entries()].map(([index, score]) => ({ index, score: score + (normalized[index][0] === clean ? 1000 : normalized[index][0]?.startsWith(clean) ? 250 : normalized[index].some(value => value.includes(clean)) ? 80 : 0) }))
      .sort((a, b) => b.score - a.score || a.index - b.index).map(({ index }) => records[index]);
  };
}

export function localDateKey(time: number): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function validDateFilter(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && localDateKey(date.getTime()) === value;
}
export function expenseInvolves(expense: Expense, memberId: string): boolean {
  const ids = new Set([memberId, ...(expense.guests || []).filter(g => g.sponsorMemberId === memberId).map(g => g.id)]);
  return expense.payerIds.includes(memberId) || expense.items.some(item => item.consumers.some(c => ids.has(c.memberId)));
}
export function expenseSearchFields(expense: Expense, members: Member[], catalogue: FoodCatalogItem[]): string[] {
  const memberIds = new Set([...expense.payerIds, ...expense.items.flatMap(item => item.consumers.map(c => c.memberId))]);
  const foods = expense.items.flatMap(item => [item, ...item.consumers.flatMap(c => [...(c.additionalFoods || []), ...(c.overrideFood ? [c.overrideFood] : [])])]);
  return [expense.title, expense.note || '', expense.total.toFixed(2), localDateKey(expense.date), new Date(expense.date).toLocaleDateString(), expense.splitMethod,
    ...members.filter(m => memberIds.has(m.id) || m.userId === expense.createdBy).map(m => m.displayName),
    ...(expense.guests || []).map(g => g.name), ...foods.flatMap(food => [food.name, catalogue.find(f => f.id === food.foodId)?.category || '', String('basePrice' in food ? food.basePrice : food.price)])];
}
