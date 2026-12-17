import {Site} from "../../page-content";
import type {Filters} from "../catalog";

export default async function Detail({params,searchParams}:{
  params:Promise<{slug:string}>;searchParams:Promise<Filters>
}){
  const filters=await searchParams;
  return <Site ha={filters.lang==="ha"} directory filters={filters} slug={(await params).slug}/>;
}
