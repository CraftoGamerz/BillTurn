/** Nested navigation state is absent until lazy navigators mount. */
export function activeActionRoute(state: any): string | null {
  const route = state?.routes?.[state.index ?? 0];
  if (!route) return null;
  return route.state ? activeActionRoute(route.state) || route.name : route.name;
}
export function showAddMenu(state: any): boolean {
  return ['Expenses','ExpensesList','Payments','Tasks','Profile','Admin'].includes(activeActionRoute(state) || '');
}
