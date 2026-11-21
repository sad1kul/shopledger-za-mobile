import { Redirect,useFocusEffect } from "expo-router";
import { useCallback,useState } from "react";
import { Text,View,useWindowDimensions } from "react-native";
import { api,money } from "../src/online/api";
import { useAuth } from "../src/online/auth-context";
import type { DailyReport } from "../src/online/types";
import { C,Panel,Page,S,Notice,Loading,RefreshAction,AdminOnly } from "../src/online/ui";

export default function Reports(){
  const {session}=useAuth();const {width}=useWindowDimensions();const wide=width>=760;
  const [data,setData]=useState<DailyReport|null>(null);const [loading,setLoading]=useState(false);const [error,setError]=useState("");
  const reload=useCallback(async()=>{
    if(session?.user.role!=="ADMIN")return;
    setLoading(true);setError("");
    try{setData(await api<DailyReport>("/reports/daily",session.token))}
    catch(e){setError(e instanceof Error?e.message:"Could not load daily report")}
    finally{setLoading(false)}
  },[session]);
  useFocusEffect(useCallback(()=>{void reload()},[reload]));
  if(!session)return <Redirect href="/"/>;
  return <Page title="Reports" action={<RefreshAction onPress={()=>void reload()}/>}>
    <Text style={[S.title,{marginBottom:6}]}>Daily Sales Report</Text>
    <Text style={[S.muted,{marginBottom:16}]}>On-device SQLite totals for the South African business day (Africa/Johannesburg).</Text>
    <AdminOnly>
      {error?<Notice message={error}/>:null}
      {loading&&<Loading/>}
      {data&&<><Text style={[S.section,{marginBottom:13}]}>{data.date}</Text>
        {data.cashCount+data.creditCount===0&&<Panel style={{backgroundColor:C.pale}}><Text style={[S.section,{marginBottom:6}]}>No sales yet</Text><Text style={S.muted}>This report starts at zero. Your first cash or customer-account sale will appear here automatically.</Text></Panel>}
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}>
          {([["Total sales",money(data.totalCents)],["Cash sales",money(data.cashCents)],["Credit sales",money(data.creditCents)],["Outstanding credit",money(data.outstandingCents)],["Cash transactions",String(data.cashCount)],["Credit transactions",String(data.creditCount)],["Active products",String(data.activeProducts)]] as const).map(([title,value])=>
            <View key={title} style={{width:wide?"31%":"47%",minWidth:145,flexGrow:1}}><Panel><Text style={S.muted}>{title}</Text><Text style={{fontSize:22,fontWeight:"900",color:C.navy,marginTop:10}}>{value}</Text></Panel></View>)}
        </View>
        <Panel><Text style={S.section}>Report notes</Text><Text style={[S.muted,{marginTop:10}]}>Sales totals are separate from repayments. Outstanding credit is a current balance, not today’s credit sales. Voided sales are excluded from totals. VAT invoice reporting, emailed reports and cash drawer reconciliation are not included in this demo.</Text></Panel>
      </>}
    </AdminOnly>
  </Page>;
}
