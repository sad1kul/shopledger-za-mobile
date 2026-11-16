import type { Session } from "./types";

/** Android emulator's host machine; override for real devices via EXPO_PUBLIC_API_URL. */
export const API_BASE=(process.env.EXPO_PUBLIC_API_URL||"http://10.0.2.2:3000/v1").replace(/\/$/,"");

export async function api<T>(path:string,token:string|null=null, init:RequestInit={}):Promise<T>{
  let response:Response;
  try {
    response=await fetch(API_BASE+path,{
      ...init,
      headers:{
        Accept:"application/json",
        ...(init.body?{"Content-Type":"application/json"}:{}),
        ...(token?{Authorization:`Bearer ${token}`}:{}),
        ...(init.headers||{}),
      }
    });
  } catch {
    throw new Error("Cannot reach the server. Check that the API is running and your device can reach it.");
  }
  const data:unknown=await response.json().catch(()=>null);
  if(!response.ok){
    const message=data && typeof data==="object" && "message" in data ? (data as {message:unknown}).message : "Request failed";
    throw new Error(Array.isArray(message)?message.join(", "):String(message));
  }
  return data as T;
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
