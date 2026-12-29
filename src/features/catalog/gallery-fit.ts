// C6. Measure the visible bounds only. The displayed image is always the
// original SKU asset. A failed read or an opaque photo uses its full frame.
type Bounds={x:number;y:number;w:number;h:number};
const frames=new Map<string,Bounds>();
const whole={x:0,y:0,w:1,h:1};
function bounds(img:HTMLImageElement) {
  const known=frames.get(img.currentSrc);
  if(known) return known;
  if(!img.naturalWidth || img.currentSrc.includes('fallback-')) return whole;
  const size=128;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d");
  if(!ctx) return whole;
  try {
    ctx.drawImage(img,0,0,size,size);
    const pixels=ctx.getImageData(0,0,size,size).data;
    let left=size,top=size,right=0,bottom=0;
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      if(pixels[4*(y*size+x)+3]<25) continue;
      left=Math.min(left,x);top=Math.min(top,y);
      right=Math.max(right,x+1);bottom=Math.max(bottom,y+1);
    }
    if(right<=left || bottom<=top) return whole;
    const result={x:left/size,y:top/size,w:(right-left)/size,h:(bottom-top)/size};
    if(frames.size>=64) frames.clear();
    frames.set(img.currentSrc,result);
    return result;
  } catch {return whole;}
}

export function fitGallery(stage:HTMLElement,img:HTMLImageElement,full:boolean) {
  const w=stage.clientWidth,h=stage.clientHeight;
  const scene=stage.dataset.view==="Setup";
  const crop=stage.dataset.view==="Close-up";
  const box=scene?whole:bounds(img);
  const iw=img.naturalWidth,ih=img.naturalHeight;
  const base=scene?Math.max(w/iw,h/ih):Math.min(w/iw,h/ih);
  const scale=scene?base:Math.min(w*(full ? .92 : .83)/(iw*box.w),h*(full ? .88 : .68)/(ih*box.h))*(crop?1.5:1);
  const width=iw*box.w*scale,height=ih*box.h*scale;
  const ground=full||crop||scene?0:Math.min(h*.12,h*.305-height/2);
  img.style.setProperty("--fit",String(scale/base));
  img.style.setProperty("--center-x",((.5-box.x-box.w/2)*iw*scale)+"px");
  img.style.setProperty("--center-y",((.5-box.y-box.h/2)*ih*scale+ground)+"px");
  return {width,height,limit:full && !img.currentSrc.includes("fallback-")?Math.min(3,Math.max(1,1/scale)):1};
}
