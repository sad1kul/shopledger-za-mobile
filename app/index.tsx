import { Redirect } from "expo-router";
import { useState } from "react";
import { ActivityIndicator,KeyboardAvoidingView,Platform,Text,View } from "react-native";
import { useAuth } from "../src/online/auth-context";
import { C,S,Field,Button,Notice } from "../src/online/ui";

export default function Login(){
  const {session,login}=useAuth();
  const [username,setUsername]=useState("");const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  if(session)return <Redirect href="/home"/>;
  async function submit(){if(busy)return;setError("");setBusy(true);try{await login(username,password);}catch(e){setError(e instanceof Error?e.message:"Sign in failed");}finally{setBusy(false)}}
  return <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={{flex:1,justifyContent:"center",alignItems:"center",padding:18,backgroundColor:C.bg}}>
    <View style={{backgroundColor:C.white,padding:26,borderRadius:22,borderWidth:1,borderColor:C.line,width:"100%",maxWidth:430,gap:6}}>
      <Text style={{fontSize:30,fontWeight:"900",color:C.navy,marginBottom:2}}>ShopLedger ZA</Text>
      <Text style={{color:C.muted,marginBottom:18}}>7-day offline demonstration · local device storage</Text>
      <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="Staff username"/>
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder="Password"/>
      {error?<Notice message={error}/>:null}
      <Button label={busy?"Signing in…":"Sign in"} disabled={busy||!username||!password} onPress={submit}/>
      {busy&&<ActivityIndicator color={C.blue}/>}
      <Text style={[S.muted,{textAlign:"center",marginTop:16}]}>Sample admin login: demo / demo. For evaluation only; do not enter real customer data.</Text>
    </View>
  </KeyboardAvoidingView>;
}
