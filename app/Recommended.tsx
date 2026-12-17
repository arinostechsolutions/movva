import {BadgeCheck} from "lucide-react"
import {useEffect,useState} from "react"
export default function Recommended({event}:{event:{id:string;recommended?:boolean}}){
  const [visible,set]=useState(event.recommended)
  useEffect(()=>{set(event.recommended)},[event.recommended,event.id])
  useEffect(()=>{
   function changed(e:Event){
    const {id,value}=(e as CustomEvent).detail
    if(id===event.id)set(value)
   }
   window.addEventListener("movva:picks",changed)
   return ()=>window.removeEventListener("movva:picks",changed)
  },[event.id])
  return visible?<small className="pickBadge" title="Indicação de embaixadores MOVVA"><BadgeCheck size={14}/> Recomendado</small>:null
}
