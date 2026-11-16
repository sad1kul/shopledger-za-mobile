import { Redirect,useFocusEffect } from "expo-router";
import { useCallback,useState } from "react";
import { Pressable,Text,View,useWindowDimensions } from "react-native";
import { api,body } from "../src/online/api";
import { useAuth } from "../src/online/auth-context";
import type { User } from "../src/online/types";
import { C,Panel,Page,S,Field,Button,Notice,RefreshAction,AdminOnly } from "../src/online/ui";

export default function Users(){
  const {session}=useAuth();const {width}=useWindowDimensions();const wide=width>=850;
  const [users,setUsers]=useState<User[]>([]);const [username,setUsername]=useState("");
  const [displayName,setDisplayName]=useState("");const [password,setPassword]=useState("");
  const [role,setRole]=useState<"CASHIER"|"ADMIN">("CASHIER");
  const [error,setError]=useState("");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
  const token=session?.token||"";
  const reload=useCallback(async()=>{
    if(session?.user.role!=="ADMIN")return;
    try{setUsers(await api<User[]>("/users",token))}
    catch(e){setError(e instanceof Error?e.message:"Could not load users")}
  },[session,token]);
  useFocusEffect(useCallback(()=>{void reload()},[reload]));
  async function create(){
    if(!session||busy)return;
    setBusy(true);setError("");setMessage("");
    try{await api("/users",token,body({username,displayName,password,role}));setUsername("");setDisplayName("");setPassword("");setRole("CASHIER");setMessage("Staff member created.");await reload()}
    catch(e){setError(e instanceof Error?e.message:"Could not create user")}
    finally{setBusy(false)}
  }
  async function toggle(user:User){
    if(!session||busy)return;
    setBusy(true);setError("");setMessage("");
    try{await api("/users/"+user.id,token,{method:"PATCH",body:JSON.stringify({active:!user.active})});await reload()}
    catch(e){setError(e instanceof Error?e.message:"Could not update account")}
    finally{setBusy(false)}
  }
  if(!session)return <Redirect href="/"/>;
  return <Page title="Users" action={<RefreshAction onPress={()=>void reload()}/>}>
    <Text style={[S.title,{marginBottom:6}]}>Staff Users</Text>
    <Text style={[S.muted,{marginBottom:16}]}>Only administrators create and manage staff. There is no registration screen.</Text>
    <AdminOnly>
      {error?<Notice message={error}/>:null}{message?<Notice message={message} isError={false}/>:null}
      <View style={{flexDirection:wide?"row":"column",gap:15,alignItems:"flex-start"}}>
        <View style={{width:wide?"52%":"100%"}}><Panel><Text style={[S.section,{marginBottom:12}]}>Existing users</Text>
          {users.map(user=><View key={user.id} style={{borderBottomColor:C.line,borderBottomWidth:1,paddingVertical:13,gap:4}}>
            <View style={{flexDirection:"row",justifyContent:"space-between",gap:8}}><Text style={{fontWeight:"800",color:C.text}}>{user.displayName}</Text><Text style={S.muted}>{user.role}</Text></View>
            <Text style={S.muted}>@{user.username} · {user.active?"Active":"Disabled"}</Text>
            {user.id!==session.user.id&&<Pressable onPress={()=>void toggle(user)} disabled={busy} style={{alignSelf:"flex-start",paddingVertical:7}}><Text style={{color:user.active?C.red:C.green,fontWeight:"700"}}>{user.active?"Disable account":"Enable account"}</Text></Pressable>}
          </View>)}
        </Panel></View>
        <View style={{width:wide?"45%":"100%"}}><Panel>
          <Text style={[S.section,{marginBottom:10}]}>Create staff account</Text>
          <Field label="Full name" value={displayName} onChangeText={setDisplayName} placeholder="Staff member"/>
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="cashier01"/>
          <Field label="Temporary password (12+ characters)" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"/>
          <Text style={[S.text,{fontWeight:"700",marginBottom:8}]}>Role</Text>
          <View style={{flexDirection:"row",gap:8,marginBottom:14}}>{(["CASHIER","ADMIN"] as const).map(x=><Pressable key={x} onPress={()=>setRole(x)} style={{padding:12,borderRadius:10,flex:1,borderWidth:1,borderColor:role===x?C.blue:C.line,backgroundColor:role===x?C.pale:C.white}}><Text style={{textAlign:"center",color:C.navy,fontWeight:"800"}}>{x==="CASHIER"?"Cashier":"Admin"}</Text></Pressable>)}</View>
          <Button label={busy?"Creating…":"Create User"} disabled={busy||!username||!displayName||password.length<12} onPress={()=>void create()}/>
        </Panel></View>
      </View>
    </AdminOnly>
  </Page>;
}
