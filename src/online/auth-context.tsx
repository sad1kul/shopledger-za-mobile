import { createContext,useContext,useMemo,useState,type PropsWithChildren } from "react";
import { api,signIn,body } from "./api";
import type { Session } from "./types";
import { resetLocalSessions } from "../demo/local-api";

type SetupInput={storeName:string;displayName:string;username:string;password:string};
type AuthValue={
  session:Session|null;
  login:(username:string,password:string)=>Promise<void>;
  setup:(input:SetupInput)=>Promise<void>;
  logout:()=>void;
};
const Context=createContext<AuthValue|null>(null);
export function AuthProvider({children}:PropsWithChildren){
  const [session,setSession]=useState<Session|null>(null);
  const value=useMemo<AuthValue>(()=>({
    session,
    login:async(username,password)=>setSession(await signIn(username,password)),
    setup:async(input)=>setSession(await api<Session>("/auth/setup",null,body(input))),
    logout:()=>{resetLocalSessions();setSession(null)},
  }),[session]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuth():AuthValue {
  const value=useContext(Context);
  if(!value)throw new Error("AuthProvider required");
  return value;
}
