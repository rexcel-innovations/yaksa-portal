import {Site} from "../page-content";
import type {Filters} from "./catalog";

export default async function Directory({searchParams}:{searchParams:Promise<Filters>}){
  const filters=await searchParams;
  return <Site ha={filters.lang==="ha"} directory filters={filters}/>;
}
