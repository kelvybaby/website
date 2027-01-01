#version 300 es
precision highp float;
in vec2 pos;
out vec4 color;
uniform sampler2D dayMap, nightMap, seaMap, normalMap, cloudMap;
uniform vec2 angle, lightXY;
uniform float diameter, tilt;
const float PI = 3.14159265359;

// Convert the sphere to equirectangular coordinates. Supply continuous
// gradients at the antimeridian so mip selection doesn't leave a seam.
void main(){
  float radius=length(pos);
  float z=sqrt(max(0.,1.-dot(pos,pos)));
  vec3 n=vec3(pos,z);
  vec3 sun=normalize(vec3(lightXY,.16));
  float incidence=dot(n,sun);
  float skyLight=smoothstep(-.42,.66,incidence);
  float edge=1.-smoothstep(1.-1./diameter,1.+1./diameter,radius);
  float altitude=max(0.,radius-1.);
  float halo=(.55*exp(-altitude*90.)+.16*exp(-altitude*29.))*(.08+skyLight);
  vec3 air=vec3(.23,.55,1.);
  if(radius>1.+1./diameter){color=vec4(air,halo);return;}

  vec2 p=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*pos;
  float c=cos(angle.y),s=sin(angle.y);
  vec2 ll=vec2(atan(p.x,c*z-s*p.y)+angle.x,asin(clamp(c*p.y+s*z,-1.,1.)));
  vec2 uv=vec2(.5)+ll*vec2(.5,-1.)/PI;
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec3 base=textureGrad(dayMap,uv,dx,dy).rgb;
  float water=textureGrad(seaMap,uv,dx,dy).r;
  vec2 slope=textureGrad(normalMap,uv,dx,dy).rg-vec2(.502,.498);
  float city=textureGrad(nightMap,uv,dx,dy).r;
  float bloom=textureGrad(nightMap,uv,dx*3.5,dy*3.5).r;
  // The tangent basis follows the tilted pole rather than screen axes.
  vec3 pole=vec3(sin(tilt)*c,cos(tilt)*c,s);
  vec3 east=normalize(cross(pole,n)+vec3(1.e-6));
  vec3 north=cross(n,east);
  vec3 terrain=normalize(n+4.5*(east*slope.x+north*slope.y));
  float relief=dot(terrain,sun);
  float daylight=smoothstep(-.15,.23,incidence);
  float diffuse=.034+daylight*(.30+.78*max(0.,relief));
  vec3 rock=mix(base,vec3(dot(base,vec3(.27,.62,.11))),.16);
  vec3 ocean=base*vec3(.18,.52,.86);
  vec3 surface=mix(rock,ocean,water)*diffuse;

  // Wind-roughened water catches a broad reflection under a sharper glint.
  vec3 halfVector=normalize(sun+vec3(0.,0.,1.));
  float spec=max(0.,dot(n,halfVector));
  surface+=water*daylight*(.24*pow(spec,58.)+.38*pow(spec,290.))*vec3(.84,.93,1.);
  float lamps=pow(max(0.,city-.055),1.1)*3.25+max(0.,bloom-.064)*.85;
  surface+=lamps*vec3(1.,.75,.42)*(1.-smoothstep(-.28,.045,incidence));

  // A separate cloud deck casts a short, sun-directed shadow on the map.
  vec2 drift=vec2(dot(sun,east),-dot(sun,north))*.0017;
  float shadow=textureGrad(cloudMap,uv+drift,dx,dy).r;
  float cloud=textureGrad(cloudMap,uv,dx,dy).r;
  surface*=1.-.20*shadow*daylight;
  float vapor=smoothstep(.14,.9,cloud)*.49;
  surface=mix(surface,vec3(.87,.94,1.)*(.06+diffuse),vapor);
  surface+=vec3(.012,.048,.095)*daylight*(1.-z);
  surface+=vec3(.07,.034,.025)*exp(-abs(incidence)*13.);
  // Screen-space antialiasing keeps the graticule fine at oblique angles.
  vec2 grid=ll*6./PI;
  vec2 dist=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
  float line=(1.-smoothstep(.0,1.05,min(dist.x,dist.y)))*smoothstep(.06,.40,z);
  surface=mix(surface,vec3(.69,.8,.95),.19*line);
  surface=mix(surface,air,pow(1.-z,4.)*(.16+.75*skyLight));
  color=vec4(mix(air,surface,edge),mix(halo,1.,edge));
}
