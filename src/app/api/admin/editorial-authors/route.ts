import {NextRequest,NextResponse} from "next/server";
import {createClient as createSupabaseClient} from "@supabase/supabase-js";
import {createClient} from "@/lib/supabase/server";
export const dynamic="force-dynamic";
const ADMIN_ID="f33ec3d0-bf28-4127-bb3e-c5998f329c56";
const names=[
 {display_name:"Amara Okafor",username:"amara_writes",bio:"A storyteller drawn to unforgettable characters, complicated choices and the little details that make a story stay with you."},
 {display_name:"Daniel Adebayo",username:"daniel_tales",bio:"Writing stories about ambition, friendship, love and the surprising turns that life can take."},
 {display_name:"Zara Bello",username:"zarastories",bio:"A curious writer exploring romance, mystery, family, fantasy and everything in between."},
 {display_name:"Michael Eze",username:"michaelwrites",bio:"Interested in bold ideas, human emotions and stories that keep readers turning the page."},
 {display_name:"Tomi Adeyemi",username:"tomi_fiction",bio:"A creative storyteller who enjoys building vivid worlds and memorable journeys across genres."}
];
async function clients(){
 const session=await createClient();if(!session)return {error:"Authentication unavailable."};
 const {data:{user}}=await session.auth.getUser();
 if(!user|| (user.app_metadata?.role!=="admin"&&user.id!==ADMIN_ID))return {error:"Not authorised."};
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return {error:"Server admin configuration is missing."};
 return {admin:createSupabaseClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}}),user};
}
export async function GET(){
 const c=await clients();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const {data,error}=await c.admin.from("editorial_author_accounts").select("user_id,is_active,created_at").order("created_at");
 if(error)return NextResponse.json({error:error.message},{status:500});
 const ids=(data||[]).map(row=>row.user_id);
 const {data:profiles, error:profileError}=ids.length
  ? await c.admin.from("profiles").select("id,username,display_name,bio,avatar_url,is_writer").in("id",ids)
  : {data:[],error:null};
 if(profileError)return NextResponse.json({error:profileError.message},{status:500});
 const byId=new Map((profiles||[]).map(profile=>[profile.id,profile]));
 return NextResponse.json({authors:(data||[]).map(row=>({...row,profiles:byId.get(row.user_id)||null}))});
}
export async function POST(){
 const c=await clients();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const {data:existing,error:readError}=await c.admin.from("editorial_author_accounts").select("user_id");
 if(readError)return NextResponse.json({error:readError.message},{status:500});
 const existingIds=new Set((existing||[]).map(x=>x.user_id));
 const {data:userPage,error:userListError}=await c.admin.auth.admin.listUsers({page:1,perPage:1000});
 if(userListError)return NextResponse.json({error:userListError.message},{status:500});
 const usersByEmail=new Map((userPage.users||[]).map(user=>[(user.email||"").toLowerCase(),user]));
 const created=[];
 for(const item of names){
  const email=("editorial+"+item.username+"@dsquarestories.name.ng").toLowerCase();
  let user=usersByEmail.get(email);
  if(!user){
   const {data,error}=await c.admin.auth.admin.createUser({email,password:crypto.randomUUID()+"-DsQ9!"+crypto.randomUUID().slice(0,12),email_confirm:true,user_metadata:{display_name:item.display_name,editorial_managed:true},app_metadata:{editorial_managed:true}});
   if(error)return NextResponse.json({error:"Could not create editorial account: "+error.message,created},{status:500});
   user=data.user;
  }
  const uid=user.id;
  const {error:profileError}=await c.admin.from("profiles").update({display_name:item.display_name,username:item.username,bio:item.bio,is_writer:true}).eq("id",uid);
  if(profileError)return NextResponse.json({error:"Account exists but profile setup failed: "+profileError.message,created},{status:500});
  if(!existingIds.has(uid)){
   const {error:markError}=await c.admin.from("editorial_author_accounts").insert({user_id:uid,created_by:c.user.id,disclosure_label:"Private editorial management"});
   if(markError)return NextResponse.json({error:"Account exists but editorial registration failed: "+markError.message,created},{status:500});
   await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:"editorial_author_created",target_type:"editorial_author",target_id:uid,details:{username:item.username}});
   created.push({user_id:uid,username:item.username});
   existingIds.add(uid);
  }
 }
 return NextResponse.json({created,count:existingIds.size});
}
export async function PATCH(request:NextRequest){
 const c=await clients();if("error" in c)return NextResponse.json({error:c.error},{status:401});
 const body=await request.json();const {user_id,display_name,username,bio,avatar_url,is_active}=body||{};
 if(typeof user_id!=="string"||typeof display_name!=="string"||typeof username!=="string"||typeof bio!=="string"||!(avatar_url===null||typeof avatar_url==="string")||typeof is_active!=="boolean")return NextResponse.json({error:"Invalid profile details."},{status:400});
 const {data:owned}=await c.admin.from("editorial_author_accounts").select("user_id").eq("user_id",user_id).maybeSingle();
 if(!owned)return NextResponse.json({error:"Editorial account not found."},{status:404});
 const {error:profileError}=await c.admin.from("profiles").update({display_name:display_name.trim().slice(0,80),username:username.trim().toLowerCase().replace(/[^a-z0-9_]/g,"").slice(0,30),bio:bio.trim().slice(0,500),avatar_url:avatar_url?.trim()||null,is_writer:true}).eq("id",user_id);
 if(profileError)return NextResponse.json({error:profileError.message},{status:400});
 const {error}=await c.admin.from("editorial_author_accounts").update({is_active,updated_at:new Date().toISOString()}).eq("user_id",user_id);
 if(error)return NextResponse.json({error:error.message},{status:400});
 await c.admin.from("admin_audit_logs").insert({admin_id:c.user.id,action:"editorial_author_updated",target_type:"editorial_author",target_id:user_id,details:{username,is_active}});
 return NextResponse.json({ok:true});
}
