import { Redirect,useFocusEffect } from "expo-router";
import { Plus,Search,WalletCards,ArrowDownLeft,ArrowUpRight } from "lucide-react-native";
import { randomUUID } from "expo-crypto";
import { useCallback,useEffect,useRef,useState } from "react";
import { Pressable,Text,TextInput,View,useWindowDimensions } from "react-native";
import { api,body,centsFromInput,money } from "../src/online/api";
import { useAuth } from "../src/online/auth-context";
import type { Customer,CustomerDetail } from "../src/online/types";
import { C,Panel,Page,S,Field,Button,Notice,Loading,RefreshAction } from "../src/online/ui";

export default function Customers(){
  const {session}=useAuth();const {width}=useWindowDimensions();const wide=width>=850;
  const [query,setQuery]=useState("");const [list,setList]=useState<Customer[]>([]);
  const [selected,setSelected]=useState<string|null>(null);const [detail,setDetail]=useState<CustomerDetail|null>(null);
  const [name,setName]=useState("");const [phone,setPhone]=useState("");
  const [showAdd,setShowAdd]=useState(false);
  const [amount,setAmount]=useState("");const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(false);
  const [message,setMessage]=useState("");const [error,setError]=useState("");
  const paymentId=useRef<string|null>(null);
  const token=session?.token||"";const admin=session?.user.role==="ADMIN";
  const loadList=useCallback(async(q:string)=>{
    if(!token)return;
    setLoading(true);
    try{setList(await api<Customer[]>("/customers?q="+encodeURIComponent(q),token))}
    catch(e){setError(e instanceof Error?e.message:"Customer search failed")}
    finally{setLoading(false)}
  },[token]);
  const loadDetail=useCallback(async(id:string)=>{
    try{setDetail(await api<CustomerDetail>("/customers/"+id+"/ledger",token))}
    catch(e){setError(e instanceof Error?e.message:"Could not load account")}
  },[token]);
  useEffect(()=>{const timer=setTimeout(()=>void loadList(query),250);return()=>clearTimeout(timer)},[query,loadList]);
  useFocusEffect(useCallback(()=>{
    void loadList(query);if(selected)void loadDetail(selected);
  },[loadList,loadDetail,query,selected]));
  async function create(){
    if(!session||busy||!name.trim())return;
    setBusy(true);setError("");setMessage("");
    try{
      const result=await api<Customer>("/customers",session.token,body({name:name.trim(),phone:phone.trim()||null}));
      setShowAdd(false);setName("");setPhone("");setSelected(result.id);await loadList(query);await loadDetail(result.id);
      setMessage("Credit customer created.");
    }catch(e){setError(e instanceof Error?e.message:"Could not add customer")}
    finally{setBusy(false)}
  }
  async function recordPayment(){
    if(!session||!detail||busy)return;
    const amountCents=centsFromInput(amount);
    if(amountCents===null||amountCents<=0||amountCents>detail.customer.balanceCents){setError("Enter a positive amount no greater than the outstanding balance.");return}
    if(!paymentId.current)paymentId.current=randomUUID();
    setBusy(true);setMessage("");setError("");
    try{
      await api("/customers/"+detail.customer.id+"/payments",session.token,body({id:paymentId.current,amountCents,note:note.trim()||undefined}));
      setAmount("");setNote("");paymentId.current=null;setMessage("Payment recorded. Customer balance updated.");
      await loadDetail(detail.customer.id);await loadList(query);
    }catch(e){setError(e instanceof Error?e.message:"Payment failed. Retry with the same payment reference.")}
    finally{setBusy(false)}
  }
  if(!session)return <Redirect href="/"/>;
  const customerList=<Panel>
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
      <Text style={S.section}>Credit customers</Text>
      {admin&&<Button label="Add" icon={Plus} onPress={()=>setShowAdd(!showAdd)}/>}
    </View>
    {admin&&showAdd&&<View style={{padding:13,backgroundColor:C.bg,borderRadius:12,marginBottom:15}}>
      <Text style={[S.section,{marginBottom:10}]}>New credit customer</Text>
      <Field label="Customer name *" value={name} onChangeText={setName} placeholder="Full name"/>
      <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad"/>
      <Button label={busy?"Saving…":"Save Customer"} disabled={busy||!name.trim()} onPress={()=>void create()}/>
    </View>}
    <View style={[S.row,{borderWidth:1,borderColor:C.line,borderRadius:11,paddingHorizontal:10,marginBottom:13}]}>
      <Search size={20} color={C.blue}/><TextInput style={{flex:1,minHeight:48}} value={query} onChangeText={setQuery} placeholder="Search customer name or phone"/>
    </View>
    {loading&&<Loading/>}
    {list.map(customer=><Pressable key={customer.id} onPress={()=>{setSelected(customer.id);setDetail(null);paymentId.current=null;setAmount("");setMessage("");void loadDetail(customer.id);}} style={{padding:13,borderWidth:1,borderColor:selected===customer.id?C.blue:C.line,backgroundColor:selected===customer.id?C.pale:C.white,borderRadius:11,marginBottom:8}}>
      <View style={{flexDirection:"row",justifyContent:"space-between",gap:8}}>
        <Text style={{color:C.text,fontWeight:"800",fontSize:15,flex:1}}>{customer.name}</Text>
        <Text style={{color:customer.balanceCents>0?C.red:C.green,fontWeight:"900"}}>{money(customer.balanceCents)}</Text>
      </View>
      <Text style={[S.muted,{marginTop:4}]}>{customer.phone||"No phone"} · {customer.active?"Active":"Inactive"}</Text>
    </Pressable>)}
    {!loading&&!list.length&&<Text style={S.muted}>No matching credit customers.</Text>}
  </Panel>;
  const customer=detail?.customer;
  const account=<Panel>
    {!selected?<Text style={S.muted}>Select a customer to view account balance and payments.</Text>:!detail?<Loading/>:<>
      <Text style={S.section}>{customer?.name}</Text>
      <Text style={[S.muted,{marginTop:4}]}>{customer?.phone||"No phone number"}</Text>
      <View style={{marginVertical:17,backgroundColor:C.bg,borderRadius:13,padding:18}}>
        <Text style={S.muted}>Current outstanding balance</Text>
        <Text style={{fontSize:31,fontWeight:"900",color:customer!.balanceCents>0?C.red:C.green,marginTop:5}}>{money(customer!.balanceCents)}</Text>
      </View>
      {customer!.balanceCents>0&&<View style={{marginBottom:18}}>
        <Text style={[S.section,{marginBottom:12}]}>Record repayment</Text>
        <Field label="Amount paid (R)" value={amount} onChangeText={v=>{setAmount(v);paymentId.current=null}} keyboardType="decimal-pad" placeholder="0.00"/>
        <View style={{flexDirection:"row",gap:8,marginBottom:12}}>
          <Pressable style={{padding:10,backgroundColor:C.pale,borderRadius:8}} onPress={()=>{setAmount((customer!.balanceCents/200).toFixed(2));paymentId.current=null}}><Text style={{color:C.blue,fontWeight:"800"}}>Half</Text></Pressable>
          <Pressable style={{padding:10,backgroundColor:C.pale,borderRadius:8}} onPress={()=>{setAmount((customer!.balanceCents/100).toFixed(2));paymentId.current=null}}><Text style={{color:C.blue,fontWeight:"800"}}>Full balance</Text></Pressable>
        </View>
        <Field label="Payment note (optional)" value={note} onChangeText={v=>{setNote(v);paymentId.current=null}} placeholder="Cash received"/>
        <Button label={busy?"Recording…":"Record Payment"} icon={WalletCards} color={C.green} disabled={busy} onPress={()=>void recordPayment()}/>
      </View>}
      <Text style={[S.section,{marginBottom:10}]}>Account history</Text>
      {detail!.entries.map(entry=><View key={entry.id} style={{paddingVertical:11,borderBottomWidth:1,borderBottomColor:C.line,flexDirection:"row",alignItems:"center",gap:10}}>
        {entry.type==="CHARGE"?<ArrowUpRight color={C.red} size={20}/>:<ArrowDownLeft color={C.green} size={20}/>}
        <View style={{flex:1}}><Text style={{fontWeight:"700",color:C.text}}>{entry.type==="CHARGE"?"Credit sale":"Repayment"}</Text><Text style={S.muted}>{new Date(entry.createdAt).toLocaleDateString("en-ZA")} · {entry.note||""}</Text></View>
        <Text style={{color:entry.amountCents>0?C.red:C.green,fontWeight:"900"}}>{entry.amountCents>0?"+":""}{money(entry.amountCents)}</Text>
      </View>)}
      {!detail!.entries.length&&<Text style={S.muted}>No transactions yet.</Text>}
    </>}
  </Panel>;
  return <Page title="Credit Customers" action={<RefreshAction onPress={()=>{void loadList(query);if(selected)void loadDetail(selected)}}/>}>
    <Text style={[S.title,{marginBottom:6}]}>Customer Accounts</Text>
    <Text style={[S.muted,{marginBottom:16}]}>Only admins add customers. Every credit sale adds to the balance; repayments reduce it.</Text>
    {error?<Notice message={error}/>:null}{message?<Notice message={message} isError={false}/>:null}
    <View style={{flexDirection:wide?"row":"column",gap:14,alignItems:"flex-start"}}>
      <View style={{width:wide?"44%":"100%"}}>{customerList}</View>
      <View style={{width:wide?"54%":"100%"}}>{account}</View>
    </View>
  </Page>;
}
