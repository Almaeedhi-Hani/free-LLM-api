import type {Dispatch,SetStateAction} from "react";
import type {Tab} from "./navigation";

export type Setter<T>=Dispatch<SetStateAction<T>>;
export type Faq={q:string;a:string};
export type DashboardViewContracts={
 content:any;setTab:Setter<Tab>;secret:string;saving:boolean;
 goldenDraft:string;setGoldenDraft:Setter<string>;saveGolden:()=>void;
 newFaq:Faq;setNewFaq:Setter<Faq>;editingFaq:({index:number}&Faq)|null;setEditingFaq:Setter<({index:number}&Faq)|null>;
 addFaq:()=>void;updateFaq:()=>void;deleteFaq:(index:number)=>void;
 marketLoading:boolean;refreshingAll:boolean;refreshAll:()=>Promise<void>;
};
