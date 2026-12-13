import { ExpenseConsumer } from '../types';
export interface PickerFood { foodId: string | null; name: string; price: number; }
export const pickerKey = (food: PickerFood) => food.foodId ? `id:${food.foodId}` : `name:${food.name}`;
export function pickerPrice(text: string): number | null {
  if (!/^\d+(?:[.,]\d{0,2})?$/.test(text.trim())) return null;
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) && value >= 0 && value <= 10000000 ? Math.round(value * 100) / 100 : null;
}
export const MAX_LINES=100;

export function removeLatest<T extends {foodId:string|null;lineId?:string;parentLineId?:string}>(items:T[],foodId:string){
  const index=items.map(item=>item.foodId).lastIndexOf(foodId);
  if(index<0)return items;
  const parent=items[index].lineId;
  return items.filter((_,i)=>i!==index).map(item=>{
    if(!parent||item.parentLineId!==parent)return item;
    const copy={...item};
    delete copy.parentLineId;
    return copy;
  });
}

/** Match by catalogue ID and occurrence so a second line never overwrites the first. */
export function applyPickerFoods(consumers: ExpenseConsumer[], targets: string[], initial: PickerFood[], selected: PickerFood[]): ExpenseConsumer[] {
  const groups=new Map<string,PickerFood[]>();
  const initialCounts=new Map<string,number>();
  for(const pick of initial){
    const key=pickerKey(pick);
    initialCounts.set(key,(initialCounts.get(key)||0)+1);
  }
  for(const pick of selected){
    const key=pickerKey(pick);
    const list=groups.get(key)||[];
    list.push(pick);
    groups.set(key,list);
  }
  return consumers.map(consumer=>{
    if(!targets.includes(consumer.memberId))return consumer;
    const seen=new Map<string,number>();
    const extras=(consumer.additionalFoods||[]).flatMap(food=>{
      const key=pickerKey(food),index=seen.get(key)||0;
      seen.set(key,index+1);
      const pick=groups.get(key)?.[index];
      if(pick)return [{...food,name:pick.name,price:pick.price}];
      return index<(initialCounts.get(key)||0)?[]:[food];
    });
    const added=new Map<string,number>();
    for(const pick of selected){
      const key=pickerKey(pick),index=added.get(key)||0;
      added.set(key,index+1);
      if(index>=(seen.get(key)||0))extras.push({foodId:pick.foodId,name:pick.name,price:pick.price,quantity:1});
    }
    return {...consumer,additionalFoods:extras};
  });
}
export function uniqueSmartPicks<T extends {food: {id: string}}>(predictions: T[], catalogue: {id: string}[], limit = 5): T[] {
  const visible = new Set(catalogue.slice(0, 5).map(food => food.id));
  return predictions.filter(pick => !visible.has(pick.food.id)).slice(0, limit);
}
