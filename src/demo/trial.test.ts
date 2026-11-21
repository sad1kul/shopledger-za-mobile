import {describe,expect,it} from "vitest";
import {evaluateTrial,TRIAL_DURATION_MS,trialTimeLabel} from "./trial";
const start=1_800_000_000_000;
describe("Seven-day local trial",()=>{
  it("starts on first launch and stays active until the seventh day",()=>{
    expect(evaluateTrial(start,start,start).state).toBe("active");
    expect(evaluateTrial(start,start,start+TRIAL_DURATION_MS-1).state).toBe("active");
    expect(evaluateTrial(start,start,start+TRIAL_DURATION_MS).state).toBe("expired");
  });
  it("blocks ordinary backward clock changes",()=>{
    expect(evaluateTrial(start,start+86400000,start+2000).state).toBe("clock_error");
    expect(evaluateTrial(start,start+86400000,start+86400000).state).toBe("active");
  });
  it("never unlocks once the highest observed time passed expiry",()=>{
    expect(evaluateTrial(start,start+TRIAL_DURATION_MS,start+1000).state).toBe("expired");
  });
  it("formats an understandable countdown",()=>{
    expect(trialTimeLabel(7*86400000)).toBe("7d 0h remaining");
    expect(trialTimeLabel(3600000)).toBe("1h remaining");
  });
});
