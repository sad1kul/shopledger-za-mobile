import { Redirect } from "expo-router";
import { Plus,Search,Save,Trash2 } from "lucide-react-native";
import { useCallback,useEffect,useState } from "react";
import { Alert,Pressable,Text,TextInput,View,useWindowDimensions } from "react-native";
import { api,body,centsFromInput,money } from "../src/online/api";
import { useAuth } from "../src/online/auth-context";
import type { Product, StockMovement } from "../src/online/types";
import { C,Panel,Page,S,Field,Button,Notice,Loading,RefreshAction } from "../src/online/ui";

type Form={name:string;sku:string;category:string;price:string;cost:string;stock:string;reorder:string;trackInventory:boolean;active:boolean};
const empty:Form={name:"",sku:"",category:"",price:"",cost:"0",stock:"0",reorder:"5",trackInventory:true,active:true};
export default function Products(){
  const {session}=useAuth();const {width}=useWindowDimensions();const wide=width>=850;
  const [products,setProducts]=useState<Product[]>([]);const [query,setQuery]=useState("");
  const [error,setError]=useState("");const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(false);
  const [showForm,setShowForm]=useState(false);const [selected,setSelected]=useState<Product|null>(null);
  const [form,setForm]=useState<Form>(empty);
  const [history,setHistory]=useState<StockMovement[]>([]);
  const token=session?.token||"";const admin=session?.user.role==="ADMIN";
  const reload=useCallback(async(q:string)=>{
    if(!token)return;setLoading(true);
    try{setProducts(await api<Product[]>("/products?q="+encodeURIComponent(q),token))}
    catch(e){setError(e instanceof Error?e.message:"Unable to load products")}
    finally{setLoading(false)}
  },[token]);
  useEffect(()=>{const timeout=setTimeout(()=>{void reload(query)},250);return()=>clearTimeout(timeout)},[reload,query]);
  function change<K extends keyof Form>(key:K,value:Form[K]){setForm(prev=>({...prev,[key]:value}))}
  function edit(p:Product){setSelected(p);setForm({name:p.name,sku:p.sku||"",category:p.category||"",price:(p.priceCents/100).toFixed(2),cost:(p.costCents/100).toFixed(2),stock:String(p.stockQty),reorder:String(p.reorderLevel),trackInventory:p.trackInventory,active:p.active});setShowForm(true);setMessage("");void api<StockMovement[]>("/products/"+p.id+"/movements",token).then(setHistory).catch(()=>setHistory([]));}
  function add(){setSelected(null);setHistory([]);setForm(empty);setShowForm(true);setMessage("");}
  async function save(){
    if(!session||busy)return;
    const priceCents=centsFromInput(form.price),costCents=centsFromInput(form.cost);
    const stockQty=Number(form.stock),reorderLevel=Number(form.reorder);
    if(!form.name.trim()||priceCents===null||costCents===null||!Number.isInteger(stockQty)||stockQty<0||!Number.isInteger(reorderLevel)||reorderLevel<0){setError("Check product name, money amounts, stock quantity and reorder level.");return;}
    setBusy(true);setError("");setMessage("");
    try{
      const data={name:form.name.trim(),sku:form.sku.trim()||null,category:form.category.trim()||null,priceCents,costCents,stockQty,reorderLevel,trackInventory:form.trackInventory,active:form.active};
      await api(selected?"/products/"+selected.id:"/products",session.token,{...body(data),method:selected?"PATCH":"POST"});
      setShowForm(false);setSelected(null);setForm(empty);setMessage("Product saved to this phone.");
      await reload(query);
    }catch(e){setError(e instanceof Error?e.message:"Save failed")}
    finally{setBusy(false)}
  }
  function deleteSelected(){
    if(!session||!selected||busy)return;
    const id=selected.id;
    Alert.alert("Delete product?", "Remove "+selected.name+" from your catalog? Previous sales and inventory history are kept.",[
      {text:"Cancel",style:"cancel"},
      {text:"Delete product",style:"destructive",onPress:()=>{void (async()=>{
        setBusy(true);setError("");setMessage("");
        try{
          await api("/products/"+id,session.token,{method:"DELETE"});
          setSelected(null);setShowForm(false);setHistory([]);
          setMessage("Product deleted from the catalog. Sales history is unchanged.");
          await reload(query);
        }catch(e){setError(e instanceof Error?e.message:"Unable to delete product")}
        finally{setBusy(false)}
      })();}}
    ]);
  }
  if(!session)return <Redirect href="/"/>;
  const list=<Panel style={{flex:1}}>
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:10}}><Text style={S.section}>Products</Text>{admin&&<Button label="Add" icon={Plus} onPress={add}/>}</View>
    <View style={[S.row,{borderWidth:1,borderColor:C.line,borderRadius:10,paddingLeft:12,marginBottom:10}]}><Search color={C.blue} size={20}/><TextInput value={query} onChangeText={setQuery} placeholder="Search product name or SKU" style={{flex:1,minHeight:48,color:C.text}}/></View>
    {loading&&<Loading/>}
    {products.map(item=><Pressable key={item.id} onPress={()=>{if(admin)edit(item)}} style={{paddingVertical:13,borderBottomWidth:1,borderBottomColor:C.line,gap:5}}>
      <View style={{flexDirection:"row",justifyContent:"space-between",gap:10}}><Text style={{fontSize:16,fontWeight:"800",color:C.text,flex:1}}>{item.name}</Text><Text style={{fontWeight:"900",color:C.navy}}>{money(item.priceCents)}</Text></View>
      <Text style={S.muted}>SKU: {item.sku||"—"} · {item.category||"Uncategorized"}</Text>
      <View style={{flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:item.trackInventory&&item.stockQty<=item.reorderLevel?C.red:C.green,fontWeight:"700"}}>Stock: {item.trackInventory?item.stockQty:"Not tracked"}{item.trackInventory&&item.stockQty<=item.reorderLevel?" · Low stock":""}</Text><Text style={S.muted}>{item.active?"Active":"Inactive"}{admin?" · Tap to edit":""}</Text></View>
    </Pressable>)}
    {!loading&&!products.length&&<View style={{alignItems:"center",gap:9,paddingVertical:26}}>
      <Text style={{fontSize:17,fontWeight:"800",color:C.text}}>{query?"No matching products":"Your product catalog is empty"}</Text>
      <Text style={[S.muted,{textAlign:"center",lineHeight:19}]}>{query?"Try a different name or SKU.":"Start by adding a product with a name, price and optional stock."}</Text>
      {!query&&admin&&<Button label="Add first product" icon={Plus} onPress={add}/>}
    </View>}
  </Panel>;
  const editor=admin&&showForm?<Panel style={{flex:1}}>
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:14}}><Text style={S.section}>{selected?"Edit Product":"New Product"}</Text><Pressable onPress={()=>setShowForm(false)}><Text style={{color:C.blue,fontWeight:"700"}}>Close</Text></Pressable></View>
    <Text style={[S.muted,{marginBottom:12}]}>No product images. All values save directly to this phone.</Text>
    <Field label="Product name *" value={form.name} onChangeText={v=>change("name",v)} placeholder="e.g. A4 Copy Paper (500 sheets)"/>
    <Field label="SKU / Barcode (optional)" value={form.sku} onChangeText={v=>change("sku",v)} placeholder="PAP-A4-500"/>
    <Field label="Category (optional)" value={form.category} onChangeText={v=>change("category",v)} placeholder="Stationery"/>
    <Field label="Selling price (R) *" value={form.price} keyboardType="decimal-pad" onChangeText={v=>change("price",v)}/>
    <Field label="Cost price (R)" value={form.cost} keyboardType="decimal-pad" onChangeText={v=>change("cost",v)}/>
    <View style={{flexDirection:"row",gap:12}}><View style={{flex:1}}><Field label="Stock quantity *" value={form.stock} keyboardType="number-pad" onChangeText={v=>change("stock",v)}/></View><View style={{flex:1}}><Field label="Reorder level" value={form.reorder} keyboardType="number-pad" onChangeText={v=>change("reorder",v)}/></View></View>
    <Pressable onPress={()=>change("trackInventory",!form.trackInventory)} style={[S.row,{padding:12,backgroundColor:C.bg,borderRadius:10,marginBottom:10}]}><Text style={{color:C.text,fontWeight:"700"}}>Track inventory</Text><Text style={{marginLeft:"auto",color:form.trackInventory?C.green:C.muted,fontWeight:"800"}}>{form.trackInventory?"Yes ✓":"No"}</Text></Pressable>
    <Pressable onPress={()=>change("active",!form.active)} style={[S.row,{padding:12,backgroundColor:C.bg,borderRadius:10,marginBottom:15}]}><Text style={{color:C.text,fontWeight:"700"}}>Available for sale</Text><Text style={{marginLeft:"auto",color:form.active?C.green:C.red,fontWeight:"800"}}>{form.active?"Yes ✓":"No"}</Text></Pressable>
    <Button label={busy?"Saving…":"Save Product"} icon={Save} onPress={()=>void save()} disabled={busy}/>
    {selected&&<Pressable disabled={busy} onPress={deleteSelected} style={{marginTop:14,borderColor:"#F2C9C6",borderWidth:1,borderRadius:11,padding:12,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8}}>
      <Trash2 size={18} color={C.red}/><Text style={{fontWeight:"800",color:C.red}}>Delete product</Text>
    </Pressable>}
    {selected&&<View style={{marginTop:20}}><Text style={[S.section,{marginBottom:8}]}>Stock movements</Text>{history.slice(0,10).map(x=><View key={x.id} style={{borderBottomWidth:1,borderColor:C.line,paddingVertical:8,flexDirection:"row",justifyContent:"space-between"}}><Text style={S.muted}>{x.type} · {new Date(x.createdAt).toLocaleDateString("en-ZA")}</Text><Text style={{color:x.deltaQty<0?C.red:C.green,fontWeight:"800"}}>{x.deltaQty>0?"+":""}{x.deltaQty} → {x.afterQty}</Text></View>)}{!history.length&&<Text style={S.muted}>No stock adjustments recorded.</Text>}</View>}
  </Panel>:null;
  return <Page title="Products" action={<RefreshAction onPress={()=>void reload(query)}/>}>
    <Text style={[S.title,{marginBottom:5}]}>Product Management</Text><Text style={[S.muted,{marginBottom:16}]}>Search and update inventory stored on this device. No images or uploads.</Text>
    {error?<Notice message={error}/>:null}{message?<Notice message={message} isError={false}/>:null}
    <View style={{flexDirection:wide?"row":"column",gap:16,alignItems:"flex-start"}}>
      <View style={{width:wide?"50%":"100%"}}>{list}</View>
      {editor&&<View style={{width:wide?"48%":"100%"}}>{editor}</View>}
    </View>
  </Page>;
}
