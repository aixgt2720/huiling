// Rain gathers into uneven beads on the outside of the wired glass. Accelerating
// drops leave a faint thin trail behind them. These coordinates are anchored in
// world space, so every window has its own pattern and camera motion is stable.
export function wetWindow(mat,clock){
 mat.customProgramCacheKey=()=> 'exterior-rain'
 mat.onBeforeCompile=shader=>{
   shader.uniforms.uRainTime=clock
   shader.vertexShader='varying vec3 pane;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      pane=(modelMatrix*vec4(transformed,1.)).xyz;`)
   shader.fragmentShader=`varying vec3 pane;
    uniform float uRainTime;
    float randRain(float a){
      vec2 k=fract(vec2(a*.0973,a*.1031));
      k+=dot(k,k.yx+18.43);
      return fract(k.x*k.y);
    }
    vec3 trail(vec2 p,float k,float speed,float tm){
      float column=floor(p.x);
      float n=randRain(column+k);
      float shift=fract(p.y+tm*(.7+1.14*n)*speed+n*14.31-.067*sin(1.91*tm+5.*n));
      float dist=fract(p.x)-.17-n*.66-.033*sin(p.y*17.+column*3.6)-.014*sin(p.y*55.);
      vec2 q=vec2(dist*9.4,(shift-.23)*29.1);
      q.x*=1.05+.2*q.y;
      float mask=1.-smoothstep(.58,1.,dot(q,q));
      float drip=(1.-smoothstep(.008,.041,abs(dist)))*smoothstep(.208,.256,shift)*(1.-smoothstep(.32,.91,shift));
      float glint=smoothstep(.15,.78,q.x-q.y)*mask;
      return vec3(q*mask+vec2(drip*dist*7.,drip*.018),glint+.175*drip);
    }
   `+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
     vec2 coords=vec2(pane.x-pane.z,pane.y);
     float distanceToGlass=distance(pane,cameraPosition);
     float fade=1.-smoothstep(3.3,10.5,distanceToGlass);
     vec3 drops=trail(coords*vec2(12.4,1.23),1.,.24,uRainTime);
     drops+=.67*trail(coords*vec2(24.2,2.14),17.,.53,uRainTime);
     vec2 uv=vMapUv+.0096*drops.xy*fade;
     vec3 frostSample=texture2D(map,uv).rgb;
     float sheet=1.-.062*drops.y;
     diffuseColor.rgb*=frostSample*sheet+vec3(.061,.085,.085)*drops.z*fade;
   `)
 }
}
