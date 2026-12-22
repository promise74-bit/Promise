"use client";

import { cleanPlanName, DURATION_LABEL, planTypeLabel, planTypeTone, prettyValidity, validityBucket, type Duration } from "@/lib/data-plans";
import {useEffect,useState,useRef} from "react";
import {jambFieldsFor,jambNoteFor} from "@/lib/jamb-fields";
import {useParams,useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

type ServiceField={field_key:string;label:string;field_type:string;placeholder:string|null;required:boolean;options:any;sort_order:number};
type DataPlan={id:string;networkId:number|null;network:string;name:string;price:number;validity:string;planType?:string};
type UtilityProvider={id:string;name:string};
type EpinDenomination={value:number;label:string};

const VTU_SLUGS=new Set(["airtime-recharge","data-subscription","dstv-subscription","gotv-subscription","startimes-subscription","electricity-bill","exam-pins","data-pins"]);
type MarkupRule={mode:"percent"|"flat";value:number};
const DEFAULT_RULES:Record<string,MarkupRule>={airtime:{mode:"percent",value:3},data:{mode:"percent",value:5},cable:{mode:"percent",value:5},electricity:{mode:"percent",value:5},exam:{mode:"percent",value:5},datapin:{mode:"percent",value:5},jamb:{mode:"flat",value:200}};
const SERVICE_UNAVAILABLE_MESSAGE="This service is not currently available. Please try again later.";
function canonicalExamProvider(value:unknown){
 const text=String(value??"").trim().toLowerCase();
 if(text.includes("waec"))return "waec";
 if(text.includes("neco"))return "neco";
 if(text.includes("nabteb")||text==="nabt")return "nabt";
 return "";
}

const INTERNAL_PROVIDER_FIELDS=new Set(["provider_plan_id","plan_id","plan_code","variation_code","package","provider_amount","network_id","cablename_id","cable_provider_id","cableplan_id","disco_id","meter_type_id","provider_id","service_provider","electricity_provider","electricity_company","distribution_company","disco","data_plan_id","data_pin_plan_id","pin_plan_id","nifex_data_plan_id","nifex_plan_id","nifex_data_plan","nifex_plan_code","meter_number","meter_type","exam_type","quantity","denomination","smartcard","smartcard_number","iuc_number"]);
function isInternalProviderField(field:ServiceField){
 const key=String(field.field_key||"").toLowerCase().replace(/[\s-]+/g,"_");
 const label=String(field.label||"").toLowerCase();
 return INTERNAL_PROVIDER_FIELDS.has(key)
  || /nifex|provider.*plan.*id|plan.*id.*from.*provider|provider.*amount|variation.*code/.test(key)
  || /nifex|plan id from|provider plan id|provider amount|data pin plan id|recharge pin plan id/.test(label);
}

export default function RequestService(){
 const params=useParams<{slug:string}>(),router=useRouter();
 const [service,setService]=useState<any>(null),[fields,setFields]=useState<ServiceField[]>([]),[form,setForm]=useState<Record<string,string>>({});
 const [jambServices,setJambServices]=useState<any[]>([]);
 const [loading,setLoading]=useState(false),[pageLoading,setPageLoading]=useState(true),[error,setError]=useState("");
 const [planTypeFilter,setPlanTypeFilter]=useState("all");const [planDuration,setPlanDuration]=useState("all");const [dataPlans,setDataPlans]=useState<DataPlan[]>([]),[plansLoading,setPlansLoading]=useState(false),[plansError,setPlansError]=useState("");
 const [cablePlans,setCablePlans]=useState<DataPlan[]>([]),[cableLoading,setCableLoading]=useState(false),[cableError,setCableError]=useState("");
 const [utilityProviders,setUtilityProviders]=useState<UtilityProvider[]>([]),[utilityLoading,setUtilityLoading]=useState(false),[utilityError,setUtilityError]=useState("");
 const [epinDenominations,setEpinDenominations]=useState<EpinDenomination[]>([]),[epinLoading,setEpinLoading]=useState(false),[epinError,setEpinError]=useState("");

 const isVTU=VTU_SLUGS.has(params.slug);
 const jambSlug=params.slug==="jamb-services"?String(form.jamb_service_slug||""):params.slug;
 const jambFields=params.slug.startsWith("jamb-")&&jambSlug?jambFieldsFor(jambSlug):[];
 const [ispPlans,setIspPlans]=useState<{id:string;name:string;price:number}[]>([]),[ispLoading,setIspLoading]=useState(false),[ispError,setIspError]=useState("");
 useEffect(()=>{if(params.slug!=="internet-subscription"||!form.isp_provider)return;let cancelled=false;setIspLoading(true);setIspError("");setIspPlans([]);
  fetch("/api/vtu/catalogue?kind=isp&provider="+encodeURIComponent(form.isp_provider),{cache:"no-store"}).then(async r=>{const b=await r.json();if(!r.ok)throw new Error(b.error||"Could not load plans.");return b;}).then(b=>{if(!cancelled)setIspPlans(Array.isArray(b.plans)?b.plans:[]);}).catch(e=>{if(!cancelled)setIspError(e.message||"Could not load plans.");}).finally(()=>{if(!cancelled)setIspLoading(false);});
  return()=>{cancelled=true;};},[params.slug,form.isp_provider]);
 const [examPrices,setExamPrices]=useState<Record<string,number>>({});
 const examUnitPrice=examPrices[String(form.exam_type||"").toLowerCase()]||0;
 const examPriceConfigured=examUnitPrice>0;
 const kind=params.slug==="airtime-recharge"?"airtime":params.slug==="data-subscription"?"data":["dstv-subscription","gotv-subscription","startimes-subscription"].includes(params.slug)?"cable":params.slug==="electricity-bill"?"electricity":params.slug==="exam-pins"?"exam":params.slug==="data-pins"?"datapin":params.slug==="internet-subscription"?"isp":"";
 const set=(k:string,v:string)=>setForm(x=>({...x,[k]:v}));

 useEffect(()=>{(async()=>{
  const supabase=createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){router.replace("/login?next=/services/"+params.slug+"/request");return;}
  const [{data:s},{data:p}]=await Promise.all([
   supabase.from("services").select("id,slug,title,price,price_type,active").eq("slug",params.slug).eq("active",true).maybeSingle(),
   supabase.from("profiles").select("full_name,phone").eq("id",user.id).maybeSingle()
  ]);
  const {data:f}=s?await supabase.from("service_fields").select("field_key,label,field_type,placeholder,required,options,sort_order").eq("service_id",s.id).order("sort_order"):{data:[]};
  const loadedFields=(f??[]) as ServiceField[];
  setService(s);setFields(loadedFields);
  if(params.slug==="jamb-services"){
   const {data:children}=await supabase.from("services").select("slug,title,description,price,price_type").eq("active",true).eq("category","JAMB").neq("slug","jamb-services").neq("slug","jamb-original-result-printing").neq("slug","jamb-admission-letter-printing").order("sort_order");
   setJambServices(children??[]);
  }
  // Automatically choose fields with only one valid option (for example, Airtime type = VTU).
  // This avoids asking customers to select an option when there is no actual choice.
  const singleOptionDefaults:Record<string,string>={};
  for(const field of loadedFields){
    if(field.field_type==="select" && Array.isArray(field.options) && field.options.length===1){
      const option=field.options[0];
      singleOptionDefaults[field.field_key]=String(option?.value??option);
    }
  }
  setForm({full_name:p?.full_name??"",phone:p?.phone??"",email:user.email??"",phone_number:p?.phone??"",request_details:"",network:"mtn",meter_type:"1",quantity:"1",...singleOptionDefaults});
  setPageLoading(false);
 })();},[params.slug,router]);

 const [rules,setRules]=useState<Record<string,MarkupRule>>(DEFAULT_RULES);
 useEffect(()=>{fetch("/api/vtu/markup",{cache:"no-store"}).then(r=>r.json()).then(b=>{if(b&&b.rules)setRules(cur=>({...cur,...b.rules}));}).catch(()=>{});},[]);

 useEffect(()=>{
  if(kind!=="electricity"&&kind!=="exam")return;
  const catalogueKind=kind==="electricity"?"electricity":"education";
  let cancelled=false;
  setUtilityLoading(true);setUtilityError("");setUtilityProviders([]);
  fetch("/api/vtu/catalogue?kind="+catalogueKind,{cache:"no-store"})
   .then(async response=>{const body=await response.json();if(!response.ok)throw new Error(body.error||"Could not load providers.");return body;})
   .then(body=>{if(!cancelled){setUtilityProviders(Array.isArray(body.providers)?body.providers:[]);if(body.prices)setExamPrices(body.prices);}})
   .catch(err=>{if(!cancelled)setUtilityError(SERVICE_UNAVAILABLE_MESSAGE);})
   .finally(()=>{if(!cancelled)setUtilityLoading(false);});
  return ()=>{cancelled=true;};
 },[kind]);

 useEffect(()=>{
  if(kind!=="datapin"||!form.network)return;
  let cancelled=false;
  setEpinLoading(true);setEpinError("");setEpinDenominations([]);
  fetch("/api/vtu/catalogue?kind=epin&provider="+encodeURIComponent(form.network),{cache:"no-store"})
   .then(async response=>{const body=await response.json();if(!response.ok)throw new Error(body.error||"Could not load recharge card PIN denominations.");return body;})
   .then(body=>{if(!cancelled)setEpinDenominations(Array.isArray(body.denominations)?body.denominations:[]);})
   .catch(err=>{if(!cancelled)setEpinError(SERVICE_UNAVAILABLE_MESSAGE);})
   .finally(()=>{if(!cancelled)setEpinLoading(false);});
  return ()=>{cancelled=true;};
 },[kind,form.network]);

 useEffect(()=>{
  if(kind!=="cable")return;
  const provider=params.slug==="dstv-subscription"?"dstv":params.slug==="gotv-subscription"?"gotv":"startimes";
  let cancelled=false;
  setCableLoading(true);setCableError("");setCablePlans([]);
  fetch("/api/vtu/catalogue?kind=cable&provider="+provider,{cache:"no-store"})
   .then(async response=>{const body=await response.json();if(!response.ok)throw new Error(body.error||"Could not load TV packages.");return body;})
   .then(body=>{if(!cancelled)setCablePlans(Array.isArray(body.plans)?body.plans:[]);})
   .catch(err=>{if(!cancelled)setCableError(SERVICE_UNAVAILABLE_MESSAGE);})
   .finally(()=>{if(!cancelled)setCableLoading(false);});
  return ()=>{cancelled=true;};
 },[kind,params.slug]);

 useEffect(()=>{
  if(kind!=="data"||!form.network)return;
  let cancelled=false;
  setPlansLoading(true);setPlansError("");setDataPlans([]);setPlanTypeFilter("all");setPlanDuration("all");
  setForm(current=>({...current,provider_plan_id:"",provider_amount:"",plan_name:"",plan_validity:"",plan_type:""}));
  fetch("/api/vtu/data-plans?network="+encodeURIComponent(form.network||"mtn"),{cache:"no-store"})
   .then(async response=>{const body=await response.json();if(!response.ok)throw new Error(body.error||"Could not load data plans.");return body;})
   .then(body=>{if(!cancelled)setDataPlans(Array.isArray(body.plans)?body.plans:[]);})
   .catch(err=>{if(!cancelled)setPlansError(SERVICE_UNAVAILABLE_MESSAGE);})
   .finally(()=>{if(!cancelled)setPlansLoading(false);});
  return ()=>{cancelled=true;};
 },[kind,form.network]);



  const providerAmount=kind==="exam"?examUnitPrice*Number(form.quantity||1):kind==="datapin"?Number(form.denomination||0)*Number(form.quantity||1):["airtime","electricity"].includes(kind)?Number(form.amount||0):Number(form.provider_amount||0);
 const rule=rules[kind==="isp"?"data":kind]||{mode:"percent" as const,value:0};
 const serviceFee=providerAmount>0?(rule.mode==="flat"?Math.max(0,Math.round(rule.value)):Math.ceil(providerAmount*rule.value/100)):0;
 const total=providerAmount+serviceFee;
 const feeOn=(base:number)=>base>0?base+(rule.mode==="flat"?Math.max(0,Math.round(rule.value)):Math.ceil(base*rule.value/100)):0;

 function renderField(f:ServiceField){
  // Provider IDs and provider-cost fields are internal integration data, never customer inputs.
  if(["data","cable","electricity","exam","datapin"].includes(kind)&&f.field_key==="amount")return null;
  if(isVTU&&isInternalProviderField(f))return null;
  const value=form[f.field_key]??"";
  const common={value,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>set(f.field_key,e.target.value),placeholder:f.placeholder??undefined};
  if(f.field_type==="textarea")return <textarea {...common} rows={5} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/>;
  if(f.field_type==="select")return <select {...common} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="">Select an option</option>{(Array.isArray(f.options)?f.options:[]).map((option:any,i:number)=><option key={i} value={String(option?.value??option)}>{String(option?.label??option)}</option>)}</select>;
  return <input {...common} type={f.field_type==="number"?"number":f.field_type==="email"?"email":f.field_type==="tel"?"tel":"text"} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/>;
 }


 const submitting=useRef(false);
 const idemKey=useRef(typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2,10));
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(submitting.current)return;
  submitting.current=true;
  setLoading(true);setError("");
  if(kind==="data"&&!form.provider_plan_id){setError("Choose an available data plan first.");setLoading(false);submitting.current=false;return;}
  try{
   const supabase=createClient();const {data:{user}}=await supabase.auth.getUser();
   if(!user){submitting.current=false;router.push("/login");return;}
   if(params.slug==="jamb-services"){
    const selected=jambServices.find(item=>item.slug===form.jamb_service_slug);
    if(!selected)throw new Error("Choose the JAMB service you need.");
    if(!String(form.full_name||"").trim()||!String(form.phone||"").trim()||!String(form.exam_year||"").trim())throw new Error("Provide your name, phone number and exam year.");
    const createOrder=await fetch("/api/orders/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      idempotency_key:idemKey.current,slug:selected.slug,
      customer_note:form.request_details||"",
      form_data:{...form,jamb_service_slug:selected.slug,jamb_service_title:selected.title,service_fulfilment:"manual_via_whatsapp_or_admin"}
    })});
    const created=await createOrder.json();
    if(!createOrder.ok)throw new Error(created?.error||"Could not create this JAMB service order.");
    router.push("/dashboard/orders?new="+created.id+"&pay=1");
    setLoading(false);return;
   }
   const providerAliases=["provider_id","disco_id","service_provider","electricity_provider","electricity_company","distribution_company","disco"];
   const missing=fields.find(f=>{
    const normalizedKey=String(f.field_key||"").toLowerCase().replace(/[\\s-]+/g,"_");
    const normalizedLabel=String(f.label||"").toLowerCase();
    // Examination Pins uses the visible provider selector above. Ignore every
    // legacy exam-provider field by key or label, even if old DB metadata uses
    // a different key and regardless of the derived service kind.
    if(params.slug==="data-pins"&&(/plan.?id/i.test(normalizedKey)||/plan.?id/i.test(normalizedLabel)))return false;
    if(params.slug==="exam-pins"&&(
      normalizedKey.includes("exam_provider")||
      normalizedKey==="provider"||
      normalizedKey==="provider_id"||
      normalizedLabel.includes("exam provider")||
      normalizedLabel.includes("examination provider")
    ))return false;
    // Data PINs have visible network, denomination and quantity controls; ignore hidden legacy plan-ID fields.
    if(params.slug==="data-pins"||kind==="datapin")return false;
    if(!f.required||String(form[f.field_key]??"").trim())return false;
    // These VTU forms render their own provider/amount/quantity controls above.
    // Their legacy service_fields rows are intentionally hidden, so validating
    // those hidden required fields blocks checkout even after the customer has
    // selected WAEC/NECO/NABTEB in the visible exam selector.
    if(params.slug==="exam-pins"||kind==="exam")return false;
    if(!isVTU||isInternalProviderField(f))return !isVTU;
    if(["data","cable","electricity","exam","datapin"].includes(kind)&&f.field_key==="amount")return false;
    if(kind==="data"&&f.field_key==="network")return false;
    if(kind==="electricity"&&providerAliases.includes(f.field_key))return false;
    return true;
   });
   if(missing)throw new Error("Please provide: "+missing.label+".");
   let orderAmount=0;let orderForm={...form};
   if(isVTU){
    const calculatedProviderAmount=providerAmount;
    if(kind==="data"||kind==="cable"){
      orderForm={...orderForm,provider_amount:String(calculatedProviderAmount),service_fee:String(serviceFee)};
    }
    if(["airtime","data","electricity","exam","datapin","cable"].includes(kind)){
      if(!Number.isFinite(providerAmount)||providerAmount<=0)throw new Error("Enter a valid amount.");
      orderForm={...orderForm,provider_amount:String(calculatedProviderAmount),service_fee:String(serviceFee)};
    }
    orderAmount=calculatedProviderAmount+serviceFee;
    
   }else{
    const {data:dbService}=await supabase.from("services").select("id,price,price_type,active").eq("slug",params.slug).eq("active",true).maybeSingle();
    if(!dbService)throw new Error("This service is no longer available.");
    orderAmount=Number(dbService.price??0);
   }
   const {data:dbService}=await supabase.from("services").select("id,price,price_type,active").eq("slug",params.slug).eq("active",true).maybeSingle();
   if(!dbService)throw new Error("This service is no longer available.");
   const reference="PCR-"+Date.now().toString().slice(-10);
   const createOrder=await fetch("/api/orders/create",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idempotency_key:idemKey.current,slug:params.slug,amount:orderAmount,customer_note:orderForm.request_details||"",form_data:orderForm})});
   const created=await createOrder.json();
   if(!createOrder.ok)throw new Error(created?.error||"Could not submit this request.");
   router.push(orderAmount>0?"/dashboard/orders?new="+created.id+"&pay=1":"/dashboard/orders?new="+created.id);
  }catch(err){
   const message=err instanceof Error?err.message:"Could not submit this request.";
   submitting.current=false;
   setError(/WOODPAY_|Cloudflare|Just a moment|challenge-platform|<\s*!doctype|<\s*html|fetch failed|timed?\s*out|ECONN|ENOTFOUND/i.test(message)||message.length>240?SERVICE_UNAVAILABLE_MESSAGE:message);
   setLoading(false);
  }
 }

 if(pageLoading)return <main className="section"><div className="container"><p className="text-slate-500">Loading service…</p></div></main>;
 if(!service)return <main className="section"><div className="container"><h1 className="text-2xl font-black">Service not found or unavailable</h1></div></main>;

 return <main className="section bg-slate-50"><div className="container"><div className="mx-auto max-w-2xl rounded-3xl bg-white p-6 shadow-soft sm:p-8">
  <p className="text-xs font-bold uppercase tracking-[.16em] text-[#0757d5]">Service request</p><h1 className="mt-2 text-3xl font-black">{service.title}</h1>
  <p className="mt-2 text-sm text-slate-500">{params.slug==="jamb-services"?"Choose the JAMB service you need. Submit your request, pay securely online, and optionally send the order details to PCR on WhatsApp afterward.":isVTU?"Enter your details and continue to payment.":service.price_type==="fixed"&&service.price!=null?"Price: ₦"+Number(service.price).toLocaleString()+".":"Submit your details."}</p>
  {error&&<div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
  <form onSubmit={submit} className="mt-7 space-y-5">
   {[["full_name","Full name","text"],["phone","Phone number","tel"],["email","Email","email"]].map(([k,l,t])=><label key={k} className="block text-sm font-bold">{l}<input required={k!=="email"} value={form[k]??""} onChange={e=>set(k,e.target.value)} type={t} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>)}
   {params.slug==="jamb-services"&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <label className="block text-sm font-bold">JAMB service needed *
     <select required value={form.jamb_service_slug||""} onChange={e=>set("jamb_service_slug",e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3">
      <option value="">Choose a service</option>{jambServices.map(item=><option key={item.slug} value={item.slug}>{item.title} — ₦{(Number(item.price||0)+(rules.jamb.mode==="flat"?Math.round(rules.jamb.value):Math.ceil(Number(item.price||0)*rules.jamb.value/100))).toLocaleString()}</option>)}
     </select>
    </label>
    <label className="block text-sm font-bold">JAMB registration number (if available)<input value={form.jamb_registration_number||""} onChange={e=>set("jamb_registration_number",e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
    <label className="block text-sm font-bold">Exam year *<input required value={form.exam_year||""} onChange={e=>set("exam_year",e.target.value)} placeholder="e.g. 2026" inputMode="numeric" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
   </div>}
   {kind==="electricity"&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <label className="block text-sm font-bold">Electricity provider *
     <select value={form.provider_id||form.disco_id||form.electricity_provider||form.service_provider||""} onChange={e=>setForm(x=>({...x,provider_id:e.target.value,disco_id:e.target.value,electricity_provider:e.target.value,service_provider:e.target.value,electricity_company:e.target.value,distribution_company:e.target.value,disco:e.target.value}))} required disabled={utilityLoading||utilityProviders.length===0} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="">{utilityLoading?"Loading providers…":utilityError?"Service temporarily unavailable":"Choose your electricity provider"}</option>{utilityProviders.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
    </label>
    <label className="block text-sm font-bold">Meter number *<input value={form.meter_number||""} onChange={e=>set("meter_number",e.target.value)} required inputMode="numeric" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
    <label className="block text-sm font-bold">Meter type *
     <select value={form.meter_type||"1"} onChange={e=>set("meter_type",e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="1">Prepaid</option><option value="2">Postpaid</option></select>
    </label>
    <label className="block text-sm font-bold">Electricity amount (minimum ₦1,000) *<input type="number" min="1000" step="100" value={form.amount||""} onChange={e=>set("amount",e.target.value)} required className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
    {utilityError&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{SERVICE_UNAVAILABLE_MESSAGE}</p>}
   </div>}
   {kind==="exam"&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <label className="block text-sm font-bold">Exam PIN type *
     <select value={form.exam_type||""} onChange={e=>set("exam_type",e.target.value)} required disabled={utilityLoading||utilityProviders.length===0} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="">{utilityLoading?"Loading exam providers…":utilityError?"Service temporarily unavailable":"Choose exam body"}</option>{utilityProviders.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
    </label>
    <label className="block text-sm font-bold">Quantity *<input type="number" min="1" max="10" step="1" value={form.quantity||"1"} onChange={e=>set("quantity",e.target.value)} required className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
    {utilityError||(!utilityLoading&&utilityProviders.length===0)?<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{SERVICE_UNAVAILABLE_MESSAGE}</p>:examPriceConfigured?<p className="text-sm text-slate-600">Price per PIN: ₦{Math.round(total/Math.max(1,Number(form.quantity||1))).toLocaleString()}. PINs are delivered after the provider completes processing.</p>:<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Choose WAEC, NECO or NABTEB to see the PIN price.</p>}
    {utilityError&&<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{utilityError}</p>}
   </div>}
   {kind==="datapin"&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <label className="block text-sm font-bold">Network *
     <select value={form.network||"mtn"} onChange={e=>{set("network",e.target.value);set("denomination","");}} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="mtn">MTN</option><option value="airtel">Airtel</option><option value="glo">Glo</option><option value="9mobile">9mobile</option></select>
    </label>
    <label className="block text-sm font-bold">Recharge card PIN denomination *
     <select value={form.denomination||""} onChange={e=>set("denomination",e.target.value)} required disabled={epinLoading||epinDenominations.length===0} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="">{epinLoading?"Loading denominations…":epinError?"Service temporarily unavailable":"Choose denomination"}</option>{epinDenominations.map(d=><option key={d.value} value={d.value}>{d.label}</option>)}</select>
    </label>
    <label className="block text-sm font-bold">Quantity *<input type="number" min="1" max="10" step="1" value={form.quantity||"1"} onChange={e=>set("quantity",e.target.value)} required className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
    {epinError&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{SERVICE_UNAVAILABLE_MESSAGE}</p>}
   </div>}
   {kind==="isp"&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <label className="block text-sm font-bold">Internet provider *
     <select value={form.isp_provider||""} onChange={e=>{set("isp_provider",e.target.value);set("provider_plan_id","");set("provider_amount","");}} required className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="">Choose provider</option><option value="smile">Smile</option><option value="spectranet">Spectranet</option></select></label>
    <label className="block text-sm font-bold">Plan *
     <select value={form.provider_plan_id||""} onChange={e=>{const p=ispPlans.find(x=>x.id===e.target.value);set("provider_plan_id",e.target.value);set("provider_amount",p?String(p.price):"");set("plan_name",p?p.name:"");}} required disabled={!form.isp_provider||ispLoading||ispPlans.length===0} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="">{ispLoading?"Loading plans…":"Choose plan"}</option>{ispPlans.map(p=><option key={p.id} value={p.id}>{p.name} — ₦{feeOn(Number(p.price)).toLocaleString()}</option>)}</select>
     {ispError&&<span className="mt-1 block text-xs font-normal text-red-600">{ispError}</span>}</label>
    <label className="block text-sm font-bold">{form.isp_provider==="spectranet"?"Spectranet router / account ID":"Smile account number or phone number"} *
     <input value={form.account_id||""} onChange={e=>set("account_id",e.target.value.replace(/\s/g,""))} required minLength={3} maxLength={30} autoComplete="off" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
   </div>}
   {kind==="cable"&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <label className="block text-sm font-bold">TV package *
     <select value={form.provider_plan_id||""} disabled={cableLoading||cablePlans.length===0} onChange={e=>{const plan=cablePlans.find(p=>p.id===e.target.value);set("provider_plan_id",plan?.id||"");set("provider_amount",plan?String(plan.price):"");set("plan_name",plan?.name||"");}} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3">
      <option value="">{cableLoading?"Loading packages…":cableError?"Service temporarily unavailable":cablePlans.length?"Choose a package":"No packages available"}</option>
      {cablePlans.map(plan=><option key={plan.id} value={plan.id}>{plan.name} — ₦{feeOn(Number(plan.price)).toLocaleString()}</option>)}
     </select>
    </label>
    <label className="block text-sm font-bold">Smartcard / IUC number *
     <input value={form.smartcard||form.smartcard_number||form.iuc_number||""} onChange={e=>set("smartcard",e.target.value)} required inputMode="numeric" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3" placeholder="Enter the number on your decoder"/>
    </label>
    {cableError&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{SERVICE_UNAVAILABLE_MESSAGE}</p>}
   </div>}
   {kind==="data"&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <label className="block text-sm font-bold">Network *
     <select value={form.network||"mtn"} onChange={e=>{set("network",e.target.value);set("provider_plan_id","");set("provider_amount","");set("plan_name","");set("plan_type","");}} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3">
      <option value="mtn">MTN</option><option value="airtel">Airtel</option><option value="glo">Glo</option><option value="9mobile">9mobile</option>
     </select>
    </label>
    <div className="block text-sm font-bold">Data plan *
     {(()=>{
      const planTypes=Array.from(new Set(dataPlans.map(p=>p.planType).filter(Boolean)));
      const byType=dataPlans.filter(p=>planTypeFilter==="all"||p.planType===planTypeFilter);
      const durations=(["daily","weekly","monthly","other"] as Duration[]).filter(d=>byType.some(p=>validityBucket(p.validity)===d));
      const visible=byType.filter(p=>planDuration==="all"||validityBucket(p.validity)===planDuration).sort((a,b)=>a.price-b.price);
      const chosen=dataPlans.find(p=>p.id===form.provider_plan_id);
      return <>
       {planTypes.length>1&&<div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Plan type">
        {[["all","All",dataPlans.length] as [string,string,number],...planTypes.map(t=>[t,planTypeLabel(t),dataPlans.filter(p=>p.planType===t).length] as [string,string,number])].map(([k,l,n])=><button type="button" role="tab" aria-selected={planTypeFilter===k} key={k} onClick={()=>setPlanTypeFilter(k)} className={"shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition "+(planTypeFilter===k?"border-[#0757d5] bg-[#0757d5] text-white":"border-slate-200 bg-white text-slate-600 hover:border-[#0757d5]")}>{l} <span className="opacity-70">{n}</span></button>)}
       </div>}
       {durations.length>1&&<div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Plan duration">
        {([["all","Any duration",byType.length]] as [string,string,number][]).concat(durations.map(d=>[d,DURATION_LABEL[d],byType.filter(p=>validityBucket(p.validity)===d).length] as [string,string,number])).map(([k,l,n])=><button type="button" role="tab" aria-selected={planDuration===k} key={k} onClick={()=>setPlanDuration(k)} className={"shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition "+(planDuration===k?"border-slate-800 bg-slate-800 text-white":"border-slate-200 bg-white text-slate-600 hover:border-slate-400")}>{l} <span className="opacity-70">{n}</span></button>)}
       </div>}
       {plansLoading?<p className="mt-2 rounded-xl bg-slate-50 p-4 text-sm font-medium text-slate-500">Loading live plans…</p>
        :visible.length?<div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Data plans">
         {visible.map(plan=>{const on=form.provider_plan_id===plan.id;return <button type="button" role="radio" aria-checked={on} key={plan.id} onClick={()=>{set("provider_plan_id",plan.id);set("provider_amount",String(plan.price));set("plan_name",plan.name);set("plan_validity",prettyValidity(plan.validity));set("plan_type",plan.planType||"");}} className={"flex flex-col items-start rounded-2xl border p-3 text-left transition "+(on?"border-[#0757d5] bg-blue-50 ring-2 ring-[#0757d5]/30":"border-slate-200 bg-white hover:border-[#0757d5]")}>
          <span className="text-base font-black text-slate-900">{cleanPlanName(plan.name)}</span>
          {plan.planType&&<span className={"mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold "+planTypeTone(plan.planType)}>{planTypeLabel(plan.planType)}</span>}
          {plan.validity&&<span className="mt-1.5 text-xs font-medium text-slate-500">{prettyValidity(plan.validity)}</span>}
          <span className="mt-2 text-sm font-black text-[#0757d5]">₦{feeOn(Number(plan.price)).toLocaleString()}</span>
         </button>;})}
        </div>
        :<p role="status" className="mt-2 rounded-xl bg-slate-50 p-4 text-sm font-medium text-slate-500">{plansError?"Service temporarily unavailable":"No plans available"}</p>}
       {chosen&&<p className="mt-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">Selected: {String(form.network||"mtn").toUpperCase()} · {cleanPlanName(chosen.name)}{chosen.planType?" · "+planTypeLabel(chosen.planType):""}{chosen.validity?" · "+prettyValidity(chosen.validity):""} — ₦{feeOn(Number(chosen.price)).toLocaleString()}</p>}
      </>;
     })()}
    </div>
    {plansError&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{SERVICE_UNAVAILABLE_MESSAGE}</p>}
    {!plansLoading&&!plansError&&dataPlans.length===0&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{SERVICE_UNAVAILABLE_MESSAGE}</p>}
   </div>}
   {params.slug!=="jamb-services"&&fields.filter(f=>!(isVTU&&(isInternalProviderField(f)||["cable","electricity","exam","datapin"].includes(kind)||((kind==="data"||kind==="cable")&&f.field_key==="amount")||(kind==="data"&&f.field_key==="network")))).map(f=><label key={f.field_key} className="block text-sm font-bold">{f.label}{f.required&&<span className="text-red-500"> *</span>}{renderField(f)}</label>)}
   {isVTU&&providerAmount>0&&<div className="rounded-2xl bg-slate-50 p-4 text-sm"><div className="flex justify-between text-base"><span className="font-black">Amount to pay</span><b>₦{total.toLocaleString()}</b></div></div>}
   {jambFields.length>0&&<div className="space-y-4 rounded-2xl border border-slate-200 p-4">
    <div><p className="font-black">Your JAMB details</p><p className="text-xs text-slate-500">Enter them exactly as they appear on your JAMB profile. Our team uses these to process your request.</p></div>
    {jambNoteFor(jambSlug)&&<p className="rounded-lg bg-blue-50 p-3 text-xs text-blue-900">{jambNoteFor(jambSlug)}</p>}
    {jambFields.map(f=><label key={f.key} className="block text-sm font-bold">{f.label}{f.required&&<span className="text-red-500"> *</span>}
     {f.type==="select"
      ?<select required={f.required} value={form[f.key]||""} onChange={e=>set(f.key,e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"><option value="">Select</option>{(f.options||[]).map(o=><option key={o} value={o}>{o}</option>)}</select>
      :<input type={f.type} required={f.required} value={form[f.key]||""} onChange={e=>set(f.key,e.target.value)} placeholder={f.placeholder} autoComplete="off" maxLength={f.max||120} pattern={f.pattern?f.pattern.source:undefined} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/>}
     {f.help&&<span className="mt-1 block text-xs font-normal text-slate-500">{f.help}</span>}</label>)}
   </div>}
   <label className="block text-sm font-bold">Request details{!fields.length&&!isVTU&&params.slug!=="jamb-services"&&<span className="text-red-500"> *</span>}<textarea required={!fields.length&&!isVTU&&params.slug!=="jamb-services"} value={form.request_details??""} onChange={e=>set("request_details",e.target.value)} rows={5} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3" placeholder="Tell us anything else we should know."/></label>
   <button disabled={loading||(kind==="data"&&(!form.provider_plan_id||plansLoading||Boolean(plansError)))||(kind==="cable"&&(!form.provider_plan_id||!form.smartcard||cableLoading||Boolean(cableError)))||(kind==="electricity"&&(!form.provider_id||!form.meter_number||Number(form.amount)<1000||utilityLoading||Boolean(utilityError)))||(kind==="exam"&&(!form.exam_type||!Number.isInteger(Number(form.quantity))||Number(form.quantity)<1||Number(form.quantity)>10||!examPriceConfigured||utilityLoading||Boolean(utilityError)))||(kind==="datapin"&&(!form.denomination||!Number.isInteger(Number(form.quantity))||Number(form.quantity)<1||Number(form.quantity)>10||epinLoading||Boolean(epinError)))} className="w-full rounded-xl bg-[#0757d5] px-5 py-3.5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">{loading?"Submitting…":params.slug==="jamb-services"?"Continue to payment":kind==="exam"&&!examPriceConfigured?"Price unavailable":isVTU&&total>0?"Continue to payment":"Submit"}</button>
  </form>
 </div></div></main>;
}
