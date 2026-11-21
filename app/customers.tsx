import { Redirect } from "expo-router";
import { Plus,Search,WalletCards,ArrowDownLeft,ArrowUpRight,Pencil,Trash2 } from "lucide-react-native";
import { randomUUID } from "expo-crypto";
import { useCallback,useEffect,useRef,useState } from "react";
import { Alert,Pressable,Text,TextInput,View,useWindowDimensions } from "react-native";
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
  const [editingId,setEditingId]=useState<string|null>(null);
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
  function beginAdd(){setEditingId(null);setName("");setPhone("");setShowAdd(true);setError("");}
  function beginEdit(customer:Customer){setEditingId(customer.id);setName(customer.name);setPhone(customer.phone||"");setShowAdd(true);setError("");}
  async function create(){
    if(!session||busy||!name.trim())return;
    setBusy(true);setError("");setMessage("");
    try{
      const result=await api<Customer>(editingId?"/customers/"+editingId:"/customers",session.token,
        {...body({name:name.trim(),phone:phone.trim()||null}),method:editingId?"PATCH":"POST"});
      setShowAdd(false);setEditingId(null);setName("");setPhone("");setSelected(result.id);await loadList(query);await loadDetail(result.id);
      setMessage("Customer saved on this device.");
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
  function deleteCustomer(){
    if(!session||!detail||busy)return;
    const target=detail.customer;
    Alert.alert("Delete customer?", "Remove "+target.name+" from the active customer list? Any previous sale history will be preserved. Outstanding credit must be settled first.",[
      {text:"Cancel",style:"cancel"},
      {text:"Delete customer",style:"destructive",onPress:()=>{void (async()=>{
        setBusy(true);setError("");setMessage("");
        try{
          await api("/customers/"+target.id,session.token,{method:"DELETE"});
          setSelected(null);setDetail(null);setShowAdd(false);setEditingId(null);
          setMessage("Customer deleted. Historical sales remain available.");
          await loadList(query);
        }catch(e){setError(e instanceof Error?e.message:"Cannot delete this customer")}
        finally{setBusy(false)}
      })();}}
    ]);
  }
  if(!session)return <Redirect href="/"/>;
  const customerList=<Panel>
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
      <Text style={S.section}>Credit customers</Text>
      {admin&&<Button label="Add" icon={Plus} onPress={()=>showAdd?setShowAdd(false):beginAdd()}/>}
    </View>
    {admin&&showAdd&&<View style={{padding:13,backgroundColor:C.bg,borderRadius:12,marginBottom:15}}>
      <Text style={[S.section,{marginBottom:10}]}>{editingId?"Edit customer":"New credit customer"}</Text>
      <Field label="Customer name *" value={name} onChangeText={setName} placeholder="Full name"/>
      <Field label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad"/>
      <Button label={busy?"Saving…":editingId?"Update Customer":"Save Customer"} disabled={busy||!name.trim()} onPress={()=>void create()}/>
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
    {!loading&&!list.length&&<View style={{alignItems:"center",paddingVertical:22,gap:9}}>
      <Text style={[S.section,{textAlign:"center"}]}>{query?"No matching customers":"No customers yet"}</Text>
      <Text style={[S.muted,{textAlign:"center"}]}>{query?"Try another search.":"Add a customer to start using customer-account sales."}</Text>
      {!query&&admin&&<Button label="Add first customer" icon={Plus} onPress={beginAdd}/>}
    </View>}
  </Panel>;
  const customer=detail?.customer;
  const account=<Panel>
    {!selected?<Text style={S.muted}>Select a customer to view account balance and payments.</Text>:!detail?<Loading/>:<>
      <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8,flexWrap:"wrap"}}>
        <Text style={S.section}>{customer?.name}</Text>
        {admin&&<View style={S.row}>
          <Pressable accessibilityLabel="Edit customer" onPress={()=>beginEdit(customer!)} style={{padding:9,backgroundColor:C.pale,borderRadius:9}}><Pencil size={18} color={C.blue}/></Pressable>
          <Pressable accessibilityLabel="Delete customer" onPress={deleteCustomer} style={{padding:9,backgroundColor:"#FFF0EF",borderRadius:9}}><Trash2 size={18} color={C.red}/></Pressable>
        </View>}
      </View>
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
        <View style={{flex:1}}><Text style={{fontWeight:"700",color:C.text}}>{entry.type==="CHARGE"?"Credit sale":entry.type==="REVERSAL"?"Sale reversed":"Repayment"}</Text><Text style={S.muted}>{new Date(entry.createdAt).toLocaleDateString("en-ZA")} · {entry.note||""}</Text></View>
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
