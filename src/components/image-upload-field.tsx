"use client";
import {useEffect,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";

type Asset={id:string;owner_id:string;object_key:string;public_url:string;original_name:string;mime_type:string;byte_size:number;created_at:string};
const API="https://dsquare-images-api.dsquarestories.workers.dev";
const MAX_INPUT=20*1024*1024;
async function toWebp(file:File):Promise<{blob:Blob;width:number;height:number}>{
 if(file.size>MAX_INPUT)throw new Error("Choose an image smaller than 20 MB.");
 if(!file.type.startsWith("image/")||file.type==="image/svg+xml")throw new Error("Choose a JPG, PNG, WebP, GIF or other supported photo.");
 const bitmap=await createImageBitmap(file);
 const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
 const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
 const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
 const context=canvas.getContext("2d");if(!context)throw new Error("Your browser could not process this image.");
 context.drawImage(bitmap,0,0,width,height);bitmap.close();
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Image conversion failed. Try another photo.")),"image/webp",0.82));
 if(blob.size>8*1024*1024)throw new Error("This image is still too large after compression. Choose a smaller photo.");
 return {blob,width,height};
}
export function ImageUploadField({value,onChange,label="Image",hint="Choose a photo from your phone or computer. DSquare automatically compresses it."}:{value:string;onChange:(url:string)=>void;label?:string;hint?:string}){
 const [db]=useState(()=>createClient());const [assets,setAssets]=useState<Asset[]>([]);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [showLibrary,setShowLibrary]=useState(false);const input=useRef<HTMLInputElement>(null);
 async function load(){const {data,error}=await db.from("media_assets").select("id,owner_id,object_key,public_url,original_name,mime_type,byte_size,created_at").order("created_at",{ascending:false}).limit(60);if(!error)setAssets((data||[]) as Asset[]);}
 useEffect(()=>{const t=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(t);},[]);
 async function upload(file?:File){if(!file)return;setBusy(true);setMessage("Compressing image…");try{
  const {blob,width,height}=await toWebp(file);const {data:{session}}=await db.auth.getSession();if(!session)throw new Error("Please sign in before uploading.");
  setMessage("Uploading image…");const response=await fetch(API+"/upload",{method:"POST",headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"image/webp"},body:blob});
  const result=await response.json();if(!response.ok)throw new Error(result.error||"Upload failed.");
  const {data:row,error}=await db.from("media_assets").insert({owner_id:session.user.id,object_key:result.key,public_url:result.url,original_name:file.name.slice(0,255),mime_type:"image/webp",byte_size:result.size,width,height}).select("id,owner_id,object_key,public_url,original_name,mime_type,byte_size,created_at").single();
  if(error){await fetch(API+"/object",{method:"DELETE",headers:{Authorization:"Bearer "+session.access_token,"x-dsquare-key":result.key}});throw error;}
  onChange(result.url);setAssets(current=>[row as Asset,...current]);setMessage("Image uploaded and saved to your DSquare Images library.");
 }catch(error){setMessage(error instanceof Error?error.message:"Unable to upload this image.");}finally{setBusy(false);if(input.current)input.current.value="";}}
 async function remove(asset:Asset){if(!window.confirm("Delete this image permanently? Any story or profile using this image will no longer display it."))return;setBusy(true);try{const {data:{session}}=await db.auth.getSession();if(!session)throw new Error("Please sign in.");const response=await fetch(API+"/object",{method:"DELETE",headers:{Authorization:"Bearer "+session.access_token,"x-dsquare-key":asset.object_key}});if(!response.ok)throw new Error("The image could not be deleted from storage.");const {error}=await db.from("media_assets").delete().eq("id",asset.id);if(error)throw error;setAssets(current=>current.filter(x=>x.id!==asset.id));if(value===asset.public_url)onChange("");setMessage("Image deleted.");}catch(error){setMessage(error instanceof Error?error.message:"Unable to delete image.");}finally{setBusy(false);}}
 return <div className="dsquare-image-field"><label>{label}</label>{value&&<div className="dsquare-image-preview"><img src={value} alt="Selected image preview"/><button type="button" className="text-link" onClick={()=>onChange("")}>Remove selected image</button></div>}<div className="dsquare-image-actions"><input ref={input} type="file" accept="image/*" disabled={busy} onChange={e=>void upload(e.target.files?.[0])}/><button type="button" className="button button-outline" disabled={busy} onClick={()=>{setShowLibrary(v=>!v);void load();}}>{showLibrary?"Hide my images":"Choose from my image library"}</button></div><small className="writer-field-tip">{hint} Maximum original file 20 MB; compressed WebP upload up to 8 MB.</small>{message&&<p className="muted" role="status">{message}</p>}{showLibrary&&<div className="dsquare-image-library">{assets.length?assets.map(asset=><div className="dsquare-image-card" key={asset.id}><button type="button" onClick={()=>{onChange(asset.public_url);setShowLibrary(false);}} title={"Use "+asset.original_name}><img src={asset.public_url} alt={asset.original_name}/></button><small>{Math.max(1,Math.round(asset.byte_size/1024))} KB</small><button type="button" className="text-link danger-link" disabled={busy} onClick={()=>void remove(asset)}>Delete</button></div>):<p className="muted">Your image library is empty. Upload your first photo.</p>}</div>}</div>;
}
export function ImageLibraryManager({admin=false}:{admin?:boolean}){
 const [db]=useState(()=>createClient());const [rows,setRows]=useState<(Asset&{profiles?:{username:string|null;display_name:string|null}|null})[]>([]);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
 async function load(){const query=db.from("media_assets").select("id,owner_id,object_key,public_url,original_name,mime_type,byte_size,created_at").order("created_at",{ascending:false}).limit(admin?500:100);const {data,error}=await query;if(error){setMessage(error.message);return}setRows((data||[]) as Asset[]);}
 useEffect(()=>{const t=window.setTimeout(()=>void load(),0);return()=>window.clearTimeout(t);},[]);
 const total=rows.reduce((sum,row)=>sum+row.byte_size,0);
 async function remove(asset:Asset){if(!window.confirm("Permanently delete this uploaded image? Existing posts may show a broken image."))return;setBusy(true);try{const {data:{session}}=await db.auth.getSession();if(!session)throw new Error("Please sign in.");const response=await fetch(API+"/object",{method:"DELETE",headers:{Authorization:"Bearer "+session.access_token,"x-dsquare-key":asset.object_key}});if(!response.ok)throw new Error("Storage deletion failed.");const {error}=await db.from("media_assets").delete().eq("id",asset.id);if(error)throw error;setRows(current=>current.filter(x=>x.id!==asset.id));setMessage("Image deleted.");}catch(e){setMessage(e instanceof Error?e.message:"Delete failed.");}finally{setBusy(false);}}
 return <section className="panel"><div className="writer-editor-head"><div><span className="eyebrow">DSQUARE IMAGES</span><h2>{admin?"Platform image library":"My image library"}</h2><p className="muted">{rows.length} images · {(total/1024/1024).toFixed(2)} MB represented in this list</p></div><button className="button button-outline" onClick={()=>void load()}>Refresh</button></div>{message&&<p role="status">{message}</p>}{rows.length?<div className="dsquare-admin-image-grid">{rows.map(row=><article key={row.id}><img src={row.public_url} alt={row.original_name}/><strong>{row.original_name}</strong><small>{Math.max(1,Math.round(row.byte_size/1024))} KB · {new Date(row.created_at).toLocaleDateString()}</small>{admin&&<small>Owner: {row.owner_id.slice(0,8)}…</small>}<button type="button" className="text-link danger-link" disabled={busy} onClick={()=>void remove(row)}>Delete image</button></article>)}</div>:<p className="muted">No uploaded images have been recorded yet.</p>}</section>;
}
