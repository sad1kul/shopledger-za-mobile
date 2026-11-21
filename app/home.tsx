import { Redirect,router,useFocusEffect } from "expo-router";
import { BarChart3,Boxes,ShoppingCart,UsersRound,UserCog,WalletCards,Receipt,ArrowRight,Sparkles } from "lucide-react-native";
import { useCallback,useState } from "react";
import { Pressable,Text,View,useWindowDimensions } from "react-native";
import { api,money } from "../src/online/api";
import { useAuth } from "../src/online/auth-context";
import type { DailyReport } from "../src/online/types";
import { C,Panel,Page,S,Notice } from "../src/online/ui";

const actions=[
  {title:"Sell",detail:"Cash or customer account",route:"/sell",icon:ShoppingCart,color:C.green},
  {title:"Products",detail:"Live stock and pricing",route:"/products",icon:Boxes,color:C.blue},
  {title:"Credit Customers",detail:"Balances and repayments",route:"/customers",icon:UsersRound,color:"#C66A12"},
  {title:"Sales",detail:"History and voids",route:"/sales",icon:Receipt,color:"#0F6E83"},
  {title:"Reports",detail:"Daily store summary",route:"/reports",icon:BarChart3,color:"#6844BE",admin:true},
  {title:"Users",detail:"Admin-managed staff",route:"/users",icon:UserCog,color:"#394C6D",admin:true},
] as const;

export default function Home(){
  const {session}=useAuth();const {width}=useWindowDimensions();const wide=width>=760;
  const [report,setReport]=useState<DailyReport|null>(null);const [error,setError]=useState("");
  useFocusEffect(useCallback(()=>{
    if(!session||session.user.role!=="ADMIN")return;
    let active=true;
    api<DailyReport>("/reports/daily",session.token).then(x=>{if(active)setReport(x)}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Could not load report")});
    return ()=>{active=false};
  },[session]));
  if(!session)return <Redirect href="/"/>;
  const visible=actions.filter(x=>!("admin" in x)||session.user.role==="ADMIN");
  return <Page title="Dashboard">
    <View style={{marginBottom:16,gap:5}}>
      <Text style={S.title}>Welcome, {session.user.displayName}</Text>
      <Text style={S.muted}>{session.business.name} · {session.user.role==="ADMIN"?"Administrator":"Cashier"}</Text>
    </View>
    {session.user.role==="ADMIN"&&<Panel>
      <Text style={S.section}>Today’s activity</Text>
      {error?<Notice message={error}/>:null}
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:12,marginTop:12}}>
        {[["Sales",report?money(report.totalCents):"—"],["Cash",report?money(report.cashCents):"—"],["Credit sales",report?money(report.creditCents):"—"],["Outstanding",report?money(report.outstandingCents):"—"]].map(([title,value])=><View key={title} style={{minWidth:wide?170:"43%",flexGrow:1,backgroundColor:C.bg,borderRadius:12,padding:14}}><Text style={S.muted}>{title}</Text><Text style={{fontSize:19,fontWeight:"900",color:C.navy,marginTop:5}}>{value}</Text></View>)}
      </View>
    </Panel>}
    {report&&report.activeProducts===0&&session.user.role==="ADMIN"&&<Panel style={{backgroundColor:"#EDF4FF"}}><View style={[S.row,{marginBottom:8}]}><Sparkles color={C.blue} size={22}/><Text style={S.section}>Your store starts here</Text></View><Text style={[S.muted,{lineHeight:21,marginBottom:10}]}>Your catalog, customer accounts and sales history are empty. Add your first product to see your store come to life.</Text><Pressable onPress={()=>router.push("/products")} style={{flexDirection:"row",gap:7,alignItems:"center",alignSelf:"flex-start",paddingVertical:7}}><Text style={{color:C.blue,fontWeight:"900"}}>Add your first product</Text><ArrowRight color={C.blue} size={18}/></Pressable></Panel>}
    <Text style={[S.section,{marginVertical:12}]}>Quick actions</Text>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}>
      {visible.map(item=><Pressable key={item.route} accessibilityRole="button" onPress={()=>router.push(item.route as never)}
        style={{width:wide?"31%":"47%",minWidth:145,minHeight:145,flexGrow:1,backgroundColor:item.color,borderRadius:17,padding:20,justifyContent:"space-between"}}>
        <item.icon size={31} color="#FFFFFF"/><View><Text style={{fontSize:20,fontWeight:"900",color:"#FFFFFF"}}>{item.title}</Text><Text style={{fontSize:12,color:"#FFFFFF",opacity:0.9,marginTop:4}}>{item.detail}</Text></View>
      </Pressable>)}
    </View>
    <Panel style={{marginTop:20}}><View style={S.row}><WalletCards color={C.green} size={22}/><Text style={S.section}>Offline demonstration</Text></View><Text style={[S.muted,{marginTop:8}]}>Start with a blank store and build your own products, customer accounts and sales history. Everything is stored on this phone; the seven-day trial began when the app first opened.</Text></Panel>
    <View style={{alignItems:"center",paddingVertical:19,gap:4}}><Text style={{color:C.navy,fontWeight:"800",fontSize:13}}>App by Sadik</Text><Text style={[S.muted,{fontSize:11}]}>Simple tools for everyday selling</Text></View>
  </Page>;
}
