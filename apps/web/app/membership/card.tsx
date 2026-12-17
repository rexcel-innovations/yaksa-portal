import QRCode from "qrcode";
import {useState,useEffect} from "react";
import {type Card,type Translate,kanoDate} from "./model";

function image(src:string){
  const img=new Image();
  img.src=src;
  return img.decode().then(()=>img);
}

// Embed one locally rendered JPEG on a card-sized PDF page. Offsets count bytes.
function download(canvas:HTMLCanvasElement,name:string){
  const bytes=Uint8Array.from(atob(canvas.toDataURL("image/jpeg",.97).split(",")[1]),ch=>ch.charCodeAt(0));
  const parts:BlobPart[]=[];
  const offsets:number[]=[];
  let size=0;
  function write(text:string){parts.push(text);size+=text.length}
  function object(text:string){
    offsets.push(size);
    write(offsets.length+" 0 obj\n"+text+"\nendobj\n");
  }
  write("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object("<< /Type /Pages /Count 1 /Kids [3 0 R] >>");
  object("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 216] /Resources << /XObject << /Card 5 0 R >> >> /Contents 4 0 R >>");
  const paint="q 360 0 0 216 0 0 cm /Card Do Q\n";
  object("<< /Length "+paint.length+" >>\nstream\n"+paint+"endstream");
  offsets.push(size);
  write("5 0 obj\n<< /Type /XObject /Subtype /Image /Width 1200 /Height 720 /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode /Length "+bytes.length+" >>\nstream\n");
  parts.push(bytes.buffer);size+=bytes.length;
  write("\nendstream\nendobj\n");
  const start=size;
  write("xref\n0 6\n0000000000 65535 f \n");
  offsets.forEach(n=>write(String(n).padStart(10,"0")+" 00000 n \n"));
  write("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob(parts,{type:"application/pdf"}));
  link.download=name+".pdf";link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

export function MemberCard({card,t}:{card:Card;t:Translate}){
  const [canvas,setCanvas]=useState<HTMLCanvasElement>();
  const [failed,setFailed]=useState(false);
  const status=card.alumni?t("Alumni","Tsoffin ɗalibai"):t("Active student","Ɗalibi");
  const issued=t("Issued","Ranar bayarwa");
  useEffect(()=>{
    let cancelled=false;
    async function draw(){
      const qr=await QRCode.toDataURL(location.origin+"/verify/"+card.token,{width:300,margin:4});
      const [logo,code,photo]=await Promise.all([image("/crest.webp"),image(qr),card.photo?image(card.photo):null]);
      const c=document.createElement("canvas");
      c.width=1200;c.height=720;
      const g=c.getContext("2d")!;
      g.fillStyle="#edf7fc";g.fillRect(0,0,1200,720);
      g.fillStyle="#102d40";g.fillRect(0,0,1200,162);
      g.drawImage(logo,42,22,116,116);
      g.fillStyle="#fff";g.font="bold 52px Georgia";g.fillText("Yakasai Students’ Association",190,99);
      g.fillStyle="#005b8a";g.font="bold 30px sans-serif";g.fillText(status.toUpperCase(),52,226);
      g.fillStyle="#102d40";g.font="bold 54px Georgia";g.fillText(card.name,52,316,755);
      g.font="36px sans-serif";g.fillText(card.school,52,385,755);
      g.font="bold 45px monospace";g.fillText(card.number,52,510);
      g.font="30px sans-serif";g.fillText(issued+" · "+new Date(card.issued).toLocaleDateString("en-GB",{timeZone:"Africa/Lagos"}),52,580);
      g.fillText("YAKSA   /   DEMO",52,666);
      if(photo){
        const side=Math.min(photo.width,photo.height);
        g.drawImage(photo,(photo.width-side)/2,(photo.height-side)/2,side,side,908,178,190,190);
      }
      g.drawImage(code,854,382,300,300);
      if(!cancelled)setCanvas(c);
    }
    draw().catch(()=>setFailed(true));
    return ()=>{cancelled=true};
  },[card,status,issued]);
  return <div>
    {canvas&&<img className="digital" src={canvas.toDataURL()} alt={[card.name,card.school,card.number,status].join(" · ")}/>}
    {failed&&<p role="alert">{t("Card unavailable","An kasa nuna kati")}</p>}
    <p>{card.number} · {status}</p>
    {!card.alumni&&<p>{card.reviewDue<=kanoDate()?t("Review due","Lokacin tantancewa ya yi"):t("Next review","Tantancewa ta gaba")} · {card.reviewDue}</p>}
    <button className="btn" disabled={!canvas} onClick={()=>canvas&&download(canvas,card.number)}>{t("Download PDF","Sauke PDF")}</button>
    <p><a href={"/verify/"+card.token+t("","?lang=ha")}>{t("Preview public verification","Duba shafin tabbatarwa")}</a></p>
  </div>
}
