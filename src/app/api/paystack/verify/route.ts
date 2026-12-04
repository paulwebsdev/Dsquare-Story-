import {NextResponse,type NextRequest} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createPaystackAdminClient,verifyAndCreditPaystackPurchase} from "@/lib/paystack/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(request:NextRequest){
  const reference=request.nextUrl.searchParams.get("reference");
  if(!reference) return NextResponse.json({error:"Missing payment reference."},{status:400});
  const auth=await createClient();
  if(!auth) return NextResponse.json({error:"Authentication is not configured."},{status:503});
  const {data:{user},error:authError}=await auth.auth.getUser();
  if(authError||!user) return NextResponse.json({error:"Sign in to verify this payment."},{status:401});
  try{
    const admin=createPaystackAdminClient();
    const {data:order,error:orderError}=await admin.from("coin_purchase_orders")
      .select("id,status").eq("provider","paystack").eq("provider_reference",reference).eq("user_id",user.id).maybeSingle();
    if(orderError||!order) return NextResponse.json({error:"Payment order not found."},{status:404});
    if(order.status==="paid") return NextResponse.json({ok:true,already_processed:true});
    const result=await verifyAndCreditPaystackPurchase(reference);
    return NextResponse.json({ok:true,...result});
  }catch(error){
    return NextResponse.json({error:error instanceof Error?error.message:"Unable to verify payment."},{status:400});
  }
}
