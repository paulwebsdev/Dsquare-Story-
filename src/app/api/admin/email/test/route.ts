import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
const trustedAdminIds=new Set(["f33ec3d0-bf28-4127-b7ec-c5998f329c56"]);
export async function POST(){
 const db=await createClient();if(!db)return NextResponse.json({error:"Service unavailable."},{status:503});
 const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
 if(user.app_metadata?.role!=="admin"&&!trustedAdminIds.has(user.id))return NextResponse.json({error:"Administrator access required."},{status:403});
 if(!user.email)return NextResponse.json({error:"Your account has no email address."},{status:400});
 const apiKey=process.env.RESEND_API_KEY;const from=process.env.RESEND_FROM_EMAIL;
 if(!apiKey||!from)return NextResponse.json({error:"Email sending is not configured on the server."},{status:503});
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[user.email],subject:"DSquare Stories email test",html:"<div style='font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px'><h1 style='color:#2563eb'>DSquare Stories</h1><p>Your email delivery test succeeded.</p><p>This confirms the configured Resend sender can deliver messages to your administrator account.</p><p style='color:#777;font-size:12px'>Read · Imagine · Belong</p></div>",text:"DSquare Stories email test: delivery succeeded. This confirms the configured Resend sender can deliver messages to your administrator account."})});
 const payload=await response.json().catch(()=>({}));
 if(!response.ok)return NextResponse.json({error:payload.message||"Resend could not send the test email."},{status:502});
 await db.from("admin_audit_logs").insert({admin_id:user.id,action:"email_test_sent",target_type:"email_test",target_id:user.id,details:{provider:"Resend",message_id:payload.id||null}});
 return NextResponse.json({success:true,message:"Test email sent to your administrator account."},{headers:{"Cache-Control":"no-store"}});
}
