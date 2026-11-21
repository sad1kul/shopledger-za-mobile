export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
export const CLOCK_ROLLBACK_TOLERANCE_MS = 5 * 60 * 1000;

export type TrialState = "active" | "expired" | "clock_error";
export type TrialStatus = {
  state: TrialState;
  startedAt: number;
  expiresAt: number;
  remainingMs: number;
};

export function evaluateTrial(startedAt:number,highestSeenAt:number,now:number): TrialStatus {
  if (![startedAt,highestSeenAt,now].every(Number.isSafeInteger) || startedAt <= 0 || highestSeenAt < startedAt) {
    return {state:"clock_error",startedAt,expiresAt:startedAt+TRIAL_DURATION_MS,remainingMs:0};
  }
  const expiresAt=startedAt + TRIAL_DURATION_MS;
  const remainingMs=Math.max(0,expiresAt-now);
  if(now >= expiresAt || highestSeenAt >= expiresAt){
    return {state:"expired",startedAt,expiresAt,remainingMs:0};
  }
  if(now+CLOCK_ROLLBACK_TOLERANCE_MS<highestSeenAt || now+CLOCK_ROLLBACK_TOLERANCE_MS<startedAt){
    return {state:"clock_error",startedAt,expiresAt,remainingMs};
  }
  return {state:"active",startedAt,expiresAt,remainingMs};
}

export function trialTimeLabel(remainingMs:number):string {
  if(remainingMs<=0) return "Expired";
  const hours=Math.ceil(remainingMs/3600000);
  const days=Math.floor(hours/24);
  const remainingHours=hours%24;
  if(days>0)return `${days}d ${remainingHours}h remaining`;
  return `${hours}h remaining`;
}
