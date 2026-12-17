import {NextResponse,NextRequest} from "next/server";
export function proxy(request:NextRequest){
 const headers=new Headers(request.headers);
 headers.set("x-locale",request.nextUrl.searchParams.get("lang")==="ha"?"ha":"en");
 return NextResponse.next({request:{headers}});
}
export const config={matcher:["/","/opportunities/:path*","/membership","/admin/:path*","/hub","/verify/:path*"]};
