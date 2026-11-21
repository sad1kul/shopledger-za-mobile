import { Stack } from "expo-router";
import { useCallback,useEffect,useState } from "react";
import { AppState,ActivityIndicator,StyleSheet,Text,View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "../src/online/auth-context";
import { getDemoStatus } from "../src/demo/database";
import { trialTimeLabel,type TrialStatus } from "../src/demo/trial";

export default function RootLayout(){
  const [status,setStatus]=useState<TrialStatus|null>(null);
  const [error,setError]=useState<string|null>(null);
  const refresh=useCallback(async()=>{
    try{const next=await getDemoStatus();setStatus(next);setError(null);}
    catch(reason){setStatus(null);setError(reason instanceof Error?reason.message:"Unable to open local demo data");}
  },[]);
  useEffect(()=>{
    const initial=setTimeout(()=>{void refresh()},0);
    const interval=setInterval(()=>{void refresh()},30_000);
    const subscription=AppState.addEventListener("change",state=>{if(state==="active")void refresh()});
    return ()=>{clearTimeout(initial);clearInterval(interval);subscription.remove()};
  },[refresh]);
  const blocked=error!==null||status?.state!=="active";
  return <SafeAreaProvider>
    {blocked?<View style={styles.lock}>
      <Text style={styles.logo}>ShopLedger ZA</Text>
      <Text style={styles.title}>{error?"Demo unavailable":!status?"Preparing demo…":status.state==="expired"?"Trial period ends":"Check device date and time"}</Text>
      {error?<Text style={styles.description}>{error}</Text>:!status?<ActivityIndicator color="#164FBD" size="large"/>:
        <Text style={styles.description}>{status.state==="expired"?
          "Your seven-day evaluation is complete. ShopLedger ZA is now locked. Your records remain on this phone. Contact Sadik to discuss full access.":
          "The device clock appears to have moved backward. Turn on automatic date and time, then reopen the app."}</Text>}
      <View style={{alignItems:"center",marginTop:20,gap:7}}><Text style={{fontSize:14,color:"#102F66",fontWeight:"900"}}>An app by Sadik</Text><Text style={styles.fine}>ShopLedger ZA · Offline evaluation</Text></View>
    </View>:
      <AuthProvider>
        <View style={{flex:1}}>
          <View style={styles.ribbon}><Text style={styles.ribbonText}>7-DAY DEMO  ·  {trialTimeLabel(status.remainingMs)}  ·  Data saved only on this phone</Text></View>
          <Stack screenOptions={{headerShown:false,animation:"fade"}}/>
        </View>
      </AuthProvider>}
  </SafeAreaProvider>;
}
const styles=StyleSheet.create({
 lock:{flex:1,backgroundColor:"#F5F8FC",justifyContent:"center",alignItems:"center",padding:28,gap:18},
 logo:{fontSize:22,fontWeight:"900",color:"#12336C"},
 title:{fontSize:27,fontWeight:"900",color:"#142339",textAlign:"center"},
 description:{fontSize:16,color:"#64748B",textAlign:"center",lineHeight:24,maxWidth:420},
 fine:{fontSize:12,color:"#8291A5",marginTop:20},
 ribbon:{backgroundColor:"#EDF4FF",paddingVertical:7,paddingHorizontal:12,alignItems:"center"},
 ribbonText:{color:"#154387",fontWeight:"700",fontSize:11,textAlign:"center"}
});
