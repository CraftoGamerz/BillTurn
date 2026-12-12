export const FEATURE_LABELS = { expenses: 'Expense changes', payments: 'Payments and settlements', tasks: 'Task changes', catalogue: 'Catalogue changes', joining: 'New room members', reminders: 'Unpaid reminders', exports: 'CSV export' } as const;
export type Feature = keyof typeof FEATURE_LABELS;
export type FeatureFlags = Partial<Record<Feature, boolean>>;
export function featureEnabled(feature: Feature, global: FeatureFlags = {}, room: FeatureFlags = {}, owner=false) {
  if(owner&&feature==='exports')return true;
  return (global[feature] === undefined || global[feature] === true) && ((owner&&feature!=='reminders') || room[feature] === undefined || room[feature] === true);
}
export function actionFeature(action: string): Feature | undefined {
  if (['createExpense','updateExpense','deleteExpense','anonymizeGuests'].includes(action)) return 'expenses';
  if (['createLoan','deleteLoan','createPayment','transitionPayment','settlePairRemainder'].includes(action)) return 'payments';
  if (action === 'exportCsv') return 'exports';
  if (action === 'advanceTask') return 'tasks';
}
export function restrictionMessage(feature?: Feature) {
  return feature ? `Admin has paused ${FEATURE_LABELS[feature].toLowerCase()} for now.` : 'Admin has restricted this action. Contact your room admin for access.';
}
