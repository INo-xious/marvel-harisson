// A press returns one level, even when the last click focused an action.
// Leave native typing, IME composition and browser shortcuts untouched.
export function returnSpace(e:KeyboardEvent){
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.keyCode===229)return false
 if(e.code!=='Space'&&e.key!==' ')return false
 const target=e.target
 return !(target instanceof HTMLElement&&(target.isContentEditable||
  target.closest('textarea,select,[role="textbox"],input:not([type=button],[type=submit])')))
}
