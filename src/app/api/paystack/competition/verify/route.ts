import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createPaystackAdminClient,getPaystackApiSecret} from "@/lib/paystack/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const reference=request.nextUrl.searchParams.get("reference");if(!reference)return NextResponse.json({error:"Missing payment reference."},{status:400});
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication is unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user)return NextResponse.json({error:"Sign in to verify this entry."},{status:401});
 try{
  const admin=createPaystackAdminClient();const {data:order,error}=await admin.from("competition_entry_payments").select("id,user_id,status,amount_minor,currency").eq("provider_reference",reference).eq("user_id",user.id).maybeSingle();
  if(error||!order)return NextResponse.json({error:"Competition payment was not found."},{status:404});
  if(order.status==="paid")return NextResponse.json({ok:true,already_processed:true});
  const secret=getPaystackApiSecret();const response=await fetch("https://api.paystack.co/transaction/verify/"+encodeURIComponent(reference),{headers:{Authorization:"Bearer "+secret,Accept:"application/json"},cache:"no-store"});
  const result=await response.json().catch(()=>null) as {status?:boolean;message?:string;data?:{status?:string;reference?:string;amount?:number;currency?:string;domain?:string}}|null;
  if(!response.ok||!result?.status||!result.data||result.data.status!=="success"||result.data.reference!==reference)return NextResponse.json({error:result?.message||"Paystack has not confirmed this payment yet."},{status:409});
  if(result.data.amount!==order.amount_minor||result.data.currency!==order.currency)return NextResponse.json({error:"Payment amount does not match the competition entry fee."},{status:409});
  const expected=process.env.PAYSTACK_MODE==="test"?"test":"live";if(result.data.domain!==expected)return NextResponse.json({error:"Payment mode mismatch."},{status:409});
  const {data:fulfilled,error:fulfillError}=await admin.rpc("fulfill_competition_entry_payment",{p_reference:reference,p_amount_minor:result.data.amount,p_currency:result.data.currency,p_provider_payload:result.data});
  if(fulfillError)throw fulfillError;return NextResponse.json({ok:true,result:fulfilled});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to verify competition payment."},{status:400});}
}
