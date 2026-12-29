import "@/app/guide.css";
import Image from "next/image";
import {Sparkles} from "lucide-react";
import {useState} from "react";
import {useStore} from "@/features/store";

export type Pose="welcome"|"thinking"|"confirm"|"success"|"apology"|"recommend"|"speaking"|"idle"|"pointing"|"portrait";

// Keep the previous pose until its replacement decodes. Interrupting the
// transition unmounts the old target instead of queuing another sequence.
export function Nova({pose}:{pose:Pose}) {
  const {hidden}=useStore();
  const [decoded,setDecoded]=useState<Pose[]>([pose]);
  const shown=decoded.includes(pose)?pose:decoded[0];
  const [failed,setFailed]=useState<Pose>();
  if(hidden || failed===pose) return <Sparkles aria-hidden="true"/>;
  return <span className="nova-figure" aria-hidden="true" data-pose={pose}>
    {Array.from(new Set([...decoded,pose])).map(frame=>
      <Image key={frame} width={208} height={208} alt="" loading="eager"
        src={frame==="portrait"?"/novatech/guide/nova.webp":"/novatech/guide/nova-"+frame+".webp"}
        onLoad={event=>{if(frame===pose && frame!==shown && event.currentTarget.isConnected) setDecoded([frame,shown]);}}
        onError={()=>setFailed(frame)} className={frame===shown?"shown":""}/>)}
  </span>;
}
