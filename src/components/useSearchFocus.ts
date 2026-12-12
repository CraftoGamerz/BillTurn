import { useEffect, useRef, useCallback } from 'react';
import { Keyboard, View } from 'react-native';
export function useSearchFocus(scrollRef: React.MutableRefObject<any>, inset = 12) {
 const anchor = useRef<View>(null), viewport = useRef<View>(null), offset = useRef(0), focused = useRef(false);
 const reveal = useCallback(()=>{
  if(!focused.current)return;
  viewport.current?.measureInWindow((_x,top)=>anchor.current?.measureInWindow((_ax,y)=>{
   const target=Math.max(0,offset.current+y-top-inset);
   if(scrollRef.current?.scrollToPosition)scrollRef.current.scrollToPosition(0,target,true);
   else scrollRef.current?.scrollTo?.({y:target,animated:true});
  }));
 },[scrollRef,inset]);
 useEffect(()=>{const sub=Keyboard.addListener('keyboardDidShow',reveal);return ()=>sub.remove();},[reveal]);
 return {anchor,viewport,onScroll:(e:any)=>{offset.current=e.nativeEvent.contentOffset.y;},onFocus:()=>{focused.current=true;requestAnimationFrame(reveal);},onBlur:()=>{focused.current=false;}};
}
