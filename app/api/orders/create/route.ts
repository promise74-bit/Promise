import { prettyValidity } from "@/lib/data-plans";
import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {getWoodpayIspPlans,woodpayVerifyIsp,getWoodpayPinPlans,getWoodpayDataPlans,getWoodpayCablePlans,getWoodpayDiscos,woodpayVerifyCable,woodpayVerifyElectricity,meterTypeName} from "@/lib/woodpay";
import {getMarkupRules,feeFor,ruleLabel} from "@/lib/markup";
import {examUnitPrices} from "@/lib/exam-prices";
import {JAMB_SERVICE_PRICES} from "@/lib/jamb-prices";
import {jambFieldsFor} from "@/lib/jamb-fields";
import {customerSafeError} from "@/lib/service-errors";
import {sendOrderEmail} from "@/lib/order-emails";

const VTU_SLUGS=new Set(["airtime-recharge","data-subscription","dstv-subscription","gotv-subscription","startimes-subscription","electricity-bill","exam-pins","data-pins"]);
const clean=(v:unknown)=>String(v??"").trim();
const serviceFee=(amount:number,rate:number)=>Math.ceil(amount*rate/100);
export async function POST(request:Request){
 try{
  const body=await request.json();
  const slug=clean(body.slug);
  const formData=body.form_data&&typeof body.form_data==="object"?body.form_data:{};
  const customerNote=clean(body.customer_note);
  const idemKey=clean(body.idempotency_key);
  const hasIdem=/^[A-Za-z0-9-]{8,64}$/.test(idemKey);
  if(!slug)return NextResponse.json({error:"Service is required."},{status:400});
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return NextResponse.json({error:"You must be logged in."},{status:401});
  const admin=createAdminClient();
  // Double-tap / retry protection: the same idempotency key returns the order that was already created.
  if(hasIdem){
   const {data:dup}=await admin.from("orders").select("id,amount").eq("customer_id",user.id).eq("form_data->>idempotency_key",idemKey).maybeSingle();
   if(dup)return NextResponse.json({id:dup.id,amount:Number(dup.amount),quoteRequired:false,duplicate:true});
  }
  const {data:service,error:serviceError}=await admin.from("services").select("id,slug,title,category,price,price_type,active").eq("slug",slug).eq("active",true).maybeSingle();
  if(serviceError)throw serviceError;
  if(!service)return NextResponse.json({error:"This service is no longer available."},{status:404});

  let finalAmount=VTU_SLUGS.has(slug)?Number(body.amount||0):(String(service.category||"").trim().toUpperCase()==="JAMB"&&slug!=="jamb-services"?(JAMB_SERVICE_PRICES[slug]??(service.price_type==="fixed"?Number(service.price||0):1000)):JAMB_SERVICE_PRICES[slug]??(service.price_type==="fixed"?Number(service.price||0):0));
  let verifiedFormData:Record<string,any>={...formData};

  const rules=await getMarkupRules(admin);
  if(String(service.category||"").trim().toUpperCase()==="JAMB"&&slug!=="jamb-services"){
   const defs=jambFieldsFor(slug);
   const missing=defs.filter(f=>f.required&&!clean(formData[f.key]));
   if(missing.length)return NextResponse.json({error:"Please fill in: "+missing.map(f=>f.label).join(", ")+"."},{status:400});
   const bad=defs.find(f=>f.pattern&&clean(formData[f.key])&&!f.pattern.test(clean(formData[f.key])));
   if(bad)return NextResponse.json({error:bad.label+" does not look right. Please check it."},{status:400});
   for(const k of Object.keys(verifiedFormData))if(k.startsWith("jamb_")&&typeof verifiedFormData[k]==="string")verifiedFormData[k]=String(verifiedFormData[k]).trim().slice(0,200);
  }
  if(String(service.category||"").trim().toUpperCase()==="JAMB"&&slug!=="jamb-services"&&finalAmount>0){
   const fee=feeFor(rules.jamb,finalAmount);
   verifiedFormData={...verifiedFormData,list_price:String(finalAmount),service_fee:String(fee),service_fee_rate:ruleLabel(rules.jamb)};
   finalAmount=finalAmount+fee;
  }
  if(slug==="airtime-recharge"){
   const network=clean(formData.network||formData.network_id).toLowerCase();
   const phone=clean(formData.phone_number||formData.mobile_number||formData.phone).replace(/\D/g,"");
   const airtimeAmount=Number(formData.amount||body.amount||0);
   if(!["mtn","airtel","glo","9mobile"].includes(network)||!(/^(0\d{10}|234\d{10})$/).test(phone)||!Number.isInteger(airtimeAmount)||airtimeAmount<50)return NextResponse.json({error:"Choose a supported network, enter a valid phone number and use at least ₦50."},{status:400});
   const fee=feeFor(rules.airtime,airtimeAmount);
   finalAmount=airtimeAmount+fee;
   verifiedFormData={...verifiedFormData,network,phone_number:phone,provider_amount:String(airtimeAmount),service_fee:String(fee),service_fee_rate:ruleLabel(rules.airtime)};
  }

  if(slug==="data-subscription"){
   const network=clean(formData.network).toLowerCase();
   const selectedPlanId=clean(formData.provider_plan_id||formData.plan_id);
   if(!network||!selectedPlanId)return NextResponse.json({error:"Choose a network and data plan."},{status:400});
   const plans=await getWoodpayDataPlans(network);
   const selected=plans.find(plan=>String(plan.id)===selectedPlanId);
   if(!selected)return NextResponse.json({error:"That data plan is no longer available. Refresh the list and choose another."},{status:409});
   const fee=feeFor(rules.data,selected.price);
   finalAmount=selected.price+fee;
   verifiedFormData={...verifiedFormData,network,network_id:String(selected.networkId??""),provider_plan_id:selected.id,plan_name:selected.name,provider_amount:String(selected.price),plan_validity:prettyValidity(selected.validity),plan_type:selected.planType||"",service_fee:String(fee),service_fee_rate:ruleLabel(rules.data)};
  }

  if(["dstv-subscription","gotv-subscription","startimes-subscription"].includes(slug)){
   const provider=slug==="dstv-subscription"?"dstv":slug==="gotv-subscription"?"gotv":"startimes";
   const planId=clean(formData.provider_plan_id||formData.plan_id);
   const smartcard=clean(formData.smartcard||formData.smartcard_number||formData.iuc_number);
   if(!planId||!/^\d{5,15}$/.test(smartcard))return NextResponse.json({error:"Choose a TV package and enter a valid smartcard/IUC number."},{status:400});
   const plan=(await getWoodpayCablePlans(provider)).find(p=>p.id===planId);
   if(!plan)return NextResponse.json({error:"That TV package is no longer available. Refresh and choose another."},{status:409});
   const verification=await woodpayVerifyCable(provider,smartcard);
   if(!verification.ok)return NextResponse.json({error:"We could not verify that smartcard/IUC number. Check the number and try again."},{status:422});
   const fee=feeFor(rules.cable,plan.price);
   finalAmount=plan.price+fee;
   verifiedFormData={...verifiedFormData,provider_id:provider,provider_plan_id:planId,plan_name:plan.name,provider_amount:String(plan.price),service_fee:String(fee),service_fee_rate:ruleLabel(rules.cable),smartcard,verified_customer_name:verification.customerName};
  }

  if(slug==="electricity-bill"){
   const submitted=clean(formData.provider_id||formData.disco_id);
   const meterNumber=clean(formData.meter_number);
   const meterType=meterTypeName(formData.meter_type||formData.meter_type_id);
   const purchaseAmount=Number(formData.amount||0);
   if(!submitted||!/^\d{6,15}$/.test(meterNumber)||!Number.isInteger(purchaseAmount)||purchaseAmount<1000)return NextResponse.json({error:"Choose a disco, enter a valid meter number/type and use at least ₦1,000."},{status:400});
   const disco=(await getWoodpayDiscos()).find(d=>d.toLowerCase()===submitted.toLowerCase());
   if(!disco)return NextResponse.json({error:"Choose a valid electricity provider."},{status:400});
   const verification=await woodpayVerifyElectricity(disco,meterNumber,meterType);
   if(!verification.ok)return NextResponse.json({error:"We could not verify that meter. Check the provider, meter number and meter type."},{status:422});
   const fee=feeFor(rules.electricity,purchaseAmount);
   finalAmount=purchaseAmount+fee;
   verifiedFormData={...verifiedFormData,provider_id:disco,meter_number:meterNumber,meter_type:meterType==="postpaid"?2:1,provider_amount:String(purchaseAmount),service_fee:String(fee),service_fee_rate:ruleLabel(rules.electricity),verified_customer_name:verification.customerName};
  }

  if(slug==="internet-subscription"){
   const provider=clean(formData.isp_provider).toLowerCase();
   const planId=clean(formData.provider_plan_id);
   const accountId=clean(formData.account_id);
   if(!["smile","spectranet"].includes(provider)||!planId||!/^[A-Za-z0-9-]{3,30}$/.test(accountId))return NextResponse.json({error:"Choose a provider and plan, and enter a valid account / router ID."},{status:400});
   const plan=(await getWoodpayIspPlans(provider)).find(p=>p.id===planId);
   if(!plan)return NextResponse.json({error:"That plan is no longer available. Refresh and choose another."},{status:409});
   const verification=await woodpayVerifyIsp(provider,accountId);
   if(!verification.ok)return NextResponse.json({error:"We could not verify that account. Check the ID and try again."},{status:422});
   const fee=feeFor(rules.data,plan.price);
   finalAmount=plan.price+fee;
   verifiedFormData={...verifiedFormData,isp_provider:provider,provider_plan_id:planId,plan_name:plan.name,provider_amount:String(plan.price),service_fee:String(fee),service_fee_rate:ruleLabel(rules.data),account_id:accountId,verified_customer_name:verification.customerName};
  }

  // Exam PINs and recharge-card PINs are NOT on the WoodPay API. They are priced here and delivered manually by staff.
  if(slug==="exam-pins"){
   const text=clean(formData.exam_type||formData.provider_id).toLowerCase();
   const provider=text.includes("waec")?"waec":text.includes("neco")?"neco":(text.includes("nabteb")||text==="nabt")?"nabt":"";
   const quantity=Number(formData.quantity||1);
   if(!provider||!Number.isInteger(quantity)||quantity<1||quantity>10)return NextResponse.json({error:"Choose WAEC, NECO or NABTEB and a quantity from 1 to 10."},{status:400});
   const unitPrice=(await examUnitPrices())[provider]||0;
   if(unitPrice<=0)return NextResponse.json({error:"No selling price is configured for this exam PIN type."},{status:503});
   const providerAmount=unitPrice*quantity;
   const fee=serviceFee(providerAmount,5);
   finalAmount=providerAmount+fee;
   verifiedFormData={...verifiedFormData,exam_type:provider,provider_id:provider,quantity,provider_amount:String(providerAmount),unit_price:String(unitPrice),service_fee:String(fee),service_fee_rate:"5%"};
  }

  if(slug==="data-pins"){
   const network=clean(formData.network||formData.provider_id).toLowerCase();
   const denomination=Number(formData.denomination||0);
   const quantity=Number(formData.quantity||1);
   if(!["mtn","airtel","glo","9mobile"].includes(network)||!Number.isInteger(quantity)||quantity<1||quantity>10)return NextResponse.json({error:"Choose a supported network and quantity from 1 to 10."},{status:400});
   if(![100,200,500,1000,2000,5000,10000,20000].includes(denomination))return NextResponse.json({error:"That denomination is not currently available for this network."},{status:409});
   const plan=(await getWoodpayPinPlans(network)).find(p=>p.face===denomination);
   if(!plan)return NextResponse.json({error:"That denomination is not currently available for this network."},{status:409});
   const unitPrice=Math.max(denomination,plan.price); // never below our cost
   const providerAmount=unitPrice*quantity;
   const fee=serviceFee(providerAmount,5);
   finalAmount=providerAmount+fee;
   verifiedFormData={...verifiedFormData,network,provider_id:network,provider_plan_id:plan.id,plan_name:plan.label,denomination,quantity,provider_amount:String(providerAmount),unit_price:String(unitPrice),service_fee:String(fee),service_fee_rate:"5%"};
  }

  const requiresQuote=!VTU_SLUGS.has(slug)&&finalAmount===0&&(service.price_type!=="fixed"||Number(service.price||0)<=0);
  if(!Number.isFinite(finalAmount)||finalAmount<0||(finalAmount===0&&!requiresQuote))return NextResponse.json({error:"Invalid order amount."},{status:400});
  const reference="PCR-"+Date.now().toString().slice(-10);
  const {data:order,error:insertError}=await admin.from("orders").insert({
   reference,customer_id:user.id,service_id:service.id,status:"pending",payment_status:"unpaid",
   amount:finalAmount,customer_note:customerNote||null,form_data:hasIdem?{...verifiedFormData,idempotency_key:idemKey}:verifiedFormData
  }).select("id,amount").single();
  if(insertError&&hasIdem&&(insertError as any).code==="23505"){
   const {data:dup}=await admin.from("orders").select("id,amount").eq("customer_id",user.id).eq("form_data->>idempotency_key",idemKey).maybeSingle();
   if(dup)return NextResponse.json({id:dup.id,amount:Number(dup.amount),quoteRequired:false,duplicate:true});
  }
  if(insertError)throw insertError;

  // Server-priced services must persist exactly the amount calculated above.
  // A database trigger or schema rule that rewrites it must not leave a
  // zero-priced order stranded as "Awaiting quote".
  if(VTU_SLUGS.has(slug)&&Number(order.amount)!==finalAmount){
   const {error:deleteError}=await admin.from("orders").delete().eq("id",order.id);
   if(deleteError){
    console.error("Order amount integrity check failed and cleanup failed",{
     orderId:order.id,slug,expectedAmount:finalAmount,storedAmount:order.amount,deleteError
    });
   }
   return NextResponse.json({error:"The order price could not be saved correctly. Please try again or contact support."},{status:500});
  }

  await sendOrderEmail(order.id,"received",request);
  return NextResponse.json({id:order.id,amount:Number(order.amount),quoteRequired:requiresQuote});
 }catch(error){
  console.error("Create service order failed:", error);
  return NextResponse.json({error:customerSafeError(error,"Could not create this request. Please try again.")},{status:500});
 }
}
