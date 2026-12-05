import {NextResponse,type NextRequest} from "next/server";
import {randomUUID} from "node:crypto";
import {createClient} from "@/lib/supabase/server";
import {createPaystackAdminClient,getPaystackApiSecret} from "@/lib/paystack/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(request:NextRequest){
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication is not configured."},{status:503});
 const {data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Sign in before buying D-Coins."},{status:401});
 if(!user.email)return NextResponse.json({error:"Your account needs an email address to make a payment."},{status:400});
 const testCheckout=process.env.PAYSTACK_MODE==="test"&&process.env.PAYSTACK_TEST_CHECKOUT_ENABLED==="true";
 let secret:string;try{secret=getPaystackApiSecret();}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Paystack is not configured yet."},{status:503});}
 let admin;try{admin=createPaystackAdminClient();}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Payment service is not configured."},{status:503});}
 const body=await request.json().catch(()=>null) as {package_id?:string}|null;
 if(!body?.package_id)return NextResponse.json({error:"Choose a D-Coin package."},{status:400});
 if(!testCheckout){const {data:config,error:configError}=await admin.from("monetization_config").select("enabled,dcoins_enabled").eq("id",1).maybeSingle();if(configError)return NextResponse.json({error:"Unable to check D-Coin purchase availability."},{status:500});if(!config?.enabled||!config?.dcoins_enabled)return NextResponse.json({error:"D-Coin purchases are not open yet."},{status:403});}
 let packageQuery=admin.from("dcoin_packages").select("id,name,coin_amount,price_minor,currency,bonus_coins,is_active").eq("id",body.package_id);
 if(!testCheckout)packageQuery=packageQuery.eq("is_active",true);
 const {data:pack,error:packageError}=await packageQuery.maybeSingle();
 if(packageError||!pack)return NextResponse.json({error:"This D-Coin package is not available."},{status:404});
 if(pack.currency!=="NGN")return NextResponse.json({error:"Only NGN D-Coin packages are currently supported."},{status:400});
 const reference="DSQ"+randomUUID().replaceAll("-","").slice(0,24).toUpperCase();
 const coinAmount=Number(pack.coin_amount)+Number(pack.bonus_coins||0);
 if(!Number.isSafeInteger(coinAmount)||coinAmount<=0||!Number.isSafeInteger(Number(pack.price_minor))||Number(pack.price_minor)<=0)return NextResponse.json({error:"This package has invalid pricing."},{status:500});
 const {error:orderError}=await admin.from("coin_purchase_orders").insert({user_id:user.id,package_id:pack.id,coin_amount:coinAmount,amount_minor:pack.price_minor,currency:pack.currency,provider:"paystack",provider_reference:reference,idempotency_key:randomUUID(),status:"pending"});
 if(orderError)return NextResponse.json({error:"Unable to create your payment order."},{status:500});
 const baseUrl=process.env.NEXT_PUBLIC_SITE_URL||request.nextUrl.origin;const callback=new URL("/wallet",baseUrl);callback.searchParams.set("payment","success");callback.searchParams.set("reference",reference);
 const paystackResponse=await fetch("https://api.paystack.co/transaction/initialize",{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({email:user.email,amount:String(pack.price_minor),currency:pack.currency,reference,callback_url:callback.toString(),metadata:{order_reference:reference,package_id:pack.id,package_name:pack.name,test_checkout:testCheckout}}),cache:"no-store"});
 const result=await paystackResponse.json().catch(()=>null) as {status?:boolean;message?:string;data?:{authorization_url?:string}}|null;
 if(!paystackResponse.ok||!result?.status||!result.data?.authorization_url){await admin.from("coin_purchase_orders").update({status:"failed",updated_at:new Date().toISOString()}).eq("provider_reference",reference);return NextResponse.json({error:result?.message||"Paystack could not start checkout."},{status:502});}
 return NextResponse.json({authorization_url:result.data.authorization_url,reference});
}
