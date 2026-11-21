import { Redirect } from "expo-router";
import { ShieldCheck,Sparkles,Store,LockKeyhole } from "lucide-react-native";
import { useEffect,useState } from "react";
import { ActivityIndicator,KeyboardAvoidingView,Platform,ScrollView,Text,View,useWindowDimensions } from "react-native";
import { useAuth } from "../src/online/auth-context";
import { isDemoConfigured } from "../src/demo/database";
import { C,S,Field,Button,Notice } from "../src/online/ui";

export default function Login(){
  const {session,login,setup}=useAuth();
  const {width}=useWindowDimensions();
  const [configured,setConfigured]=useState<boolean|null>(null);
  const [storeName,setStoreName]=useState("");
  const [displayName,setDisplayName]=useState("");
  const [username,setUsername]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  useEffect(()=>{let active=true;isDemoConfigured().then(x=>{if(active)setConfigured(x)}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to open store")});return ()=>{active=false}},[]);
  if(session)return <Redirect href="/home"/>;
  async function submit(){
    if(busy)return;setError("");setBusy(true);
    try{
      if(configured===false)await setup({storeName,displayName,username,password});
      else await login(username,password);
    }catch(e){setError(e instanceof Error?e.message:"Unable to continue")}
    finally{setBusy(false)}
  }
  const firstRun=configured===false;
  return <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={{flex:1,backgroundColor:C.bg}}>
    <ScrollView contentContainerStyle={{flexGrow:1,alignItems:"center",justifyContent:"center",paddingVertical:32,paddingHorizontal:18}} keyboardShouldPersistTaps="handled">
      <View style={{width:"100%",maxWidth:width>760?490:430,gap:16}}>
        <View style={{alignItems:"center",gap:6,marginBottom:4}}>
          <View style={{width:62,height:62,borderRadius:18,backgroundColor:C.navy,alignItems:"center",justifyContent:"center"}}><Store color="#FFFFFF" size={33}/></View>
          <Text style={{fontSize:31,fontWeight:"900",color:C.navy}}>ShopLedger ZA</Text>
          <Text style={{fontSize:14,color:C.muted}}>Your shop. Your products. Your pace.</Text>
        </View>
        <View style={{backgroundColor:C.white,padding:25,borderRadius:22,borderWidth:1,borderColor:C.line,gap:5}}>
          <View style={{flexDirection:"row",alignItems:"center",gap:9,marginBottom:7}}>
            {firstRun?<Sparkles size={22} color={C.blue}/>:<LockKeyhole size={22} color={C.blue}/>}
            <Text style={{fontSize:21,fontWeight:"900",color:C.text}}>{firstRun?"Set up your demo store":"Welcome back"}</Text>
          </View>
          <Text style={[S.muted,{lineHeight:20,marginBottom:14}]}>{firstRun?
            "A completely fresh workspace. No products, customers or sales have been added for you. Make it your own.":
            "Sign in with the administrator or staff account you created on this phone."}</Text>
          {firstRun&&<>
            <Field label="Store name" value={storeName} onChangeText={setStoreName} placeholder="e.g. My Corner Shop"/>
            <Field label="Your name" value={displayName} onChangeText={setDisplayName} placeholder="Store administrator"/>
          </>}
          <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder={firstRun?"Choose a username":"Username"}/>
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" placeholder={firstRun?"Choose any non-empty password":"Password"}/>
          {error?<Notice message={error}/>:null}
          {configured===null?<ActivityIndicator color={C.blue}/>:
            <Button label={busy?"Please wait…":firstRun?"Start my 7-day demo":"Sign in"} disabled={busy||!username||!password||(firstRun&&(!storeName.trim()||!displayName.trim()))} onPress={()=>void submit()}/>}
          {firstRun&&<View style={{flexDirection:"row",gap:8,marginTop:12,alignItems:"center"}}><ShieldCheck size={18} color={C.green}/><Text style={[S.muted,{flex:1}]}>Only saved on this device. No account registration or internet connection.</Text></View>}
        </View>
        <View style={{alignItems:"center",gap:5}}>
          <Text style={{color:C.navy,fontSize:13,fontWeight:"800"}}>An app by Sadik</Text>
          <Text style={{color:C.muted,fontSize:11,textAlign:"center"}}>7-day offline evaluation · Data stays on this phone · Not a production register</Text>
        </View>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}
