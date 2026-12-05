import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdsAdminClient,verifyAndActivateAdPayment} from "@/lib/ads/server";
export const runtime="nodejs";export const dynamic="force-dynamic";
export async function GET(request:NextRequest){
 const reference=request.nextUrl.searchParams.get("reference");if(!reference)return NextResponse.json({error:"Payment reference is missing."},{status:400});
 const auth=await createClient();if(!auth)return NextResponse.json({error:"Authentication is unavailable."},{status:503});
 const {data:{user}}=await auth.auth.getUser();if(!user)return NextResponse.json({error:"Sign in to verify payment."},{status:401});
 try{const admin=createAdsAdminClient();const {data:account}=await admin.from("advertiser_accounts").select("id").eq("user_id",user.id).maybeSingle();if(!account)return NextResponse.json({error:"Advertiser account not found."},{status:404});
 const {data:payment}=await admin.from("ad_payments").select("id,status").eq("provider_reference",reference).eq("advertiser_id",account.id).maybeSingle();if(!payment)return NextResponse.json({error:"Payment not found."},{status:404});
 if(payment.status==="paid")return NextResponse.json({ok:true,already_processed:true});
 return NextResponse.json(await verifyAndActivateAdPayment(reference));
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to verify payment."},{status:400});}
}
