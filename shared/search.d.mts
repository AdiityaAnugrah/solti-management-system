export function normalizeSearch(value:unknown):string;
export function searchScore(query:string,entry:{title:string;code?:string;keywords?:string}):number;
export function searchHref(target:{page:string;search?:string;view?:string;id?:number}):string;
