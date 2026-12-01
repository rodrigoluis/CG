import * as THREE from 'three';
import GUI from '../libs/util/dat.gui.module.js'
import { GLTFLoader } from '../build/jsm/loaders/GLTFLoader.js'
import { OrbitControls } from '../build/jsm/controls/OrbitControls.js';
import {
   initCamera,
   initRenderer,
   onWindowResize,
   createGroundPlaneXZ,
} from "../libs/util/util.js";

// Hemisphere light parameters --------------------------------
const groundColor = "tan";
const skyColor = "lightblue";
const intensity = 1.0;
//-------------------------------------------------------------

let camera, scene, orbit, renderer;
const clock = new THREE.Timer();
camera = initCamera(new THREE.Vector3(120, 50, 70), 0.1, 5000); 
renderer = initRenderer();    // View function in util/utils
scene = new THREE.Scene();    // Create main scene
   scene.background = new THREE.Color(skyColor);
   scene.fog = new THREE.Fog(scene.background, 1, 5000);
orbit = new OrbitControls( camera, renderer.domElement ); 
   orbit.target.set(0, 30, 0);
   orbit.update();
window.addEventListener('resize', function () { onWindowResize(camera, renderer) }, false);

//--------------------------------------------------------
// LIGHTS
//--------------------------------------------------------

//-- Hemisphere Light ------------------------------------
const hemiLight = new THREE.HemisphereLight(skyColor, groundColor, intensity);
scene.add(hemiLight);

//-- Directional Light ------------------------------------
const d = 100;
const dirLight = new THREE.DirectionalLight(0xffffff, 1);
   dirLight.position.set(-20, 80, 10);
   dirLight.castShadow = true;
   dirLight.shadow.mapSize.width = 1024;
   dirLight.shadow.mapSize.height = 1024;
   dirLight.shadow.camera.left = - d;
   dirLight.shadow.camera.right = d;
   dirLight.shadow.camera.top = d;
   dirLight.shadow.camera.bottom = - d;
   dirLight.shadow.camera.far = 100;
   dirLight.shadow.bias = -0.0001;
scene.add(dirLight);

//--------------------------------------------------------
// Geometry
//--------------------------------------------------------

//-- Ground Plane ----------------------------------------
let plane = createGroundPlaneXZ(7000, 7000, 100, 100, groundColor); 
scene.add(plane);

//-- Animated Model --------------------------------------
const loader = new GLTFLoader();
const mixers = [];
loader.load('../assets/objects/flamingo.glb', function (gltf) {
   const mesh = gltf.scene.children[0];
   const s = 0.35;
   mesh.scale.set(s, s, s);
   mesh.position.y = 40;
   mesh.position.x = 20;
   mesh.castShadow = true;
   mesh.receiveShadow = true;
   scene.add(mesh);

   const mixerLocal = new THREE.AnimationMixer(mesh);
      mixerLocal.clipAction(gltf.animations[0]).setDuration(1).play();
      mixerLocal.clipAction( gltf.animations[0] ).play();
   mixers.push(mixerLocal);   
});
//--------------------------------------------------------

createControls();
render();

function render() {
   clock.update();
   let delta = clock.getDelta();
   for (let i = 0; i < mixers.length; i++) {
      mixers[i].update(delta);
   }
   requestAnimationFrame(render);
   renderer.render(scene, camera);
}

//-- Controls (Dat.GUI) --------------------------------
function createControls() {
   const params = {
      hemisphereLightEnabled: true,
      directionalLightEnabled: true
   };

   const gui = new GUI();
   gui.add(params, 'hemisphereLightEnabled')
      .name('Hemisphere light')
      .onChange(value => { hemiLight.visible = value; });
   gui.add(params, 'directionalLightEnabled')
      .name('Directional light')
      .onChange(value => { dirLight.visible = value; });
   gui.open();
}