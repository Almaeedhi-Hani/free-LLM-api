import {cache} from "react";
import {getPublicReadContent as getContent} from "@/lib/content-store";
import {hasPublicCopyNotice} from "./public-copy-policy";
/** Request-local public projection; never alter admin/evidence history. */
export const getPublicContent=cache(async()=>{
 const c=await getContent();
 return {...c,goldenParagraph:hasPublicCopyNotice(c.goldenParagraph)?'':c.goldenParagraph,faqs:c.faqs.filter(f=>!hasPublicCopyNotice(f.q)&&!hasPublicCopyNotice(f.a))};
});
