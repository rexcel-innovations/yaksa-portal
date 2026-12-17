import path from "node:path";
export default {
  devIndicators: false,
  turbopack: {root: path.resolve(process.cwd(),"../..")},
  async rewrites(){return [{source:"/api/:path*",destination:(process.env.API_URL || "http://127.0.0.1:5157")+"/api/:path*"}]}
}
