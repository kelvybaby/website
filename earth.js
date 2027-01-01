const $=sel=>document.querySelector(sel);
const rad=Math.PI/180,tilt=.2;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mod=(x,n)=>((x%n)+n)%n;
const wrap=a=>mod(a+180,360)-180;
const canvas=$('canvas'),sphere=$('#sphere');
const day=new Image(),night=new Image();
day.src='earth-day.jpg';night.src='earth-night.jpg';
// The pin projection and the inverse mapping in the shader share one tilted axis.
function project(p,lon,lat){
 const a=(p.lon-lon)*rad,b=p.lat*rad,c=lat*rad;
 const x=Math.sin(a)*Math.cos(b),z=Math.cos(a)*Math.cos(b);
 const y=Math.sin(b)*Math.cos(c)-z*Math.sin(c);
 return [x*Math.cos(tilt)+y*Math.sin(tilt),x*Math.sin(tilt)-y*Math.cos(tilt),Math.sin(b)*Math.sin(c)+z*Math.cos(c)];
}
// Aim a grazing light toward the pointer, easing back when it leaves.
const sun={x:-.68,y:.74},aim={...sun};
function steerLight(e){
 if(e.pointerType!=='mouse'||reduce.matches||small.matches)return;
 const r=sphere.getBoundingClientRect();
 aim.x=-.68+clamp((e.clientX-r.left-r.width/2)/r.width,-1,1)*.94;
 aim.y=.74-clamp((e.clientY-r.top-r.height/2)/r.height,-1,1)*.68;
}
function resetLight(){aim.x=-.68;aim.y=.74}
document.addEventListener('pointermove',steerLight);
document.addEventListener('pointerleave',resetLight);
function updateLight(dt){
 if(reduce.matches||small.matches)resetLight();
 for(const key of ['x','y']){
  const delta=aim[key]-sun[key];
  sun[key]+=Math.abs(delta)<.0005||reduce.matches?delta:delta*(1-Math.exp(-5*dt));
 }
}
function gpu(gl){
 const program=gl.createProgram();
 function shader(type,code){
  const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);
 }
 shader(gl.VERTEX_SHADER,`attribute vec2 vertex; varying vec2 pos;
 void main(){pos=vertex;gl_Position=vec4(vertex,0.,1.);}`);
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 varying vec2 pos;
 uniform sampler2D sunMap,darkMap;
 uniform vec2 viewAngle,lightXY;
 uniform float diameter;
 void main(){
  float zz=1.-dot(pos,pos);
  if(zz<0.)discard;
  float z=sqrt(zz);
  vec2 p=mat2(cos(.2),sin(.2),-sin(.2),cos(.2))*pos;
  float c=cos(viewAngle.y),s=sin(viewAngle.y);
  vec2 ll=vec2(atan(p.x,c*z-s*p.y)+viewAngle.x,asin(clamp(c*p.y+s*z,-1.,1.)));
  vec2 uv=vec2(.5)+ll*vec2(.159154943,-.318309886);
  vec3 surface=texture2D(sunMap,uv).rgb;
  float city=texture2D(darkMap,uv).r;
  float water=smoothstep(.03,.2,surface.b-max(surface.r,surface.g));
  surface*=mix(vec3(1.03,1.06,.99),vec3(.23,.52,.91),water);
  float incidence=dot(vec3(pos,z),normalize(vec3(lightXY,.20)));
  float daylit=smoothstep(-.13,.24,incidence);
  float intensity=.024+daylit*(.27+.83*max(incidence,0.));
  vec3 col=surface*intensity;
  float lamps=pow(max(city-.068,0.),1.1)*3.1;
  col+=vec3(1.,.77,.46)*lamps*(1.-smoothstep(-.23,.02,incidence));
  // Distance to a 30-degree meridian or parallel in approximate screen pixels.
  vec2 arcs=abs(fract(ll*1.909859+.5)-.5)*vec2(cos(ll.y),1.);
  float pixels=min(arcs.x,arcs.y)*.261799*diameter;
  float line=(1.-smoothstep(.04,.77,pixels))*smoothstep(.01,.35,z);
  col=mix(col,vec3(.76,.81,.93),line*.24);
  float air=pow(1.-z,3.6)*(.04+.64*daylit);
  col=mix(col,vec3(.37,.59,1.),air);
  gl_FragColor=vec4(col,1.);
 }`);
 gl.linkProgram(program);gl.useProgram(program);
 const loc=gl.getAttribLocation(program,'vertex');
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 [day,night].forEach((img,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.uniform1i(gl.getUniformLocation(program,i?'darkMap':'sunMap'),i);
 });
 const angle=gl.getUniformLocation(program,'viewAngle');
 const lamp=gl.getUniformLocation(program,'lightXY');
 const diameter=gl.getUniformLocation(program,'diameter');
 return (lon,lat,size)=>{
  const n=Math.min(1800,Math.round(size*Math.max(1.5,devicePixelRatio)));
  if(canvas.width!==n){canvas.width=canvas.height=n;gl.viewport(0,0,n,n)}
  gl.uniform2f(lamp,sun.x,sun.y);gl.uniform1f(diameter,size);
  gl.uniform2f(angle,wrap(lon)*rad,lat*rad);gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
// Software renderer for browsers without WebGL. Cache geometry between turns.
function cpu(){
 const ctx=canvas.getContext('2d'),n=640,w=2048,h=w/2;
 canvas.width=canvas.height=n;
 const maps=[day,night].map(img=>{
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const t=c.getContext('2d');t.drawImage(img,0,0,w,h);return t.getImageData(0,0,w,h).data;
 });
 const out=ctx.createImageData(n,n),xmap=new Int32Array(n*n),ymap=xmap.slice(),light=new Float32Array(n*n);
 let last;
 return (lon,lat)=>{
  if(last!==lat){
   const c=Math.cos(lat*rad),s=Math.sin(lat*rad);
   for(let i=0;i<n*n;i++){
    const x=((i%n)+.5)*2/n-1,y=1-(Math.floor(i/n)+.5)*2/n,z=Math.sqrt(1-x*x-y*y);
    if(!z){ymap[i]=-1;continue}
    const a=x*Math.cos(tilt)-y*Math.sin(tilt),b=y*Math.cos(tilt)+x*Math.sin(tilt);
    xmap[i]=Math.floor(w*(.5+Math.atan2(a,z*c-b*s)/(2*Math.PI)));
    ymap[i]=clamp(Math.floor(h*(.5-Math.asin(b*c+z*s)/Math.PI)),0,h-1)*w;
    light[i]=clamp(.27+2*(y*.74-x*.68+.20*z),0,1);
   }
   last=lat;
  }
  const shift=Math.round(lon*w/360);
  for(let i=0;i<n*n;i++){
   if(ymap[i]<0)continue;
   const j=4*(ymap[i]+((xmap[i]+shift)&(w-1))),l=light[i];
   const city=Math.max(0,maps[1][j]-17)*(1-l);
   out.data[i*4]=maps[0][j]*l+city*2.8;
   out.data[i*4+1]=maps[0][j+1]*l+city*2;
   out.data[i*4+2]=maps[0][j+2]*(l+.03)+city*1.25;
   out.data[i*4+3]=255;
  }
  ctx.putImageData(out,0,0);
 };
}
let paint=()=>{};
Promise.all([day.decode(),night.decode()]).then(()=>{
 const gl=canvas.getContext('webgl',{alpha:false});
 paint=gl?gpu(gl):cpu();
});
