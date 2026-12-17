import * as T from "three";
import { canvas, rand, surface } from "./surfaces";
export function atmosphere(scene: T.Scene, renderer: T.WebGLRenderer) {
  const direction = new T.Vector3(-11, 14, -17).normalize();
  const sky = new T.Mesh(
    new T.SphereGeometry(65, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: direction } },
      vertexShader: `varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;uniform vec3 sun;
 float hash(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(ray);float h=max(d.y,0.),l=max(0.,dot(d,sun));
 vec3 col=mix(vec3(1.42,.93,.51),vec3(.09,.205,.31),smoothstep(.01,.82,pow(h,.65)));
 vec2 p=d.xz/(h+.12)*vec2(2.3,6.);
 float cloud=.52*noise(p)+.26*noise(p*2.4)+.14*noise(p*5.7)+.08*noise(p*13.);
 col=mix(col,vec3(1.16,1.02,.85),.65*smoothstep(.48,.81,cloud));
 col+=vec3(1.,.69,.32)*(.49*pow(l,6.)+1.65*pow(l,90.)+6.*pow(l,1200.)+18.*smoothstep(.9996,.99978,l));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  // Opaque geometry rejects covered sky fragments before the cloud shader runs.
  sky.renderOrder = 100;
  sky.frustumCulled = false;
  const dome = new T.Scene();
  dome.add(sky);
  const gen = new T.PMREMGenerator(renderer);
  const env = gen.fromScene(dome, 0.04, 0.1, 90, { size: 64 });
  gen.dispose();
  for (const kind of ["stone", "iron", "wear"] as const) {
    const mat = surface(kind);
    mat.envMap = env.texture;
    mat.envMapIntensity = kind === "iron" ? 1 : 0.29;
  }
  scene.add(sky);
  scene.fog = new T.FogExp2("#d9b485", 0.021);
  const sun = new T.DirectionalLight("#ffdab0", 3.65);
  sun.position.copy(direction).multiplyScalar(36);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -20,
    right: 20,
    top: 18,
    bottom: -18,
    near: 4,
    far: 68,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.021;
  sun.shadow.bias = -0.00016;
  scene.add(sun, new T.HemisphereLight("#cbdff7", "#be865d", 1.46));
  renderer.shadowMap.autoUpdate = false;
  function motes(fire: boolean) {
    const count = fire ? 4 : 180,
      geo = new T.BufferGeometry(),
      positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = fire ? (i % 2 ? 11.8 : -11.8) : rand() * 27 - 13.5;
      positions[i * 3 + 1] = fire ? 1.84 : rand() * 6 + 0.1;
      positions[i * 3 + 2] = fire ? (i < 2 ? 11.8 : -11.8) : rand() * 27 - 13.5;
    }
    geo.setAttribute("position", new T.BufferAttribute(positions, 3));
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { clock: { value: 0 }, screen: { value: 720 } },
      defines: fire ? { FIRE: 1 } : {},
      vertexShader: `uniform float clock,screen;varying float phase;
 void main(){vec3 p=position;phase=p.x*1.7+p.z*.8;
 #ifndef FIRE
 p+=vec3(sin(clock*.48+phase),cos(clock*.51+phase),sin(clock*.3))*.43;
 #endif
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;
 #ifdef FIRE
 gl_PointSize=1.44*screen/max(1.,-v.z);
 #else
 gl_PointSize=clamp(.023*screen/max(1.,-v.z),1.,5.);
 #endif
 }`,
      fragmentShader: `varying float phase;uniform float clock;
 void main(){vec2 p=gl_PointCoord-.5;float r=length(p);
 #ifdef FIRE
 float k=sin(clock*9.+phase+p.y*18.);
 float flame=length(vec2((p.x+k*.035)*(2.-p.y*3.),p.y*(1.25+k*.18)));
 gl_FragColor=vec4(1.,.24+.65*exp(-flame*6.),.07, .45*exp(-r*5.)+1.4*(1.-smoothstep(.06,.34,flame)));
 #else
 gl_FragColor=vec4(1.,.81,.49,(1.-smoothstep(.05,.5,r))*(.21+.16*sin(clock+phase)));
 #endif
 }`,
    });
    const cloud = new T.Points(geo, mat);
    cloud.frustumCulled = false;
    scene.add(cloud);
    return cloud;
  }
  const dust = motes(false),
    fire = motes(true);
  const c = canvas(128),
    fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#211006e8");
  fade.addColorStop(0.42, "#2113089a");
  fade.addColorStop(1, "#21130800");
  c.fillStyle = fade;
  c.fillRect(0, 0, 128, 128);
  const blobs = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c.canvas),
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
    }),
    110,
  );
  blobs.count = 0;
  blobs.frustumCulled = false;
  scene.add(blobs);
  const matrix = new T.Matrix4();
  return {
    sun,
    env,
    dust,
    resize() {
      for (const o of [dust, fire])
        o.material.uniforms.screen.value = renderer.domElement.height;
    },
    begin(time: number, camera: T.Camera) {
      sky.position.copy(camera.position);
      dust.material.uniforms.clock.value = fire.material.uniforms.clock.value =
        time;
      blobs.count = 0;
    },
    contact(x: number, z: number, width: number, depth: number) {
      if (blobs.count < 110)
        blobs.setMatrixAt(
          blobs.count++,
          matrix.makeScale(width, 1, depth).setPosition(x, 0.006, z),
        );
    },
    finish() {
      blobs.instanceMatrix.needsUpdate = true;
    },
  };
}
