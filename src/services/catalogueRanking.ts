import { Expense, FoodCatalogItem } from '../types';

const normalizedName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
export function contextualPicks(catalogue: FoodCatalogItem[], expenses: Expense[], when: number, memberId: string, userId?: string) {
  const target = new Date(when), weekday = target.getDay();
  const end = new Date(target.getFullYear(),target.getMonth(),target.getDate()+1).getTime();
  const previousWeek = new Date(target.getFullYear(), target.getMonth(), target.getDate() - 7);
  const previousWeekEnd = new Date(target.getFullYear(), target.getMonth(), target.getDate() - 6).getTime();
  const lastWeekIds = new Set<string>();
  const scores = new Map<string,{score:number;weekday:number;recent:number}>();
  const byName = new Map<string,string|null>();
  for(const food of catalogue){const n=normalizedName(food.name);byName.set(n,byName.has(n)?null:food.id);}
  const ids = new Set(catalogue.map(f=>f.id));
  const recent = [...new Map(expenses.map(e=>[e.id,e])).values()].filter(e=>!e.isUtility && e.kind!=='loan' && e.date<end && end-e.date<=56*86400000).sort((a,b)=>b.date-a.date).slice(0,400);
  for(const expense of recent){
    const age=Math.max(0,(end-expense.date)/86400000),same=new Date(expense.date).getDay()===weekday;
    const personal=expense.createdBy===userId || expense.items.some(i=>i.consumers.some(c=>c.memberId===memberId));
    const seen=new Set<string>();
    const add=(id:string|null,name:string)=>{const key=id&&ids.has(id)?id:byName.get(normalizedName(name));if(key)seen.add(key);};
    for(const item of expense.items){add(item.foodId,item.name);for(const consumer of item.consumers){if(consumer.overrideFood)add(consumer.overrideFood.foodId,consumer.overrideFood.name);for(const extra of consumer.additionalFoods||[])add(extra.foodId,extra.name);}}
    for(const id of seen){if(expense.date >= previousWeek.getTime() && expense.date < previousWeekEnd)lastWeekIds.add(id);const previous=scores.get(id)||{score:0,weekday:0,recent:0};scores.set(id,{score:previous.score+Math.pow(.5,age/14)*(same?6:1)*(personal?1.5:1),weekday:previous.weekday+(same?1:0),recent:previous.recent+1});}
  }
  return catalogue.filter(f=>f.isActive).map(food=>{const score=scores.get(food.id);return {food,score:score?.score||0,lastWeek:lastWeekIds.has(food.id),reason:lastWeekIds.has(food.id)?'Same day last week':score?.weekday?`Recent ${target.toLocaleDateString('en',{weekday:'long'})} pattern`:score?.recent?'Picked in the last 8 weeks':'From your catalogue'};}).sort((a,b)=>Number(b.lastWeek)-Number(a.lastWeek)||b.score-a.score||a.food.name.localeCompare(b.food.name));
}
type UsageExpense = Pick<Expense, 'items' | 'createdAt' | 'date' | 'isUtility'>;

// Input is the viewer's already-authorized history, never a room-wide fetch.
// One expense counts once, regardless of consumer count or purchased quantity.
export function rankCatalogueByUsage(catalogue: FoodCatalogItem[], expenses: UsageExpense[]): FoodCatalogItem[] {
  const byId = new Map(catalogue.map(food => [food.id, food]));
  const byName = new Map<string, string | null>();
  const usage = new Map<string, { count: number; latest: number }>();
  for (const food of catalogue) {
    const name = normalizedName(food.name);
    byName.set(name, byName.has(name) ? null : food.id);
  }
  for (const expense of expenses) {
    if (expense.isUtility) continue;
    const seen = new Set<string>();
    const record = (foodId: string | null, name: string) => {
      const id = foodId && byId.has(foodId) ? foodId : byName.get(normalizedName(name));
      if (id) seen.add(id);
    };
    for (const item of expense.items) {
      record(item.foodId, item.name);
      for (const consumer of item.consumers) {
        if (consumer.overrideFood) record(consumer.overrideFood.foodId, consumer.overrideFood.name);
        for (const extra of consumer.additionalFoods || []) record(extra.foodId, extra.name);
      }
    }
    const latest = Number.isFinite(expense.createdAt) ? expense.createdAt : (Number.isFinite(expense.date) ? expense.date : 0);
    for (const id of seen) {
      const previous = usage.get(id);
      usage.set(id, { count: (previous?.count || 0) + 1, latest: Math.max(previous?.latest || 0, latest) });
    }
  }
  return [...catalogue].sort((a, b) => {
    const left = usage.get(a.id), right = usage.get(b.id);
    return (right?.count || 0) - (left?.count || 0)
      || (right?.latest || 0) - (left?.latest || 0)
      || normalizedName(a.name).localeCompare(normalizedName(b.name))
      || a.category.localeCompare(b.category)
      || a.id.localeCompare(b.id);
  });
}
