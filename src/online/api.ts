import type {Session} from "./types";

// Public UI API stays the same; every request is handled locally, with no network usage.
export async function api<T>(path:string,token:string|null=null,init:RequestInit={}):Promise<T>{
  const {demoApi}=await import("../demo/local-api");
  return demoApi<T>(path,token,init);
}
export const signIn=(username:string,password:string)=>api<Session>("/auth/login",null,{method:"POST",body:JSON.stringify({username,password})});
export const money=(cents:number)=>`${cents<0?"-":""}R ${(Math.abs(cents)/100).toFixed(2)}`;
export const centsFromInput=(value:string):number|null=>{
  if(!/^\d+(\.\d{1,2})?$/.test(value.trim()))return null;
  const [whole,fraction=""]=value.trim().split(".");
  const amount=Number(whole)*100+Number(fraction.padEnd(2,"0"));
  return Number.isSafeInteger(amount)&&amount<=2_000_000_000?amount:null;
};
export const body=(data:unknown):RequestInit=>({method:"POST",body:JSON.stringify(data)});
