#version 300 es
precision highp float;
in vec2 pos;
out vec4 color;
uniform sampler2D dayMap, nightMap, cloudMap;
uniform vec2 angle, lightXY;
uniform float diameter, tilt;
const float PI = 3.14159265359;

// Convert the sphere to equirectangular coordinates. Supply continuous
// gradients at the antimeridian so mip selection doesn't leave a seam.
void main(){
  float radius=length(pos);
  float z=sqrt(max(0.,1.-dot(pos,pos)));
  vec3 n=vec3(pos,z);
  vec3 sun=normalize(vec3(lightXY,.24));
  float incidence=dot(n,sun);
  // Let the atmosphere fade to the backdrop. Use the light at the tangent
  // point so it stays continuous on both sides of the silhouette.
  float skyLight=smoothstep(-.43,.58,dot(pos,sun.xy)/max(.001,radius));
  float edge=1.-smoothstep(1.-1./diameter,1.+1./diameter,radius);
  float altitude=max(0.,radius-1.);
  float halo=.42*exp(-altitude*18.)*(.04+.96*skyLight)
            *(1.-smoothstep(.105,.16,altitude));
  vec3 air=vec3(.36,.58,.91);
  if(radius>1.+1./diameter){color=vec4(air,halo);return;}

  vec2 p=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*pos;
  float c=cos(angle.y),s=sin(angle.y);
  vec2 ll=vec2(atan(p.x,c*z-s*p.y)+angle.x,asin(clamp(c*p.y+s*z,-1.,1.)));
  vec2 uv=vec2(.5)+ll*vec2(.5,-1.)/PI;
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec3 base=textureGrad(dayMap,uv,dx,dy).rgb;
  // The day map already contains shaded terrain and seafloor relief.
  // Matte diffuse light preserves the shelf detail as the ocean turns.
  float luma=dot(base,vec3(.21,.72,.07));
  vec3 albedo=mix(base,vec3(luma),.08);
  float daylight=smoothstep(-.30,.40,incidence);
  float diffuse=.08+daylight*(.41+.65*max(incidence,0.));
  vec3 surface=albedo*diffuse+vec3(.005,.009,.022)*(1.-daylight);
  float cloud=textureGrad(cloudMap,uv,dx,dy).r;
  surface=mix(surface,vec3(.85,.90,.98)*diffuse,.065*smoothstep(.3,.94,cloud));
  float city=textureGrad(nightMap,uv,dx,dy).r;
  float lamps=pow(max(0.,city-.055),1.15)*2.65;
  surface+=lamps*vec3(1.,.76,.46)*(1.-smoothstep(-.3,.06,incidence));

  // Screen-space antialiasing keeps the graticule fine at oblique angles.
  vec2 grid=ll*6./PI;
  vec2 dist=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
  float line=(1.-smoothstep(.0,1.05,min(dist.x,dist.y)))*smoothstep(.06,.40,z);
  surface=mix(surface,vec3(.69,.8,.95),.19*line);
  surface=mix(surface,air,pow(1.-z,2.8)*(.02+.53*skyLight));
  color=vec4(mix(air,surface,edge),mix(halo,1.,edge));
}
