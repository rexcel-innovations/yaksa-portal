export type Question={label:string;kind:string;required:boolean;choices:string[]};
export type Rules={
  objective:string;documents?:string;opens:string;delivery:string;costs:number;external:number;inKind:number;title:string;titleHa?:string;provider:string;level:string;type:string;audience:string;
  description:string;criteria:string;criteriaHa?:string;benefit:string;route:string;destination?:string;
  gender:string;ward:string;selection:string;repeat:string;months:number;value:number;
  source:string;questions:Question[];closes:string;intake:number;places:number
};
export type Programme={paused:boolean;id:string;own:boolean;state:string;rules:Rules;count:number;allocated:number;delivered:number};
export type Bio={name:string;school:string;level:string;ward:string;gender:string};
export type Activity={subject:string;action:string;at:string;detail:string;seen:boolean;actor?:string};
export type Entry={
  id:string;programmeId:string;reference:string;state:string;score?:number;created:string;
  consent:boolean;own:boolean;offline:boolean;person?:Bio;answers?:string[];version:string;history:Activity[];
  award?:{state:string;value:number;sponsor:string;published:boolean;granted:string;evidence?:string}
};
export type Graduate={publicId:string;alias:string;profession:string;qualification:string;employment?:string;visible:boolean;mentor:boolean;volunteer:boolean;showEmployment:boolean};
export type Hub={governance:Review[];role:string;bio?:Bio;alumni:boolean;profile?:Graduate;directory:Graduate[];
  requests:{id:string;topic:string;state:string;incoming:boolean;reply?:string}[];
  programmes:Programme[];entries:Entry[];notices:Activity[];saved:string[]};
export type Submit=(path:string,data:unknown)=>Promise<void>;
export type T=(a:string,b:string)=>string;
export const title=(p:Programme,t:T)=>t(p.rules.title,p.rules.titleHa||p.rules.title);
export const naira=(n:number)=>"₦"+n.toLocaleString("en-NG");
export const actions:Record<string,string>={
  submitted:"An aika",screened:"An tantance",assessed:"An kimanta",shortlisted:"An zaɓa a farko",
  selected:"An ba da tallafi",waitlisted:"Jerin jira",unsuccessful:"Ba a samu ba",withdrawn:"An janye",
  publish:"Wallafa lambar",revoke:"Janye izini",fulfilled:"An bayar",pending:"Ana jira",
  proposed:"Shawara",published:"An wallafa",cancelled:"An soke"
};
export const label=(s:string,t:T)=>t(s.replace(/^./,c=>c.toUpperCase()),actions[s]||s);

export type Review={subject:string;stage:string;kind:string;revision:number;token:string;own:boolean;threshold:number;
  rules:Rules;interest?:string;due?:string;release?:string;delegateUntil?:string;alert:number;
  candidates?:string[];rows?:{id:string;reference:string;state:string;score?:number;previous:number}[];
  history:{office:string;actor:string;before:string;after:string;action:string;at:string;reason:string}[]};
