import {NextRequest,NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
type Member={id:string;username:string|null;display_name:string|null;bio?:string|null;avatar_url:string|null;is_writer:boolean;created_at?:string};
const ADMIN_ID="f33ec3d0-bf28-4127-bb3e-c5998f329c56";
async function context(){
 const session=await createClient();if(!session)return {error:"Authentication unavailable."};
 const {data:{user}}=await session.auth.getUser();
 if(!user||(user.app_metadata?.role!=="admin"&&user.id!==ADMIN_ID))return {error:"Not authorised."};
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return {error:"Server admin configuration is missing."};
 return {admin:createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}}),user};
}
export async function GET(request:NextRequest){
 const c=await context();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const params=request.nextUrl.searchParams,authorId=params.get("author_id")||"",q=(params.get("q")||"").replace(/[^a-zA-Z0-9_ ]/g,"").trim().slice(0,60);
 const {data:accounts,error}=await c.admin.from("editorial_author_accounts").select("user_id,is_active").eq("is_active",true).order("created_at");
 if(error)return NextResponse.json({error:error.message},{status:500});
 const ids=(accounts||[]).map(a=>a.user_id);
 const {data:authors,error:authorError}=ids.length?await c.admin.from("profiles").select("id,username,display_name").in("id",ids):{data:[],error:null};
 if(authorError)return NextResponse.json({error:authorError.message},{status:500});
 let following:Member[]=[];
 if(authorId&&ids.includes(authorId)){
  const {data:rows,error:followError}=await c.admin.from("follows").select("following_id,created_at").eq("follower_id",authorId).order("created_at",{ascending:false});
  if(followError)return NextResponse.json({error:followError.message},{status:500});
  const targetIds=(rows||[]).map(row=>row.following_id);
  const {data:profiles,error:profileError}=targetIds.length?await c.admin.from("profiles").select("id,username,display_name,avatar_url,is_writer").in("id",targetIds):{data:[],error:null};
  if(profileError)return NextResponse.json({error:profileError.message},{status:500});
  const map=new Map((profiles||[]).map(p=>[p.id,p]));following=(rows||[]).flatMap(row=>{const profile=map.get(row.following_id);return profile?[{...profile,created_at:row.created_at}]:[];});
 }
 let search:Member[]=[];
 if(q.length>=2){
  const {data,error:searchError}=await c.admin.from("profiles").select("id,username,display_name,bio,avatar_url,is_writer").not("username","is",null).or("username.ilike.%"+q+"%,display_name.ilike.%"+q+"%").limit(30);
  if(searchError)return NextResponse.json({error:searchError.message},{status:500});
  search=(data||[]).filter(p=>p.id!==authorId);
 }
 return NextResponse.json({authors:(authors||[]).map(p=>({...p,is_active:true})),following,search});
}
export async function POST(request:NextRequest){
 const c=await context();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const b=await request.json().catch(()=>null);const authorId=String(b?.author_id||""),targetId=String(b?.target_id||""),action=String(b?.action||"");
 if(!authorId||!targetId||!["follow","unfollow"].includes(action))return NextResponse.json({error:"Choose an editorial author, a member and a valid action."},{status:400});
 const {data:managed}=await c.admin.from("editorial_author_accounts").select("user_id").eq("user_id",authorId).eq("is_active",true).maybeSingle();
 if(!managed)return NextResponse.json({error:"That editorial account is not active or managed."},{status:403});
 if(authorId===targetId)return NextResponse.json({error:"An account cannot follow itself."},{status:400});
 const {data:target}=await c.admin.from("profiles").select("id").eq("id",targetId).maybeSingle();
 if(!target)return NextResponse.json({error:"Member profile not found."},{status:404});
 if(action==="follow"){
  const {error}=await c.admin.from("follows").upsert({follower_id:authorId,following_id:targetId},{onConflict:"follower_id,following_id",ignoreDuplicates:true});
  if(error)return NextResponse.json({error:error.message},{status:400});
 }else{
  const {error}=await c.admin.from("follows").delete().eq("follower_id",authorId).eq("following_id",targetId);
  if(error)return NextResponse.json({error:error.message},{status:400});
 }
 await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:action==="follow"?"editorial_author_followed_member":"editorial_author_unfollowed_member",target_type:"profile",target_id:targetId,details:{editorial_author_id:authorId}});
 return NextResponse.json({ok:true});
}