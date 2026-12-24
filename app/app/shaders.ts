// Cores já em sRGB: estes shaders escrevem direto na tela, sem conversão.
const noise = /* glsl */ `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
`;

export const heroShader = {
  vertexShader: /* glsl */ `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: /* glsl */ `
varying vec2 vUv;
uniform sampler2D uFilm,uText;
uniform vec2 uRes,uMouse;
uniform float uP,uTime,uSpeed,uSmall;
${noise}
// Recorte "cover" centrado na corredora.
vec2 cover(vec2 s,float zoom){
 float ra=uRes.x/uRes.y,va=16./9.;
 vec2 span=vec2(min(ra/va,1.),min(va/ra,1.))/zoom;
 vec2 mid=vec2(mix(.5,.437,uSmall),.5);
 mid=clamp(mid,span*.5,1.-span*.5);
 return mid+(s-.5)*span;
}
float line(float ch,vec2 px){
 vec4 t=texture2D(uText,px/uRes);
 vec2 inside=step(vec2(0.),px)*step(px,uRes);
 return (ch<.5?t.r:ch<1.5?t.g:t.b)*inside.x*inside.y;
}
void main(){
 vec2 px=vUv*uRes,c=px-uRes*.5;
 float zoom=mix(1.1,1.,uP);
 vec2 uv=cover(vUv+uMouse*vec2(-.004,-.003),zoom);
 uv.y=clamp(uv.y,.004,.996);
 vec3 film=texture2D(uFilm,vec2(uv.x,.5+uv.y*.5)).rgb;
 float body=smoothstep(.12,.8,texture2D(uFilm,vec2(uv.x,uv.y*.5)).r);

 // Moldura que se fecha com a rolagem.
 vec2 hs=mix(uRes*.5,uRes*mix(vec2(.25,.33),vec2(.37,.29),uSmall),uP);
 float edge=box(c,hs+(1.-step(.001,uP))*4.,28.*uP);
 float frame=1.-smoothstep(-1.,1.,edge);
 float shade=mix(1.,.62,smoothstep(.35,1.,length((vUv-.5)*vec2(1.,1.15))*1.5));
 vec3 col=film*shade*mix(1.,.55,smoothstep(.42,0.,vUv.y)*(1.-uP));

 // Poeira contra a luz, em duas profundidades.
 for(int i=0;i<2;i++){
  float k=float(i);vec2 g=px/uRes.y*mix(16.,30.,k)+vec2(uTime*(.18+k*.1)+uMouse.x*(1.-k*.5),-uTime*.12+uP*(3.-k));
  vec2 id=floor(g);float h=hash(id+k*17.);
  vec2 o=fract(g)-.5-(vec2(h,hash(id+9.))-.5)*.6;
  col+=smoothstep(.09*h+.02,0.,length(o))*step(.86,h)*(.35+.65*sin(uTime*1.4+h*40.))*vec3(1.,.93,.78)*.28*smoothstep(.1,.7,vUv.y);
 }
 vec4 back=vec4(col,frame);

 // Título: a rolagem separa as linhas, a velocidade inclina e o cursor empurra.
 vec2 m=(uMouse*.5+.5)*uRes;vec2 away=(px-m)/uRes.y;
 vec2 bend=away*exp(-dot(away,away)*9.)*uRes.y*-.05+vec2(uSpeed*(vUv.y-.35)*uRes.x*.10,0.);
 float move=uP*uRes.x*.36;
 vec2 deep=uMouse*uRes.x*.006;
 float a=line(0.,px+bend+vec2(move,0.)+deep);
 float b=line(1.,px+bend-vec2(move,0.)-deep*1.6);
 vec4 o=back;
 o=vec4(mix(o.rgb,vec3(.965,.965,.957),a),max(o.a,a));
 // A corredora passa na frente da primeira linha e escapa da moldura.
 float free=body*step(-hs.y,c.y)*smoothstep(uRes.x*.5,uRes.x*.42,abs(c.x));
 vec3 rimmed=film*1.05+vec3(.16,.13,.08)*smoothstep(.95,.25,body)*body;
 o=vec4(mix(o.rgb,rimmed,free),max(o.a,free));
 // Onde ela cobre o título, sobra o contorno das letras.
 float wire=line(2.,px+bend+vec2(move,0.)+deep)*free;
 o.rgb=mix(o.rgb,vec3(.965,.965,.957),wire*.95);
 o=vec4(mix(o.rgb,vec3(.89,1.,0.),b),max(o.a,b));
 o.rgb+=(hash(px+fract(uTime)*91.)-.5)*.035*o.a;
 gl_FragColor=vec4(o.rgb*o.a,o.a);
}`,
  premultipliedAlpha: true,
};

export const runnerShader = {
  vertexShader: /* glsl */ `
attribute vec2 cell;
uniform sampler2D uFilm;
uniform float uIn,uRoute,uTime,uDot,uFade,uSpan;
uniform vec3 uPlace;
varying float vAlpha;varying vec3 vColor;
${noise}
float matte(vec2 q){return texture2D(uFilm,vec2(q.x,clamp(q.y,.004,.996)*.5)).r;}
void main(){
 vec3 seed=position;
 vec2 c=cell+(seed.xy-.5)*.004;
 // Só a faixa do vídeo em que ela corre.
 vec2 q=vec2(mix(.345,.545,c.x),mix(.03,.97,c.y));
 float m=matte(q),e=.011;
 float core=(matte(q+vec2(e,0.))+matte(q-vec2(e,0.))+matte(q+vec2(0.,e*1.8))+matte(q-vec2(0.,e*1.8)))*.25;
 float on=smoothstep(.4,.6,m);
 // Relevo tirado da própria máscara: a borda cai, o centro avança.
 float r=.026,gx=matte(q+vec2(r,0.))-matte(q-vec2(r,0.)),gy=matte(q+vec2(0.,r*1.7))-matte(q-vec2(0.,r*1.7));
 float far=(matte(q+vec2(r,0.))+matte(q-vec2(r,0.))+matte(q+vec2(r*.5,r))+matte(q-vec2(r*.5,r)))*.25;
 vec3 normal=normalize(vec3(-gx,-gy,.35));
 float beam=max(0.,dot(normal,normalize(vec3(sin(uTime*.6)*1.4,.5,.7))));
 vec3 body=vec3((c.x-.5)*.2*16./9.*3.1,(c.y-.5)*.94*3.1,far*.34);
 // Rastro de vento.
 float wind=pow(seed.x,5.)*(1.-core)*on;
 body.x+=wind*(.6+.4*sin(uTime*2.+seed.y*30.));
 body=body*uPlace.z+vec3(uPlace.xy,0.);
 vec3 cloud=vec3((seed.x-.5)*9.,(seed.y-.5)*6.,(seed.z-.5)*6.);
 cloud+=vec3(sin(uTime*.4+seed.y*20.),cos(uTime*.3+seed.x*20.),0.)*.15;
 float arrive=smoothstep(seed.y*.5,.5+seed.y*.5,uIn);
 vec3 p=mix(cloud,body,arrive);
 // Rota: cada ponto tem um lugar no percurso.
 float s=fract(seed.x*7.13+seed.y*3.7);
 float x=mix(-uSpan*1.25,uSpan*1.25,s);
 float w=(.012+.05*pow(seed.z,6.));
 float ang=seed.y*6.283;
 vec3 way=vec3(x,sin(s*8.5+.4)*.62+sin(s*19.)*.16-.15,cos(s*7.)*.7)+vec3(0.,cos(ang),sin(ang))*w;
 way.y+=sin(uTime*1.2-s*12.)*.02;
 float go=smoothstep(s*.45,.55+s*.45,uRoute);
 vec3 arc=vec3(0.,sin(go*3.1416)*(.3+seed.z*.8),sin(go*3.1416)*(seed.y-.5)*2.);
 p=mix(p,way,go)+arc;
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;
 float pulse=smoothstep(.06,0.,abs(fract(uTime*.16)-s))*go;
 gl_PointSize=uDot*(.75+seed.z*.75+pulse*2.)*mix(1.,1.5,wind)/-v.z*2.;
 float rim=1.-smoothstep(.55,1.,core);
 float lit=.12+beam*beam*1.1;
 vColor=mix(mix(vec3(.96,.98,.9),vec3(.89,1.,0.),clamp(rim+.55-beam*.5,0.,1.)),vec3(.89,1.,0.),go)+pulse;
 float loose=(1.-arrive)*.5*step(.72,seed.z);
 vAlpha=max(max(on*arrive*clamp(lit+rim*.5,0.,1.),loose),go*.62)*uFade*mix(1.,1./max(uFade,.01),go);
 vAlpha*=smoothstep(0.,.05,uIn+.02);
}`,
  fragmentShader: /* glsl */ `
varying float vAlpha;varying vec3 vColor;
void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.18,d)*vAlpha;if(a<.01)discard;gl_FragColor=vec4(vColor,a);}`,
};

// uSize em px do app; a malha tem 24 px de folga em cada lado.
export const layerShader = {
  vertexShader: /* glsl */ `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: /* glsl */ `
varying vec2 vUv;
uniform sampler2D uMap;uniform vec4 uCrop;uniform vec2 uSize;uniform float uLift,uAlpha,uShade;
${noise}
void main(){
 vec2 px=(vUv-.5)*(uSize+48.);
 if(uShade>.5){
  float s=box(px,uSize*.5,16.);
  gl_FragColor=vec4(0.,0.,0.,smoothstep(22.,-22.,s)*.13*uLift*uAlpha);return;
 }
 float d=box(px,uSize*.5+5.*uLift,14.);
 float card=1.-smoothstep(-.7,.7,d);
 vec2 q=px/uSize+.5;
 vec4 t=vec4(0.);
 if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)t=texture2D(uMap,uCrop.xy+q*uCrop.zw);
 // Cartão branco com um fio de luz na borda de cima.
 float plate=card*uLift*.97;
 vec3 paper=vec3(.985)+smoothstep(2.2,0.,abs(d+1.))*.03;
 float a=t.a+plate*(1.-t.a);
 vec3 c=a>0.?(t.rgb*t.a+paper*plate*(1.-t.a))/a:vec3(1.);
 gl_FragColor=vec4(c,a*uAlpha);
}`,
};

