const $=sel=>document.querySelector(sel);
const rad=Math.PI/180,tilt=.2;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const mod=(x,n)=>((x%n)+n)%n;
const wrap=a=>mod(a+180,360)-180;
const canvas=$('canvas'),sphere=$('#sphere');
const day=new Image(),night=new Image();
day.src='earth-blue-marble.jpg';night.src='earth-night.jpg';
// The pin projection and the inverse mapping in the shader share one tilted axis.
function project(p,lon,lat){
 const a=(p.lon-lon)*rad,b=p.lat*rad,c=lat*rad;
 const x=Math.sin(a)*Math.cos(b),z=Math.cos(a)*Math.cos(b);
 const y=Math.sin(b)*Math.cos(c)-z*Math.sin(c);
 return [x*Math.cos(tilt)+y*Math.sin(tilt),x*Math.sin(tilt)-y*Math.cos(tilt),Math.sin(b)*Math.sin(c)+z*Math.cos(c)];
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
 uniform vec2 viewAngle;
 void main(){
  float zz=1.-dot(pos,pos);
  if(zz<0.)discard;
  float z=sqrt(zz);
  vec2 p=mat2(cos(.2),sin(.2),-sin(.2),cos(.2))*pos;
  float c=cos(viewAngle.y),s=sin(viewAngle.y);
  vec2 ll=vec2(atan(p.x,c*z-s*p.y)+viewAngle.x,asin(clamp(c*p.y+s*z,-1.,1.)));
  vec2 uv=vec2(.5)+ll*vec2(.159154943,-.318309886);
  vec3 land=texture2D(sunMap,uv).rgb;
  vec3 lights=texture2D(darkMap,uv).rgb;
  float d=dot(vec3(pos,z),normalize(vec3(-.67,.84,-.08)));
  float light=smoothstep(-.17,.29,d);
  vec3 col=mix(lights*vec3(1.2,1.02,.86)+land*.045,land*(.63+.52*max(d,0.)),light);
  vec2 grid=abs(fract(ll*1.909859+.5)-.5);
  float line=1.-smoothstep(.0005,.0038,min(grid.x,grid.y));
  col+=line*vec3(.12,.14,.17)*smoothstep(.0,.36,z);
  col+=vec3(.24,.48,.94)*pow(1.-z,3.)*(.26+light);
  col+=vec3(.035,.085,.17)*light;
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
 return (lon,lat,size)=>{
  const n=Math.min(1800,Math.round(size*Math.max(1.5,devicePixelRatio)));
  if(canvas.width!==n){canvas.width=canvas.height=n;gl.viewport(0,0,n,n)}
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
    light[i]=clamp(.3+2*(y*.84-x*.67),0,1);
   }
   last=lat;
  }
  const shift=Math.round(lon*w/360);
  for(let i=0;i<n*n;i++){
   if(ymap[i]<0)continue;
   const j=4*(ymap[i]+((xmap[i]+shift)&(w-1))),l=light[i];
   for(let k=0;k<3;k++)out.data[i*4+k]=maps[0][j+k]*l+maps[1][j+k]*(1-l);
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
