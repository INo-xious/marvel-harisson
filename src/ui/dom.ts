export const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T

// A landmark's actions can change while its reader is open (Moth can
// approach the bridge, for instance). Restore links as well as buttons.
export function actionSelector(node?:HTMLElement|null){
 const action=node?.dataset?.do
 if(action)return '[data-do="'+CSS.escape(action)+'"]'
 const href=node?.getAttribute('href')
 if(href)return 'a[href="'+CSS.escape(href)+'"]'
}