export const terrainShader = {
  vertexShader: /* glsl */ `
uniform sampler2D uMap;uniform float uTall;
varying vec2 vUv;varying vec3 vPos;varying float vLand;
void main(){
 vUv=uv;vec4 t=texture2D(uMap,uv);vLand=t.g;
 vec3 p=position;p.y+=t.r*t.r*uTall+smoothstep(.3,.7,t.g)*.035;
 vPos=p;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);
}`,
  fragmentShader: /* glsl */ `
uniform sampler2D uMap;uniform float uTime,uTall;uniform vec2 uFocus,uWide;
varying vec2 vUv;varying vec3 vPos;varying float vLand;
${noise}
void main(){
 vec4 t=texture2D(uMap,vUv);
 float land=smoothstep(.42,.58,t.g);
 vec2 s=1./vec2(768.,548.);
 float l=texture2D(uMap,vUv-vec2(s.x,0.)).r-texture2D(uMap,vUv+vec2(s.x,0.)).r;
 float d=texture2D(uMap,vUv-vec2(0.,s.y)).r-texture2D(uMap,vUv+vec2(0.,s.y)).r;
 vec3 n=normalize(vec3(l*2.2,.22,-d*2.2));
 float sun=clamp(dot(n,normalize(vec3(-.55,.6,.45))),0.,1.);
 // Curvas de nível com espessura constante na tela.
 float h=t.r*t.r*34.+t.r*2.;float w=fwidth(h);
 float ring=(1.-smoothstep(0.,1.3,abs(fract(h-.5)-.5)/max(w,.0001)))*smoothstep(.9,.25,w)*step(.02,t.r);
 float bold=(1.-smoothstep(0.,1.6,abs(fract(h/5.-.5)-.5)*5./max(w,.0001)))*step(.02,t.r);
 float near=exp(-dot(vPos.xz-uFocus,vPos.xz-uFocus)*.55);
 vec3 lime=vec3(.89,1.,0.);
 vec3 rock=mix(vec3(.03,.034,.028),vec3(.20,.22,.16),sun*sun);
 rock+=lime*(ring*mix(.13,.55,near)+bold*mix(.14,.45,near));
 float coast=1.-smoothstep(0.,1.6,abs(t.g-.5)/max(fwidth(t.g),.0001));
 // Água: ondas finas que chegam à costa.
 float wave=smoothstep(.86,1.,sin(vPos.z*46.+vnoise(vPos.xz*5.)*7.-uTime*1.1)*.5+.5)*vnoise(vPos.xz*9.+uTime*.12);
 vec3 water=vec3(.012,.016,.018)+vec3(.5,.62,.55)*wave*mix(.05,.16,near);
 vec3 c=mix(water,rock,land);
 c+=lime*coast*mix(.35,1.,near);
 c+=lime*exp(-abs(t.g-.5)*9.)*.05;
 vec2 e=min(vUv,1.-vUv)*uWide;
 float a=smoothstep(0.,.9,min(e.x,e.y)+vnoise(vPos.xz*3.)*.25-.1);
 c=mix(vec3(.0196),c,a);
 gl_FragColor=vec4(c,1.);
}`,
};
