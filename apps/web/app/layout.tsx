import "../../../packages/ui/theme.css";
import "./style.css";
import {headers} from "next/headers";
export const metadata={title:"YAKSA | Yakasai Students’ Association",icons:{icon:"/crest.webp"}};
export default async function Layout({children}:{children:React.ReactNode}){
 return <html lang={(await headers()).get("x-locale")==="ha"?"ha":"en"}><body>{children}</body></html>
}
