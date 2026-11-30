import * as THREE from  'three';
import {initRenderer, 
        initCamera,
        onWindowResize} from "../libs/util/util.js";
import { OrbitControls } from '../build/jsm/controls/OrbitControls.js';

// --------------------------------------------------
// Parâmetros do terreno
// --------------------------------------------------
const TERRAIN_SIZE = 1024;
const SEGMENTS = 512;       // Deve ser uma potência de 2
const MAX_HEIGHT = 350;
const SEED = 2;
const ROUGHNESS = 0.5       // Decaimento da amplitude do deslocamento

//-----------------------------------------------------

let scene, renderer, camera, orbit; // Initial variables
scene = new THREE.Scene();    // Create main scene
scene.background = new THREE.Color(0x87ceeb);

renderer = initRenderer();    // Init a basic renderer
camera = initCamera(new THREE.Vector3(-527, 279, -477)); // Init camera in this position
camera.far = 5000;
camera.updateProjectionMatrix()
scene.add(camera); // Add camera to the scene
orbit = new OrbitControls( camera, renderer.domElement ); // Enable mouse rotation, pan, zoom etc.
orbit.target.set(0, 30, 0);
orbit.update();
window.addEventListener( 'resize', function(){onWindowResize(camera, renderer)}, false );

// Iluminação
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
let directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
directionalLight.position.set(-300, 500, 300);
scene.add(directionalLight);

// Terreno
const terrainGeometry = createTerrain();

const terrainMaterial = new THREE.MeshLambertMaterial({
    vertexColors: true,
    side: THREE.DoubleSide
});

const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
scene.add(terrain);

render();

function render() {
    requestAnimationFrame(render);
    renderer.render(scene, camera);
}


