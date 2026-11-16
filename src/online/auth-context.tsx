import { createContext,useContext,useMemo,useState,type PropsWithChildren } from "react";
import { signIn } from "./api";
import type { Session } from "./types";

type AuthValue={
  session:Session|null;
  login:(username:string,password:string)=>Promise<void>;
  logout:()=>void;
};
const Context=createContext<AuthValue|null>(null);
export function AuthProvider({children}:PropsWithChildren){
  const [session,setSession]=useState<Session|null>(null);
  const value=useMemo<AuthValue>(()=>({
    session,
    login:async(username,password)=>setSession(await signIn(username,password)),
    logout:()=>setSession(null),
  }),[session]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuth():AuthValue {
  const value=useContext(Context);
  if(!value)throw new Error("AuthProvider required");
  return value;
}
