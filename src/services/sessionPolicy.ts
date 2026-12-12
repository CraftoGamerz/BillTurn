import {ApiError} from './apiError';
export const invalidSession = (error: any) => ['auth/user-disabled', 'auth/user-token-expired', 'auth/invalid-user-token', 'auth/user-not-found'].includes(error?.code);

export function createAuthQueue() {
  let pending: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const result = pending.catch(() => undefined).then(work);
    pending = result;
    return result;
  };
}

export async function withDeadline<T>(work: Promise<T>, milliseconds = 12000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Connection timed out. Check your connection and retry.')), milliseconds);
    })]);
  } finally { if (timer) clearTimeout(timer); }
}

export async function signOutProviders(firebase: () => Promise<void>, google: () => Promise<void>) {
  const [primary] = await Promise.allSettled([firebase(), google()]);
  if (primary.status === 'rejected') throw primary.reason;
}

// Native Firebase owns persistence/refresh. Never retry permissions or network errors.
export async function authenticatedRequest(auth: any, send: (token: string) => Promise<any>, expire: () => Promise<void>) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again.');
  const unchanged = () => auth.currentUser === user;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await user.getIdToken(attempt === 1);
      if (!unchanged()) throw new Error('The signed-in account changed. Please retry.');
      const response = await send(token);
      if (!unchanged()) throw new Error('The signed-in account changed. Please retry.');
      if (response.status === 401) {
        if (!attempt) continue;
        await expire();
        throw new Error('Your session expired. Please sign in again.');
      }
      let body:any;
      try {body=await response.json();} catch {body=null;}
      if (!response.ok) {
        const code=typeof body?.error?.code==='string'?body.error.code:response.status===404?'service-not-deployed':response.status===403?'permission-denied':response.status===429?'resource-exhausted':'service-error';
        const fallback:Record<number,string>={403:'Admin has restricted this action. Contact your room admin.',404:'This action is not available yet. Ask your admin to activate the service.',429:'Too many requests. Wait a minute before trying again.'};
        throw new ApiError(code,(typeof body?.error?.message==='string'&&body.error.message)||fallback[response.status]||'Could not save. Please retry.',response.status);
      }
      if(!body || !Object.prototype.hasOwnProperty.call(body,'result'))throw new Error('The response could not be confirmed. Retry the same saved request.');
      return body.result;
    }
  } catch (error) {
    if (invalidSession(error) && unchanged()) await expire();
    throw error;
  }
}
