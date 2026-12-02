import {NextResponse,type NextRequest} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function POST(request:NextRequest,context:{params:Promise<{userId:string}>}){
 const db=await createClient();if(!db)return NextResponse.json({error:"Server auth is not configured."},{status:503});
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user||user.app_metadata?.role!=="admin")return NextResponse.json({error:"Administrator access required."},{status:403});
 const {userId}=await context.params;
 if(!userId||userId===user.id)return NextResponse.json({error:"You cannot change your own administrator account."},{status:400});
 const body=await request.json().catch(()=>null) as {status?:string;reason?:string}|null;
 const status=body?.status;
 if(!status||!["active","restricted","suspended"].includes(status))return NextResponse.json({error:"Invalid account status."},{status:400});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!secret)return NextResponse.json({error:"Account enforcement is not configured yet. Add SUPABASE_SERVICE_ROLE_KEY to the Render service environment."},{status:503});
 const admin=createSupabaseClient(url,secret,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:target,error:targetError}=await admin.auth.admin.getUserById(userId);
 if(targetError||!target.user)return NextResponse.json({error:"Member account not found."},{status:404});
 if(target.user.app_metadata?.role==="admin")return NextResponse.json({error:"Administrator accounts cannot be suspended from this screen."},{status:403});
 const reason=String(body?.reason||"").slice(0,1000);
 const appMetadata={...(target.user.app_metadata||{}),account_status:status,account_status_reason:reason};
 const {error:updateError}=await admin.auth.admin.updateUserById(userId,{app_metadata:appMetadata,ban_duration:status==="active"?"none":"876000h"});
 if(updateError)return NextResponse.json({error:updateError.message},{status:400});
 const {error:controlError}=await admin.from("admin_user_controls").upsert({user_id:userId,account_status:status,reason,updated_at:new Date().toISOString(),updated_by:user.id});
 if(controlError)return NextResponse.json({error:"Auth status changed, but the admin record could not be updated: "+controlError.message},{status:500});
 await admin.from("admin_audit_logs").insert({admin_id:user.id,action:"member_auth_status_changed",target_type:"user",target_id:userId,details:{status,reason}});
 return NextResponse.json({ok:true,status,message:status==="active"?"Account reactivated.":"Account blocked from new sign-ins and refreshes. Existing access tokens may remain valid until they expire."});
}
