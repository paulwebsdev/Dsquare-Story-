import {WriterStudio} from "@/components/writer-studio";
export const dynamic="force-dynamic";
export const metadata={title:"Story Writing Workspace"};
export default async function StoryWritingPage({params}:{params:Promise<{id:string}>}){const {id}=await params;return <WriterStudio initialStoryId={id}/>;}
