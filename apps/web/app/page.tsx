import {Site} from "./page-content";
export default async function Home({searchParams}:{searchParams:Promise<{lang?:string}>}){
 return <Site ha={(await searchParams).lang==="ha"}/>
}
