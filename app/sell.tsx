import { Redirect,router } from "expo-router";
import { randomUUID } from "expo-crypto";
import { Search,Plus,Minus,Trash2,WalletCards,CreditCard,CheckCircle2 } from "lucide-react-native";
import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import { Pressable,Text,TextInput,View,useWindowDimensions } from "react-native";
import { api,money,body } from "../src/online/api";
import { useAuth } from "../src/online/auth-context";
import type { Product,Customer,CartItem,Sale } from "../src/online/types";
import { C,Panel,Page,S,Notice,Button } from "../src/online/ui";

type Method="CASH"|"CREDIT";
export default function Sell(){
  const {session}=useAuth();const {width}=useWindowDimensions();const wide=width>=850;
  const [query,setQuery]=useState("");const [results,setResults]=useState<Product[]>([]);
  const [loading,setLoading]=useState(false);const [error,setError]=useState("");
  const [cart,setCart]=useState<CartItem[]>([]);
  const [method,setMethod]=useState<Method>("CASH");
  const [customerSearch,setCustomerSearch]=useState("");const [customers,setCustomers]=useState<Customer[]>([]);
  const [customerId,setCustomerId]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);const [receipt,setReceipt]=useState<Sale|null>(null);
  const saleId=useRef<string|null>(null);const searchSeq=useRef(0);
  const token=session?.token||"";
  const reload=useCallback(async(term:string)=>{
    const seq=++searchSeq.current;
    if(!term.trim()){setResults([]);setLoading(false);return;}
    setLoading(true);
    try{const data=await api<Product[]>("/products?q="+encodeURIComponent(term.trim()),token);if(seq===searchSeq.current)setResults(data.filter(p=>p.active));}
    catch(e){if(seq===searchSeq.current)setError(e instanceof Error?e.message:"Search failed");}
    finally{if(seq===searchSeq.current)setLoading(false);}
  },[token]);
  useEffect(()=>{const timer=setTimeout(()=>{void reload(query)},300);return ()=>clearTimeout(timer)},[query,reload]);
  useEffect(()=>{
    if(!query.trim())return;
    const timer=setInterval(()=>{void reload(query)},10000);
    return ()=>clearInterval(timer);
  },[query,reload]);
  useEffect(()=>{
    if(method!=="CREDIT")return;
    let alive=true;
    const timer=setTimeout(()=>{
      api<Customer[]>("/customers?q="+encodeURIComponent(customerSearch),token)
        .then(x=>{if(alive)setCustomers(x.filter(c=>c.active))})
        .catch(e=>{if(alive)setError(e instanceof Error?e.message:"Could not load customers")});
    },250);
    return ()=>{alive=false;clearTimeout(timer)};
  },[method,customerSearch,token,receipt]);
  const total=useMemo(()=>cart.reduce((sum,line)=>sum+line.product.priceCents*line.quantity,0),[cart]);
  const count=useMemo(()=>cart.reduce((sum,line)=>sum+line.quantity,0),[cart]);
  const selected=customers.find(c=>c.id===customerId);
  function add(item:Product){
    setError("");setReceipt(null);saleId.current=null;
    if(item.trackInventory&&item.stockQty<=0){setError("This product is out of stock");return}
    setCart(previous=>{
      const current=previous.find(row=>row.product.id===item.id);
      if(current)return previous.map(row=>row.product.id===item.id?{...row,quantity:item.trackInventory?Math.min(item.stockQty,row.quantity+1):row.quantity+1}:row);
      return [...previous,{product:item,quantity:1}];
    });
  }
  function qty(id:string,delta:number){
    saleId.current=null;setReceipt(null);
    setCart(previous=>previous.map(item=>item.product.id===id?{...item,quantity:Math.max(0,item.product.trackInventory?Math.min(item.product.stockQty,item.quantity+delta):item.quantity+delta)}:item).filter(item=>item.quantity>0));
  }
  async function checkout(){
    if(!session||busy||cart.length===0)return;
    if(method==="CREDIT"&&!customerId){setError("Select a credit customer first");return}
    setBusy(true);setError("");setReceipt(null);
    if(!saleId.current)saleId.current=randomUUID();
    try{
      const data=await api<Sale>("/sales",session.token,body({id:saleId.current,paymentMethod:method,...(method==="CREDIT"?{customerId}:{}),lines:cart.map(x=>({productId:x.product.id,quantity:x.quantity,expectedPriceCents:x.product.priceCents}))}));
      setReceipt(data);setCart([]);setCustomerId(null);saleId.current=null;
      await reload(query);
    } catch(e){setError(e instanceof Error?e.message:"Checkout failed. Please retry.");}
    finally{setBusy(false);}
  }
  if(!session)return <Redirect href="/"/>;
  const searchArea=<Panel style={{flex:1}}>
    <Text style={[S.section,{marginBottom:12}]}>Find a product</Text>
    <View style={[S.row,{borderRadius:13,borderWidth:1,borderColor:"#AABDDD",backgroundColor:"#FFFFFF",paddingLeft:12,paddingRight:8}]}>
      <Search color={C.blue} size={22}/>
      <TextInput value={query} onChangeText={v=>{setQuery(v);setError("")}} style={{flex:1,minHeight:54,color:C.text,fontSize:16}} placeholder="Search name, SKU or barcode" placeholderTextColor="#8997A8" autoCapitalize="none"/>
    </View>
    <Text style={[S.muted,{marginVertical:12}]}>{query.trim()?loading?"Searching…":results.length+" matching products":"Enter a product name or SKU to begin. New stores start with no products."}</Text>
    {query.trim()&&results.map(item=><Pressable accessibilityRole="button" key={item.id} onPress={()=>add(item)} style={{borderWidth:1,borderColor:C.line,borderRadius:12,padding:13,marginBottom:9,backgroundColor:C.white,flexDirection:"row",gap:9,alignItems:"center"}}>
      <View style={{flex:1,gap:3}}><Text style={{fontSize:16,fontWeight:"800",color:C.text}}>{item.name}</Text><Text style={S.muted}>SKU: {item.sku||"—"}{item.category?" · "+item.category:""}</Text><Text style={{color:item.trackInventory&&item.stockQty===0?C.red:C.green,fontWeight:"700",fontSize:13}}>Stock: {item.trackInventory?item.stockQty:"Not tracked"}</Text></View>
      <View style={{alignItems:"flex-end",gap:8}}><Text style={{fontSize:17,fontWeight:"900",color:C.navy}}>{money(item.priceCents)}</Text><View style={{backgroundColor:C.pale,padding:6,borderRadius:8}}><Plus size={21} color={C.blue}/></View></View>
    </Pressable>)}
    {query.trim()&&!loading&&results.length===0&&<Notice message="No matching products found. Add an item from Products to get started." isError={false}/>}
    {session?.user.role==="ADMIN"&&<Pressable onPress={()=>router.push("/products")} style={{marginTop:12,paddingVertical:10}}><Text style={{color:C.blue,fontWeight:"800"}}>Manage products →</Text></Pressable>}
  </Panel>;
  const cartArea=<Panel style={{flex:1}}>
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:12}}><Text style={S.section}>Current sale ({count})</Text><Pressable onPress={()=>{setCart([]);saleId.current=null;setReceipt(null)}}><Text style={{color:C.red,fontWeight:"700"}}>Clear</Text></Pressable></View>
    {!cart.length&&<Text style={[S.muted,{paddingVertical:12}]}>Select a product from the search results to build the cart.</Text>}
    {cart.map(line=><View key={line.product.id} style={{paddingVertical:12,borderBottomColor:C.line,borderBottomWidth:1,gap:6}}>
      <View style={{flexDirection:"row",justifyContent:"space-between",gap:12}}><Text style={[S.text,{fontWeight:"800",flex:1}]}>{line.product.name}</Text><Text style={{fontWeight:"900",color:C.navy}}>{money(line.product.priceCents*line.quantity)}</Text></View>
      <Text style={S.muted}>{money(line.product.priceCents)} each · {line.product.trackInventory?line.product.stockQty+" available":"Stock not tracked"}</Text>
      <View style={S.row}>
        <Pressable onPress={()=>qty(line.product.id,-1)} accessibilityLabel={"Reduce "+line.product.name} style={{padding:9,backgroundColor:C.pale,borderRadius:8}}><Minus size={17} color={C.navy}/></Pressable>
        <Text style={{minWidth:34,textAlign:"center",fontSize:17,fontWeight:"800"}}>{line.quantity}</Text>
        <Pressable onPress={()=>qty(line.product.id,1)} accessibilityLabel={"Increase "+line.product.name} style={{padding:9,backgroundColor:C.pale,borderRadius:8}}><Plus size={17} color={C.navy}/></Pressable>
        <Pressable onPress={()=>{saleId.current=null;setCart(previous=>previous.filter(x=>x.product.id!==line.product.id))}} style={{marginLeft:"auto",padding:9}}><Trash2 size={19} color={C.red}/></Pressable>
      </View>
    </View>)}
    <View style={{flexDirection:"row",justifyContent:"space-between",marginTop:16,marginBottom:12}}><Text style={S.section}>Total</Text><Text style={{fontSize:25,color:C.blue,fontWeight:"900"}}>{money(total)}</Text></View>
    <Text style={[S.section,{marginBottom:10}]}>Checkout method</Text>
    <View style={{flexDirection:wide?"row":"column",gap:10,marginBottom:14}}>
      {([["CASH","Cash",WalletCards,C.green],["CREDIT","Add to Customer Account",CreditCard,C.blue]] as const).map(([key,title,Icon,color])=>
        <Pressable key={key} accessibilityRole="button" onPress={()=>{setMethod(key);saleId.current=null;setReceipt(null)}} style={{flex:1,minHeight:84,borderWidth:2,borderColor:method===key?color:C.line,borderRadius:14,padding:13,alignItems:"center",justifyContent:"center",gap:7,backgroundColor:method===key?(key==="CASH"?"#EDFDF4":"#EEF4FF"):C.white}}>
          <Icon size={25} color={color}/><Text style={{textAlign:"center",fontWeight:"800",color:C.navy}}>{title}</Text>
        </Pressable>)}
    </View>
    {method==="CREDIT"&&<View style={{marginBottom:12}}>
      <Text style={[S.section,{marginBottom:7}]}>Select credit customer</Text>
      <TextInput style={S.field} placeholder="Search customer name or phone" value={customerSearch} onChangeText={setCustomerSearch}/>
      <View style={{maxHeight:240,marginTop:8}}>
        {customers.map(c=><Pressable key={c.id} onPress={()=>{setCustomerId(c.id);saleId.current=null}} style={{padding:12,marginVertical:3,borderRadius:9,borderWidth:1,borderColor:customerId===c.id?C.blue:C.line,backgroundColor:customerId===c.id?C.pale:C.white}}>
          <View style={{flexDirection:"row",justifyContent:"space-between"}}><Text style={{fontWeight:"700",color:C.text}}>{c.name}</Text><Text style={{color:C.red,fontWeight:"700"}}>{money(c.balanceCents)}</Text></View>
        </Pressable>)}
      </View>
      {selected&&<Text style={{color:C.green,marginTop:7}}>New balance after sale: {money(selected.balanceCents+total)}</Text>}
    </View>}
    <Button disabled={busy||!cart.length||(method==="CREDIT"&&!customerId)} color={method==="CREDIT"?C.blue:C.green} onPress={()=>void checkout()} label={busy?"Processing…":method==="CREDIT"?"Add to Customer Account":"Complete Cash Sale"} icon={CheckCircle2}/>
    {receipt&&<View style={{backgroundColor:"#E7F8EE",padding:13,borderRadius:10,marginTop:12}}><Text style={{color:C.green,fontWeight:"900"}}>Sale saved successfully</Text><Text style={S.text}>{receipt.receiptNumber} · {money(receipt.totalCents)}</Text></View>}
  </Panel>;
  return <Page title="Sell / Checkout">
    <Text style={[S.title,{marginBottom:8}]}>Sell / Checkout</Text>
    <Text style={[S.muted,{marginBottom:15}]}>Search first. Prices and stock are stored on this phone. Cash or customer account only.</Text>
    {error?<Notice message={error}/>:null}
    <View style={{flexDirection:wide?"row":"column",gap:15,alignItems:"flex-start"}}>
      <View style={{flex:wide?1.1:undefined,width:wide?undefined:"100%"}}>{searchArea}</View>
      <View style={{flex:wide?1:undefined,width:wide?undefined:"100%"}}>{cartArea}</View>
    </View>
  </Page>;
}
