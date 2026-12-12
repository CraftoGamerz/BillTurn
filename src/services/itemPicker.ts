import { ExpenseConsumer } from '../types';
export interface PickerFood { foodId: string | null; name: string; price: number; }
export const pickerKey = (food: PickerFood) => food.foodId ? `id:${food.foodId}` : `name:${food.name}`;
export function pickerPrice(text: string): number | null {
  if (!/^\d+(?:[.,]\d{0,2})?$/.test(text.trim())) return null;
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) && value >= 0 && value <= 10000000 ? Math.round(value * 100) / 100 : null;
}
/** Apply only to the selected item consumers. Never duplicate extras or reset quantities. */
export function applyPickerFoods(consumers: ExpenseConsumer[], targets: string[], initial: PickerFood[], selected: PickerFood[]): ExpenseConsumer[] {
  const removed = new Set(initial.filter(food => !selected.some(pick => pickerKey(pick) === pickerKey(food))).map(pickerKey));
  return consumers.map(consumer => {
    if (!targets.includes(consumer.memberId)) return consumer;
    const extras = (consumer.additionalFoods || []).filter(food => !removed.has(pickerKey(food)));
    for (const source of selected) {
      const pick: PickerFood = { foodId: source.foodId, name: source.name, price: source.price };
      const index = extras.findIndex(food => pickerKey(food) === pickerKey(pick));
      if (index < 0) extras.push({ ...pick, quantity: 1 });
      else extras[index] = { ...extras[index], ...pick };
    }
    return { ...consumer, additionalFoods: extras };
  });
}
export function uniqueSmartPicks<T extends {food: {id: string}}>(predictions: T[], catalogue: {id: string}[], limit = 5): T[] {
  const visible = new Set(catalogue.slice(0, 5).map(food => food.id));
  return predictions.filter(pick => !visible.has(pick.food.id)).slice(0, limit);
}
