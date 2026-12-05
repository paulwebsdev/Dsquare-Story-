import {createHmac,timingSafeEqual} from "node:crypto";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";

export function getPaystackApiSecret(){
  const mode=process.env.PAYSTACK_MODE==="test"?"test":"live";
  const secret=mode==="test"?process.env.PAYSTACK_TEST_SECRET_KEY:process.env.PAYSTACK_SECRET_KEY;
  if(!secret) throw new Error(mode==="test"?"Paystack test secret key is not configured on the server.":"Paystack live secret key is not configured on the server.");
  return secret;
}

export function createPaystackAdminClient(){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key) throw new Error("Paystack fulfillment is not configured: add the Supabase service-role key to the server environment.");
  return createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
}

function safeHexEqual(expectedHex:string,receivedHex:string){
  if(!/^[0-9a-f]{128}$/i.test(receivedHex)) return false;
  const expected=Buffer.from(expectedHex,"hex");
  const received=Buffer.from(receivedHex,"hex");
  return expected.length===received.length&&timingSafeEqual(expected,received);
}

export function verifyPaystackWebhook(rawBody:string,headers:Headers){
  const signingSecret=process.env.PAYSTACK_WEBHOOK_SECRET;
  const modern=headers.get("paystack-signature");
  if(modern&&signingSecret){
    const parts=modern.split(",");
    const timestampPart=parts.find(part=>part.trim().startsWith("t="))?.trim().slice(2);
    const timestampNumber=Number(timestampPart);
    if(timestampPart&&/^\\d+$/.test(timestampPart)&&Number.isFinite(timestampNumber)&&Math.abs(Date.now()/1000-timestampNumber)<=300){
      const expected=createHmac("sha512",signingSecret).update(timestampPart+"."+rawBody).digest("hex");
      const signatures=parts
        .filter(part=>part.trim().startsWith("v1="))
        .map(part=>{
          const value=part.trim().slice(3);
          const separator=value.indexOf(":");
          return separator>=0?value.slice(separator+1):"";
        });
      if(signatures.some(signature=>safeHexEqual(expected,signature))) return true;
    }
  }

  // Paystack sends this legacy header alongside Paystack-Signature while the
  // account still has an API secret key. Keep it as a verified fallback during
  // migration to webhook signing secrets.
  const legacy=headers.get("x-paystack-signature");
  let secret:string;
  try{secret=getPaystackApiSecret();}catch{return false;}
  if(!legacy) return false;
  const expected=createHmac("sha512",secret).update(rawBody).digest("hex");
  return safeHexEqual(expected,legacy);
}

export async function verifyAndCreditPaystackPurchase(reference:string){
  const secret=getPaystackApiSecret();
  const response=await fetch("https://api.paystack.co/transaction/verify/"+encodeURIComponent(reference),{
    method:"GET",headers:{Authorization:"Bearer "+secret,Accept:"application/json"},cache:"no-store"
  });
  const result=await response.json().catch(()=>null) as {status?:boolean;message?:string;data?:{status?:string;reference?:string;amount?:number;currency?:string;domain?:string}}|null;
  if(!response.ok||!result?.status||!result.data) throw new Error(result?.message||"Paystack could not verify this transaction.");
  const payment=result.data;
  const expectedDomain=process.env.PAYSTACK_MODE==="test"?"test":"live";
  if(payment.domain!==expectedDomain) throw new Error("Payment mode does not match the server configuration.");
  if(payment.status!=="success"||payment.reference!==reference) throw new Error("Paystack has not confirmed this payment as successful.");
  if(!Number.isSafeInteger(payment.amount)||!payment.currency) throw new Error("Paystack returned invalid payment details.");
  const admin=createPaystackAdminClient();
  const {data,error}=await admin.rpc("process_paystack_coin_purchase",{
    p_reference:reference,p_amount_minor:payment.amount,p_currency:payment.currency,p_status:payment.status
  });
  if(error) throw new Error(error.message);
  return data as {ok:boolean;already_processed?:boolean;coins_credited?:number;new_balance?:number};
}