// --------------------------------------------------
// Gerador de números pseudoaleatórios
// --------------------------------------------------
function seededRandom(seed) {
    let state = seed >>> 0;

    return function () {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

// --------------------------------------------------
// Random Midpoint Displacement (Diamond-Square)
// --------------------------------------------------
function createMidpointDisplacement(
    seed,
    segments,
    maxHeight,
    roughness
) {
    const size = segments + 1;

    // O número de segmentos precisa ser uma potência de 2.
    if ((segments & (segments - 1)) !== 0) {
        throw new Error('SEGMENTS deve ser uma potência de 2.');
    }

    const random = seededRandom(seed);

    const heightMap = Array.from(
        { length: size },
        () => new Float32Array(size)
    );

    // Inicialização dos quatro cantos.
    heightMap[0][0] = 0;
    heightMap[0][segments] = 0;
    heightMap[segments][0] = 0;
    heightMap[segments][segments] = 0;

    let step = segments;
    let displacement = maxHeight * 0.5;

    while (step > 1) {
        const half = step / 2;

        // ------------------------------------------
        // DIAMOND STEP
        // Calcula o ponto central de cada quadrado.
        // ------------------------------------------

        for (let z = 0; z < segments; z += step) {
            for (let x = 0; x < segments; x += step) {

                const a = heightMap[z][x];
                const b = heightMap[z][x + step];
                const c = heightMap[z + step][x];
                const d = heightMap[z + step][x + step];

                const average = (a + b + c + d) / 4;

                heightMap[z + half][x + half] =
                    average + (random() * 2 - 1) * displacement;
            }
        }

        // ------------------------------------------
        // SQUARE STEP
        // Calcula os pontos centrais das arestas.
        // ------------------------------------------
        for (let z = 0; z < size; z += half) {

            const startX = (z / half) % 2 === 0 ? half : 0;

            for (let x = startX; x < size; x += step) {

                let sum = 0;
                let count = 0;

                // Vizinho à esquerda.
                if (x - half >= 0) {
                    sum += heightMap[z][x - half];
                    count++;
                }

                // Vizinho à direita.
                if (x + half < size) {
                    sum += heightMap[z][x + half];
                    count++;
                }

                // Vizinho acima.
                if (z - half >= 0) {
                    sum += heightMap[z - half][x];
                    count++;
                }

                // Vizinho abaixo.
                if (z + half < size) {
                    sum += heightMap[z + half][x];
                    count++;
                }

                const average = sum / count;

                heightMap[z][x] =
                    average + (random() * 2 - 1) * displacement;
            }
        }
        // Reduz o tamanho do deslocamento aleatório.
        step = half;
        displacement *= roughness;
    }

    // ------------------------------------------
    // Normalização das alturas para 0..maxHeight
    // ------------------------------------------
    let minHeight = Infinity;
    let maxGeneratedHeight = -Infinity;

    for (let z = 0; z < size; z++) {
        for (let x = 0; x < size; x++) {
            const h = heightMap[z][x];

            minHeight = Math.min(minHeight, h);
            maxGeneratedHeight = Math.max(maxGeneratedHeight, h);
        }
    }

    const range = maxGeneratedHeight - minHeight;
    for (let z = 0; z < size; z++) {
        for (let x = 0; x < size; x++) {
            heightMap[z][x] =
                ((heightMap[z][x] - minHeight) / range) * maxHeight;
        }
    }
    return heightMap;
}

// --------------------------------------------------
// Geração da geometria do terreno
// --------------------------------------------------
function createTerrain() {
    const heightMap = createMidpointDisplacement(
        SEED,
        SEGMENTS,
        MAX_HEIGHT,
        ROUGHNESS
    );

    const geometry = new THREE.BufferGeometry();

    const vertexCount = (SEGMENTS + 1) * (SEGMENTS + 1);

    const positions = new Float32Array(vertexCount * 3);
    const colors = new Float32Array(vertexCount * 3);
    const indices = [];

    // Coordenadas e alturas dos vértices.
    let index = 0;

    for (let z = 0; z <= SEGMENTS; z++) {
        for (let x = 0; x <= SEGMENTS; x++) {

            const px = -TERRAIN_SIZE / 2 +
                TERRAIN_SIZE * x / SEGMENTS;

            const pz = -TERRAIN_SIZE / 2 +
                TERRAIN_SIZE * z / SEGMENTS;

            const py = heightMap[z][x];

            positions[index * 3] = px;
            positions[index * 3 + 1] = py;
            positions[index * 3 + 2] = pz;

            index++;
        }
    }

    // Índices dos triângulos.
    for (let z = 0; z < SEGMENTS; z++) {
        for (let x = 0; x < SEGMENTS; x++) {

            const a = z * (SEGMENTS + 1) + x;
            const b = a + 1;
            const c = a + SEGMENTS + 2;
            const d = a + SEGMENTS + 1;

            // Orientação das faces para cima.
            indices.push(a, d, b);
            indices.push(b, d, c);
        }
    }
    geometry.setIndex(indices);
    geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(positions, 3)
    );

    // Calcula as normais para a iluminação e inclinação.
    geometry.computeVertexNormals();

    // ------------------------------------------
    // Coloração por altitude e inclinação
    // ------------------------------------------
    const normalAttribute = geometry.getAttribute('normal');
    const positionAttribute = geometry.getAttribute('position');

    const grassColor = new THREE.Color(0x496b34);
    const rockColor = new THREE.Color(0x77746b);
    const snowColor = new THREE.Color(0xf0f0ed);

    const color = new THREE.Color();
    for (let i = 0; i < vertexCount; i++) {

        const height = positionAttribute.getY(i);
        const normalY = normalAttribute.getY(i);

        const altitude = height / MAX_HEIGHT;

        // Inclinação: 0 = superfície horizontal.
        const slope = 1 - Math.max(0, normalY);

        // Cor inicial: grama.
        color.copy(grassColor);

        // Regiões mais elevadas recebem rocha.
        if (altitude > 0.45) {
            const factor = THREE.MathUtils.smoothstep(
                altitude,
                0.45,
                0.68
            );
            color.lerp(rockColor, factor);
        }

        // Regiões muito altas recebem neve.
        if (altitude > 0.78) {
            const factor = THREE.MathUtils.smoothstep(
                altitude,
                0.78,
                0.91
            );
            color.lerp(snowColor, factor);
        }

        // Encostas acentuadas também recebem rocha.
        const rockFactor = THREE.MathUtils.smoothstep(
            slope,
            0.15,
            0.55
        );
        color.lerp(rockColor, rockFactor);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute(
        'color',
        new THREE.BufferAttribute(colors, 3)
    );
    return geometry;
}