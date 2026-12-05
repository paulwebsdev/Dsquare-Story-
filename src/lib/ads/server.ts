import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {getPaystackApiSecret} from "@/lib/paystack/server";
import {sendAdvertiserNotice} from "@/lib/ads/email";
export function createAdsAdminClient(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error("Advertising payment service is not configured.");
 return createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
}
export async function verifyAndActivateAdPayment(reference:string){
 const admin=createAdsAdminClient();
 const {data:payment,error}=await admin.from("ad_payments").select("id,advertiser_id,campaign_id,amount_minor,currency,status").eq("provider_reference",reference).maybeSingle();
 if(error||!payment)throw new Error("Advertising payment record was not found.");
 if(payment.status==="paid")return {ok:true,already_processed:true};
 const response=await fetch("https://api.paystack.co/transaction/verify/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+getPaystackApiSecret(),Accept:"application/json"},cache:"no-store"});
 const result=await response.json().catch(()=>null) as {status?:boolean;message?:string;data?:{status?:string;reference?:string;amount?:number;currency?:string;domain?:string;id?:number}}|null;
 if(!response.ok||!result?.status||!result.data)throw new Error(result?.message||"Paystack could not verify this advertising payment.");
 const p=result.data;const expected=process.env.PAYSTACK_MODE==="test"?"test":"live";
 if(p.domain!==expected||p.reference!==reference||p.amount!==Number(payment.amount_minor)||p.currency!==payment.currency)throw new Error("Paystack payment details do not match this campaign order.");
 if(p.status!=="success"){if(p.status==="failed"||p.status==="abandoned")await admin.from("ad_payments").update({status:"failed",updated_at:new Date().toISOString()}).eq("id",payment.id).eq("status","pending");throw new Error("Paystack reports this advertising payment as "+String(p.status||"not successful")+". You can start a new checkout if the payment failed.");}
 const {data,error:fulfillmentError}=await admin.rpc("process_advertising_payment",{p_reference:reference,p_amount_minor:p.amount,p_currency:p.currency,p_status:p.status,p_transaction_id:String(p.id||"")});
 if(fulfillmentError)throw new Error(fulfillmentError.message);
 const {data:account}=await admin.from("advertiser_accounts").select("contact_email,business_name").eq("id",payment.advertiser_id).maybeSingle();\n const {data:campaign}=await admin.from("ad_campaigns").select("name").eq("id",payment.campaign_id).maybeSingle();\n try{await sendAdvertiserNotice(account?.contact_email,"Advertising payment received","We received payment for your campaign "+(campaign?.name||"advertising campaign")+". Your invoice is available in the advertiser centre.","ad-payment-"+reference);}catch{}\n return data as {ok:boolean;already_processed?:boolean;invoice_number?:string};
}
