import {NextResponse,type NextRequest} from "next/server";
import {verifyAndCreditPaystackPurchase,verifyPaystackWebhook} from "@/lib/paystack/server";
import {createAdsAdminClient,verifyAndActivateAdPayment} from "@/lib/ads/server";
import {sendAdvertiserNotice} from "@/lib/ads/email";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const rawBody=await request.text();
 if(!verifyPaystackWebhook(rawBody,request.headers))return NextResponse.json({error:"Invalid Paystack webhook signature."},{status:401});
 // Paystack sends a provider-defined JSON payload; the signature is verified before parsing.
 // eslint-disable-next-line @typescript-eslint/no-explicit-any
 let event:any;try{event=JSON.parse(rawBody);}catch{return NextResponse.json({error:"Invalid webhook payload."},{status:400});}
 const type=String(event.event||"");const data=event.data||{};
 try{
  if(type.startsWith("refund.")){
   const reference=String(data.transaction_reference||data.transaction?.reference||"");if(!reference)return NextResponse.json({received:true,ignored:true});
   const db=createAdsAdminClient();const {data:payment}=await db.from("ad_payments").select("id,advertiser_id,campaign_id").eq("provider_reference",reference).maybeSingle();if(!payment)return NextResponse.json({received:true,ignored:true});
   const status=type==="refund.processed"?"succeeded":type==="refund.failed"?"failed":type==="refund.needs-attention"?"needs_attention":type==="refund.processing"?"processing":"pending";
   const {data:refund}=await db.from("ad_refunds").select("id,status").eq("payment_id",payment.id).in("status",["processing","pending","needs_attention","succeeded","failed"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
   const refundStatusChanged=Boolean(refund&&refund.status!==status);
   if(refund)await db.from("ad_refunds").update({status,provider_refund_id:String(data.id||""),provider_response:data,updated_at:new Date().toISOString()}).eq("id",refund.id);
   if(status==="succeeded")await db.from("ad_payments").update({status:"refunded",updated_at:new Date().toISOString()}).eq("id",payment.id);
   if(status==="failed")await db.from("ad_payments").update({status:"paid",updated_at:new Date().toISOString()}).eq("id",payment.id);
   const {data:account}=await db.from("advertiser_accounts").select("user_id,contact_email").eq("id",payment.advertiser_id).maybeSingle();
   if(refundStatusChanged&&account?.user_id)await db.from("notifications").insert({recipient_id:account.user_id,type:"advertising_refund_status",message:"Your advertising refund status is now "+status+".",is_read:false});
   try{if(refundStatusChanged)await sendAdvertiserNotice(account?.contact_email,"Advertising refund "+status,status==="succeeded"?"Paystack confirms your advertising refund has been processed. Bank posting may take additional business days.":status==="failed"?"Paystack could not complete the refund. Please contact support if you need assistance.":"Your advertising refund is being processed by Paystack.","ad-refund-"+reference+"-"+type);}catch{}
   return NextResponse.json({received:true,processed:true,product:"advertising_refund"});
  }
  if(type==="charge.dispute.create"||type==="charge.dispute.remind"||type==="charge.dispute.resolve"){
   const reference=String(data.transaction?.reference||data.transaction_reference||"");if(!reference)return NextResponse.json({received:true,ignored:true});
   const db=createAdsAdminClient();const {data:payment}=await db.from("ad_payments").select("id,advertiser_id,campaign_id").eq("provider_reference",reference).maybeSingle();if(!payment)return NextResponse.json({received:true,ignored:true});
   const status=type==="charge.dispute.resolve"?"resolved":type==="charge.dispute.remind"?"reminded":"open";
   const {data:existing}=await db.from("ad_payment_disputes").select("id,status").eq("payment_id",payment.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
   const disputeStatusChanged=!existing||existing.status!==status;
   if(existing)await db.from("ad_payment_disputes").update({provider_dispute_id:String(data.id||""),event_type:type,status,resolution:data.resolution||null,provider_payload:data,updated_at:new Date().toISOString()}).eq("id",existing.id);
   else await db.from("ad_payment_disputes").insert({payment_id:payment.id,advertiser_id:payment.advertiser_id,provider_reference:reference,provider_dispute_id:String(data.id||""),event_type:type,status,resolution:data.resolution||null,provider_payload:data});
   if(status!=="resolved")await db.from("ad_campaigns").update({status:"paused",updated_at:new Date().toISOString()}).eq("id",payment.campaign_id);
   const {data:account}=await db.from("advertiser_accounts").select("user_id,contact_email").eq("id",payment.advertiser_id).maybeSingle();
   if(disputeStatusChanged&&account?.user_id)await db.from("notifications").insert({recipient_id:account.user_id,type:"advertising_payment_dispute",message:"A payment dispute update has been received for your advertising payment. Check the advertiser centre.",is_read:false});
   try{if(disputeStatusChanged)await sendAdvertiserNotice(account?.contact_email,"Advertising payment dispute",status==="resolved"?"Paystack has updated the dispute on your advertising payment. DSquare Stories has recorded the resolution.":"A payment dispute has been opened on your advertising campaign. The campaign has been paused while the payment issue is reviewed.","ad-dispute-"+reference+"-"+type);}catch{}
   return NextResponse.json({received:true,processed:true,product:"advertising_dispute"});
  }
  if(type!=="charge.success")return NextResponse.json({received:true});
  const reference=data.reference;if(!reference)return NextResponse.json({error:"Missing transaction reference."},{status:400});
  if(data.metadata?.product_type==="competition_entry"||String(reference).startsWith("DSQCOMP")){
   const secret=process.env.PAYSTACK_MODE==="test"?process.env.PAYSTACK_TEST_SECRET_KEY:process.env.PAYSTACK_SECRET_KEY;
   if(!secret)throw new Error("Paystack is not configured.");
   const verify=await fetch("https://api.paystack.co/transaction/verify/"+encodeURIComponent(String(reference)),{headers:{Authorization:"Bearer "+secret,Accept:"application/json"},cache:"no-store"});
   const verified=await verify.json().catch(()=>null) as {status?:boolean;message?:string;data?:{status?:string;reference?:string;amount?:number;currency?:string;domain?:string}}|null;
   if(!verify.ok||!verified?.status||!verified.data||verified.data.status!=="success"||verified.data.reference!==reference)throw new Error(verified?.message||"Paystack could not verify the competition payment.");
   const expectedDomain=process.env.PAYSTACK_MODE==="test"?"test":"live";
   if(verified.data.domain!==expectedDomain)throw new Error("Competition payment mode mismatch.");
   const admin=createAdsAdminClient();
   const {data:fulfilled,error}=await admin.rpc("fulfill_competition_entry_payment",{p_reference:String(reference),p_amount_minor:Number(verified.data.amount),p_currency:String(verified.data.currency),p_provider_payload:data});
   if(error)throw new Error(error.message);
   return NextResponse.json({received:true,processed:true,product:"competition_entry",result:fulfilled});
  }
  if(data.metadata?.product_type==="advertising"||String(reference).startsWith("DSQAD")){await verifyAndActivateAdPayment(reference);return NextResponse.json({received:true,processed:true,product:"advertising"});}
  await verifyAndCreditPaystackPurchase(reference);
  return NextResponse.json({received:true,processed:true});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Unable to process Paystack event."},{status:400});}
}
