import { usePathname,router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CircleDollarSign,UsersRound,Package,ShoppingCart,BarChart3,Receipt,LogOut,RefreshCw } from "lucide-react-native";
import { useWindowDimensions,ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,TextInput,View, type ViewStyle } from "react-native";
import type { ComponentType,PropsWithChildren,ReactNode } from "react";
import { useAuth } from "./auth-context";

export const C={navy:"#102F66",blue:"#1055CB",green:"#07804B",text:"#142339",muted:"#64748B",line:"#E3EAF3",bg:"#F5F8FC",white:"#FFFFFF",red:"#B42318",pale:"#EDF4FF"};
export const S=StyleSheet.create({
  panel:{backgroundColor:C.white,borderRadius:16,borderWidth:1,borderColor:C.line,padding:16,marginBottom:12},
  title:{fontSize:25,fontWeight:"800",color:C.text},
  section:{fontSize:18,fontWeight:"800",color:C.text},
  text:{fontSize:15,color:C.text},
  muted:{fontSize:13,color:C.muted},
  field:{borderRadius:11,borderWidth:1,borderColor:"#C8D4E5",backgroundColor:"#FFFFFF",paddingHorizontal:13,paddingVertical:12,color:C.text,fontSize:16,minHeight:47},
  row:{flexDirection:"row",alignItems:"center",gap:10},
  button:{alignItems:"center",justifyContent:"center",backgroundColor:C.blue,borderRadius:12,minHeight:48,paddingHorizontal:16,paddingVertical:11},
  buttonText:{color:"#FFFFFF",fontWeight:"800",fontSize:15},
  divider:{height:1,backgroundColor:C.line,marginVertical:10}
});
type Icon=ComponentType<{size?:number;color?:string;strokeWidth?:number}>;
export function Page({title,children,action}:PropsWithChildren<{title:string;action?:ReactNode}>){
  const {width}=useWindowDimensions();const wide=width>=760;
  const insets=useSafeAreaInsets();
  const pathname=usePathname();const {session,logout}=useAuth();
  const nav:{title:string;path:string;icon:Icon;admin?:boolean}[]=[
    {title:"Home",path:"/home",icon:CircleDollarSign},
    {title:"Sell",path:"/sell",icon:ShoppingCart},
    {title:"Products",path:"/products",icon:Package},
    {title:"Customers",path:"/customers",icon:UsersRound},
    {title:"Sales",path:"/sales",icon:Receipt},
    {title:"Reports",path:"/reports",icon:BarChart3,admin:true},
  ];
  return <View style={{flex:1,backgroundColor:C.bg}}>
    <StatusBar style="light"/>
    <View style={{backgroundColor:C.navy,paddingTop:Math.max(wide?20:14,insets.top),paddingBottom:14,paddingHorizontal:wide?30:16,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
      <View style={{flexShrink:1}}><Text style={{fontSize:wide?25:20,fontWeight:"900",color:"#FFFFFF"}}>ShopLedger ZA</Text><Text style={{color:"#BBD5FF",fontSize:13}}>{title} · Offline Demo</Text></View>
      <View style={S.row}>{action}<Pressable onPress={()=>{logout();router.replace("/");}} accessibilityLabel="Sign out" style={{padding:9}}><LogOut color="#FFFFFF" size={22}/></Pressable></View>
    </View>
    {wide&&<View style={{flexDirection:"row",paddingHorizontal:24,paddingTop:14,gap:8,flexWrap:"wrap"}}>
      {nav.filter(item=>!item.admin||session?.user.role==="ADMIN").map(item=><Pressable key={item.path} onPress={()=>router.replace(item.path as never)} style={{paddingHorizontal:16,paddingVertical:11,borderRadius:11,backgroundColor:pathname===item.path?C.blue:C.white,borderWidth:1,borderColor:C.line,flexDirection:"row",gap:8,alignItems:"center"}}><item.icon color={pathname===item.path?"#FFFFFF":C.navy} size={18}/><Text style={{color:pathname===item.path?"#FFFFFF":C.navy,fontWeight:"700"}}>{item.title}</Text></Pressable>)}
    </View>}
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:wide?28:14,paddingTop:18,paddingBottom:24,flexGrow:1}}>{children}</ScrollView>
    {!wide&&<View style={{flexDirection:"row",backgroundColor:C.white,borderTopWidth:1,borderTopColor:C.line,paddingTop:8,paddingBottom:Math.max(8,insets.bottom),justifyContent:"space-around"}}>
      {nav.filter(item=>!item.admin||session?.user.role==="ADMIN").map(item=><Pressable key={item.path} onPress={()=>router.replace(item.path as never)} style={{alignItems:"center",minWidth:56,gap:4,padding:4}}>
        <item.icon size={21} color={pathname===item.path?C.blue:C.muted}/><Text style={{fontSize:10,fontWeight:pathname===item.path?"800":"500",color:pathname===item.path?C.blue:C.muted}}>{item.title}</Text>
      </Pressable>)}
    </View>}
  </View>;
}
export function Panel({children,style}:PropsWithChildren<{style?:ViewStyle}>){return <View style={[S.panel,style]}>{children}</View>}
export function Button({label,onPress,color=C.blue,disabled=false,icon:IconComponent}: {label:string;onPress:()=>void;color?:string;disabled?:boolean;icon?:Icon}){
  return <Pressable disabled={disabled} onPress={onPress} style={[S.button,{backgroundColor:disabled?"#A8B9CD":color,flexDirection:"row",gap:8}]}>{IconComponent&&<IconComponent size={19} color="#FFFFFF"/>}<Text style={S.buttonText}>{label}</Text></Pressable>;
}
export function Field({label,value,onChangeText,placeholder,secureTextEntry=false,keyboardType,autoCapitalize="sentences"}:{label:string;value:string;onChangeText:(v:string)=>void;placeholder?:string;secureTextEntry?:boolean;keyboardType?:"default"|"decimal-pad"|"number-pad"|"phone-pad";autoCapitalize?:"none"|"sentences"|"words"|"characters"}){
  return <View style={{gap:6,marginBottom:12}}><Text style={{color:C.text,fontWeight:"700"}}>{label}</Text><TextInput style={S.field} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#94A3B8" secureTextEntry={secureTextEntry} keyboardType={keyboardType||"default"} autoCapitalize={autoCapitalize}/></View>;
}
export function Notice({message,isError=true}:{message:string;isError?:boolean}){return <Text style={{color:isError?C.red:C.green,marginVertical:8,fontWeight:"700"}}>{message}</Text>}
export function Loading(){return <View style={{padding:30}}><ActivityIndicator size="large" color={C.blue}/></View>}
export function Divider(){return <View style={S.divider}/>}
export function AdminOnly({children}:PropsWithChildren){const {session}=useAuth();return session?.user.role==="ADMIN"?<>{children}</>:<Panel><Text style={S.text}>Administrator access required.</Text></Panel>}
export function RefreshAction({onPress}: {onPress:()=>void}){return <Pressable onPress={onPress} accessibilityLabel="Refresh" style={{padding:8}}><RefreshCw color="#FFFFFF" size={20}/></Pressable>}
