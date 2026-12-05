import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient} from "@/lib/ads/server";
import {getPaystackApiSecret} from "@/lib/paystack/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
const ADMIN_ID="f33ec3d0-bf28-4127-b7ec-c5998f329c56";
export async function POST(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user||(user.id!==ADMIN_ID&&user.app_metadata?.role!=="admin"))return NextResponse.json({error:"Admin access required."},{status:403});
 const body=await request.json().catch(()=>null) as {payment_id?:string;reason?:string}|null;
 if(!body?.payment_id||!body.reason?.trim())return NextResponse.json({error:"Payment and refund reason are required."},{status:400});
 try{
  const db=createAdsAdminClient();const {data:payment,error}=await db.from("ad_payments").select("id,advertiser_id,campaign_id,provider_reference,amount_minor,currency,status").eq("id",body.payment_id).maybeSingle();
  if(error||!payment)return NextResponse.json({error:"Payment not found."},{status:404});
  if(payment.status!=="paid")return NextResponse.json({error:"Only paid advertising transactions can be refunded."},{status:409});
  const {data:existing}=await db.from("ad_refunds").select("id,status").eq("payment_id",payment.id).in("status",["processing","pending","needs_attention","succeeded"]).maybeSingle();
  if(existing)return NextResponse.json({error:"A refund has already been submitted or completed for this payment."},{status:409});
  const {data:refund,error:insertError}=await db.from("ad_refunds").insert({payment_id:payment.id,advertiser_id:payment.advertiser_id,provider_reference:payment.provider_reference,amount_minor:payment.amount_minor,currency:payment.currency,status:"processing",reason:body.reason.trim(),requested_by:user.id}).select("id").single();
  if(insertError||!refund)throw insertError||new Error("Unable to create refund record.");
  await db.from("ad_campaigns").update({status:"paused",updated_at:new Date().toISOString()}).eq("id",payment.campaign_id);
  const response=await fetch("https://api.paystack.co/refund",{method:"POST",headers:{Authorization:"Bearer "+getPaystackApiSecret(),"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({transaction:payment.provider_reference,amount:Number(payment.amount_minor),customer_note:"Advertising campaign refund",merchant_note:"DSquare Stories admin refund: "+body.reason.trim()}),cache:"no-store"});
  const result=await response.json().catch(()=>null) as {status?:boolean;message?:string;data?:{id?:number;status?:string}}|null;
  if(!response.ok||!result?.status||!result.data){await db.from("ad_refunds").update({status:"failed",provider_response:result||{},updated_at:new Date().toISOString()}).eq("id",refund.id);return NextResponse.json({error:result?.message||"Paystack could not accept the refund request."},{status:502});}
  const providerStatus=String(result.data.status||"pending").toLowerCase();const status=providerStatus==="processed"||providerStatus==="success"?"succeeded":providerStatus==="failed"?"failed":providerStatus==="needs-attention"?"needs_attention":providerStatus==="processing"?"processing":"pending";
  await db.from("ad_refunds").update({status,provider_refund_id:String(result.data.id||""),provider_response:result.data,updated_at:new Date().toISOString()}).eq("id",refund.id);
  if(status==="succeeded")await db.from("ad_payments").update({status:"refunded",updated_at:new Date().toISOString()}).eq("id",payment.id);
  await db.from("admin_audit_logs").insert({admin_id:user.id,action:"advertising_refund_requested",target_type:"ad_payment",target_id:payment.id,details:{reason:body.reason.trim(),status,amount_minor:payment.amount_minor}});
  return NextResponse.json({ok:true,status,message:status==="succeeded"?"Refund completed.":"Refund submitted to Paystack and is awaiting processing."});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to process refund."},{status:500});}
}