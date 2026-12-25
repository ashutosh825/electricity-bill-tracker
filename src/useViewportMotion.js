import {useEffect,useRef,useState} from 'react';
import {observeViewportMotion} from './viewportMotion.js';

export function useViewportMotion(enabled=true){
 const ref=useRef(null);
 const [active,setActive]=useState(false);
 useEffect(()=>{
  if(!enabled){setActive(false);return}
  return observeViewportMotion(ref.current,setActive);
 },[enabled]);
 return [ref,active];
}
