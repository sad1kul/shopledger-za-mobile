import { Redirect,router,useFocusEffect } from "expo-router";
import { Receipt,RefreshCw,RotateCcw,ShieldCheck,ShoppingCart } from "lucide-react-native";
import { useCallback,useState } from "react";
import { Alert,Pressable,Text,TextInput,View,useWindowDimensions } from "react-native";
import { api,body,money } from "../src/online/api";
import { useAuth } from "../src/online/auth-context";
import type { Sale } from "../src/online/types";
import { C,Panel,Page,S,Notice,Button,Loading,RefreshAction } from "../src/online/ui";

type Detail=Sale & {lines:{name:string;sku:string|null;quantity:number;unitPriceCents:number;lineTotalCents:number}[]};

export default function Sales(){
  const {session}=useAuth();const {width}=useWindowDimensions();const wide=width>=850;
  const [sales,setSales]=useState<Sale[]>([]);
  const [detail,setDetail]=useState<Detail|null>(null);
  const [selected,setSelected]=useState<string|null>(null);
  const [reason,setReason]=useState("");
  const [loading,setLoading]=useState(false);const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");const [message,setMessage]=useState("");
  const token=session?.token||"",admin=session?.user.role==="ADMIN";
  const reload=useCallback(async()=>{
    if(!token)return;
    setLoading(true);
    try{setSales(await api<Sale[]>("/sales",token))}
    catch(e){setError(e instanceof Error?e.message:"Could not load sales")}
    finally{setLoading(false)}
  },[token]);
  const open=useCallback(async(id:string)=>{
    setSelected(id);setDetail(null);setError("");
    try{setDetail(await api<Detail>("/sales/"+id,token))}
    catch(e){setError(e instanceof Error?e.message:"Could not open sale")}
  },[token]);
  useFocusEffect(useCallback(()=>{void reload()},[reload]));
  function confirmVoid(){
    if(!session||!detail||detail.status==="voided"||busy)return;
    const id=detail.id;
    Alert.alert("Void this sale?","This will remove the sale from daily sales totals and restore tracked stock. Credit sales also reverse the customer charge when the balance allows it.",[
      {text:"Keep sale",style:"cancel"},
      {text:"Void sale",style:"destructive",onPress:()=>{void (async()=>{
        setBusy(true);setError("");setMessage("");
        try{
          await api("/sales/"+id+"/void",session.token,body({reason:reason.trim()||"Voided by administrator"}));
          setReason("");setMessage("Sale voided. Stock, customer balances and reports have been adjusted.");
          await reload();await open(id);
        }catch(e){setError(e instanceof Error?e.message:"Unable to void sale")}
        finally{setBusy(false)}
      })();}}
    ]);
  }
  if(!session)return <Redirect href="/"/>;
  const count=sales.filter(s=>s.status!=="voided").length;
  return <Page title="Sales History" action={<RefreshAction onPress={()=>void reload()}/>}>
    <Text style={[S.title,{marginBottom:6}]}>Sales history</Text>
    <Text style={[S.muted,{marginBottom:16}]}>{count} completed sales · Stored only on this device. Voided transactions stay visible for audit purposes.</Text>
    {message?<Notice message={message} isError={false}/>:null}{error?<Notice message={error}/>:null}
    <View style={{flexDirection:wide?"row":"column",gap:15,alignItems:"flex-start"}}>
      <View style={{width:wide?"50%":"100%"}}><Panel>
        <View style={[S.row,{justifyContent:"space-between",marginBottom:12}]}>
          <Text style={S.section}>Transactions</Text><Pressable accessibilityLabel="Reload sales" onPress={()=>void reload()}><RefreshCw size={19} color={C.blue}/></Pressable>
        </View>
        {loading&&<Loading/>}
        {!loading&&!sales.length&&<View style={{alignItems:"center",paddingVertical:28,gap:11}}>
          <View style={{backgroundColor:C.pale,borderRadius:16,padding:15}}><Receipt size={31} color={C.blue}/></View>
          <Text style={{fontSize:18,fontWeight:"800",color:C.text}}>No sales yet</Text>
          <Text style={[S.muted,{textAlign:"center"}]}>Create your first product, then record a cash or credit sale.</Text>
          <Button label="Go to checkout" icon={ShoppingCart} onPress={()=>router.push("/sell")}/>
        </View>}
        {sales.map(sale=><Pressable key={sale.id} onPress={()=>void open(sale.id)}
          accessibilityRole="button" style={{padding:13,backgroundColor:selected===sale.id?C.pale:C.white,borderWidth:1,borderColor:selected===sale.id?C.blue:C.line,borderRadius:12,marginBottom:9,gap:6}}>
          <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8}}>
            <Text style={{fontWeight:"800",color:C.text,flex:1}}>{sale.receiptNumber}</Text>
            <Text style={{fontWeight:"900",color:sale.status==="voided"?C.muted:C.navy}}>{money(sale.totalCents)}</Text>
          </View>
          <View style={{flexDirection:"row",justifyContent:"space-between",gap:8}}>
            <Text style={S.muted}>{new Date(sale.createdAt).toLocaleString("en-ZA")}</Text>
            <Text style={{fontSize:12,fontWeight:"800",color:sale.status==="voided"?C.red:C.green}}>{sale.status==="voided"?"VOIDED":sale.paymentMethod==="CASH"?"CASH":"CUSTOMER ACCOUNT"}</Text>
          </View>
        </Pressable>)}
      </Panel></View>
      <View style={{width:wide?"48%":"100%"}}><Panel>
        {!selected?<View style={{alignItems:"center",paddingVertical:26,gap:10}}><Receipt size={32} color={C.muted}/><Text style={S.muted}>Select a transaction to view its details.</Text></View>:
          !detail?<Loading/>:<>
            <View style={{flexDirection:"row",alignItems:"center",gap:9,marginBottom:10}}>
              <Receipt size={24} color={C.blue}/><Text style={S.section}>{detail.receiptNumber}</Text>
            </View>
            <Text style={S.muted}>{new Date(detail.createdAt).toLocaleString("en-ZA")} · {detail.paymentMethod==="CASH"?"Cash":"Customer account"}</Text>
            {detail.customerName&&<Text style={[S.text,{marginTop:8}]}>Customer: {detail.customerName}</Text>}
            {detail.status==="voided"&&<View style={{marginVertical:10,padding:12,backgroundColor:"#FFF0EF",borderRadius:10}}>
              <Text style={{color:C.red,fontWeight:"800"}}>VOIDED — excluded from reports</Text>
              {detail.voidReason&&<Text style={S.muted}>{detail.voidReason}</Text>}
            </View>}
            <View style={{marginTop:17,marginBottom:10}}><Text style={S.section}>Items</Text></View>
            {detail.lines.map((line,i)=><View key={i} style={{borderBottomColor:C.line,borderBottomWidth:1,paddingVertical:10,gap:4}}>
              <View style={{flexDirection:"row",justifyContent:"space-between",gap:10}}>
                <Text style={[S.text,{fontWeight:"700",flex:1}]}>{line.name}</Text>
                <Text style={{color:C.navy,fontWeight:"800"}}>{money(line.lineTotalCents)}</Text>
              </View>
              <Text style={S.muted}>{line.quantity} × {money(line.unitPriceCents)}{line.sku?" · "+line.sku:""}</Text>
            </View>)}
            <View style={{flexDirection:"row",justifyContent:"space-between",paddingVertical:14,alignItems:"center"}}>
              <Text style={S.section}>Total</Text><Text style={{fontSize:26,color:C.blue,fontWeight:"900"}}>{money(detail.totalCents)}</Text>
            </View>
            {admin&&detail.status!=="voided"&&<>
              <View style={{flexDirection:"row",gap:8,alignItems:"center",marginBottom:10}}>
                <ShieldCheck size={18} color={C.green}/><Text style={[S.muted,{flex:1}]}>Corrections are recorded as voids, never erased.</Text>
              </View>
              <TextInput style={[S.field,{marginBottom:10}]} value={reason} onChangeText={setReason} placeholder="Reason for void (optional)"/>
              <Button label={busy?"Working…":"Void this sale"} icon={RotateCcw} color={C.red} disabled={busy} onPress={confirmVoid}/>
            </>}
          </>}
      </Panel></View>
    </View>
  </Page>;
}
