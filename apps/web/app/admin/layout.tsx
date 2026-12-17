import {Suspense} from "react";
import {Dashboard} from "./dashboard";
import "../membership/membership.css";
import "../hub/style.css";
import "./admin.css";

export default function Layout({children}:{children:React.ReactNode}){
  return <Suspense fallback={<p role="status">YAKSA…</p>}><Dashboard>{children}</Dashboard></Suspense>;
}
