import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/FBXLoader.js';

const modalBackdrop = document.getElementById('modalBackdrop');
const openModalBtn = document.getElementById('openModal');
const closeModalBtn = document.getElementById('closeModal');
const cancelModalBtn = document.getElementById('cancelModal');
const modelForm = document.getElementById('modelForm');
const modelFile = document.getElementById('modelFile');
const fileName = document.getElementById('fileName');
const modelGrid = document.getElementById('modelGrid');
const DB_NAME = 'gustavoPortfolioDB';
const STORE_NAME = 'models';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function saveModel(model) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const request = tx.objectStore(STORE_NAME).add(model);
    let id;
    request.onsuccess = () => { id = request.result; };
    tx.oncomplete = () => { db.close(); resolve(id); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error('Não foi possível salvar o modelo.')); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('O salvamento do modelo foi cancelado.')); };
  });
}
async function getModels() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    tx.oncomplete = () => db.close();
  });
}

function openModal() {
  modalBackdrop.classList.add('open');
  modalBackdrop.setAttribute('aria-hidden', 'false');
  document.getElementById('modelName').focus();
}
function closeModal() {
  modalBackdrop.classList.remove('open');
  modalBackdrop.setAttribute('aria-hidden', 'true');
}
openModalBtn.addEventListener('click', openModal);
closeModalBtn.addEventListener('click', closeModal);
cancelModalBtn.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', event => { if (event.target === modalBackdrop) closeModal(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeModal();
  }
});
modelFile.addEventListener('change', () => {
  fileName.textContent = modelFile.files[0]?.name || 'Nenhum arquivo selecionado';
});

function addInfo(card, model, index) {
  const info = document.createElement('div');
  info.className = 'model-info';
  const details = document.createElement('div');
  const title = document.createElement('h3');
  title.textContent = model.name;
  const description = document.createElement('p');
  description.textContent = model.description || (model.kind === '3d' ? 'Modelo 3D · Interativo' : 'Imagem · Criação autoral');
  details.append(title, description);
  const number = document.createElement('span');
  number.className = 'model-number';
  number.textContent = String(index).padStart(2, '0');
  info.append(details, number);
  card.append(info);
}

function load3DModel(file, extension, onLoaded, onError) {
  const url = URL.createObjectURL(file);
  const done = object => { URL.revokeObjectURL(url); onLoaded(object); };
  const fail = error => { URL.revokeObjectURL(url); onError(error); };
  if (extension === 'glb' || extension === 'gltf') {
    new GLTFLoader().load(url, gltf => done(gltf.scene), undefined, fail);
  } else if (extension === 'fbx') {
    new FBXLoader().load(url, done, undefined, fail);
  } else fail(new Error('Formato 3D não reconhecido.'));
}

function create3DViewer(container, file) {
  const width = Math.max(container.clientWidth, 240);
  const height = container.clientHeight || 270;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#101a35');
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.01, 1000);
  camera.position.set(3.2, 2.2, 4.2);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.append(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xc8dcff, 0x29304d, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 3.0);
  key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x718fff, 2.0);
  rim.position.set(-4, 2, -4); scene.add(rim);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 0.7;
  controls.maxDistance = 15;
  controls.target.set(0, 0.7, 0);

  const loader = document.createElement('div');
  loader.className = 'viewer-loading';
  loader.textContent = 'CARREGANDO MODELO 3D...';
  container.append(loader);
  const extension = file.name.split('.').pop().toLowerCase();
  load3DModel(file, extension, object => {
    loader.remove();
    scene.add(object);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    object.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.25 / maxDim;
    object.scale.multiplyScalar(scale);
    const fittedBox = new THREE.Box3().setFromObject(object);
    const fittedCenter = fittedBox.getCenter(new THREE.Vector3());
    controls.target.copy(fittedCenter);
    camera.position.set(3.2, 2.0, 4.4);
    camera.position.multiplyScalar(Math.max(0.8, maxDim / 2.25));
    camera.near = 0.01; camera.far = 1000; camera.updateProjectionMatrix();
    controls.update();
  }, error => {
    loader.textContent = 'Não foi possível abrir este arquivo. Tente exportar em GLB.';
    console.error('Falha ao carregar modelo 3D:', error);
  });

  let frame;
  const render = () => { frame = requestAnimationFrame(render); controls.update(); renderer.render(scene, camera); };
  render();
  const resizeObserver = new ResizeObserver(() => {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
  });
  resizeObserver.observe(container);
}

function makeCard(model, index) {
  const card = document.createElement('article');
  card.className = 'model-card';
  const preview = document.createElement('div');
  preview.className = 'model-preview';
  const tag = document.createElement('span');
  tag.className = 'preview-tag';
  tag.textContent = model.kind === '3d' ? 'MODELO 3D · ARRASTE PARA GIRAR' : 'NOVA CRIAÇÃO';
  preview.append(tag);

  if (model.kind === '3d') {
    preview.classList.add('model-3d-preview');
    const hint = document.createElement('span');
    hint.className = 'viewer-hint';
    hint.textContent = 'ARRASTE PARA GIRAR · SCROLL PARA ZOOM';
    preview.append(hint);
    create3DViewer(preview, model.file);
  } else {
    preview.classList.add('user-preview');
    const imageUrl = URL.createObjectURL(model.file);
    preview.style.backgroundImage = `url('${imageUrl}')`;
  }
  card.append(preview);
  addInfo(card, model, index);
  return card;
}

async function loadSavedModels() {
  try {
    const saved = await getModels();
    saved.forEach((model, index) => modelGrid.appendChild(makeCard(model, index + 4)));
  } catch (error) { console.error('Não foi possível carregar os modelos salvos:', error); }
}
loadSavedModels();

modelForm.addEventListener('submit', async event => {
  event.preventDefault();
  const file = modelFile.files[0];
  if (!file) return;
  const name = document.getElementById('modelName').value.trim();
  const description = document.getElementById('modelDescription').value.trim();
  const extension = file.name.split('.').pop().toLowerCase();
  const is3D = ['glb', 'gltf', 'fbx'].includes(extension);
  if (!is3D && !file.type.startsWith('image/')) {
    alert('Formato não suportado. Escolha GLB, GLTF, FBX ou uma imagem.'); return;
  }
  if (extension === 'gltf') {
    alert('Atenção: para garantir que texturas e materiais sejam carregados juntos, prefira exportar como GLB.');
  }
  const model = { name, description, fileName: file.name, kind: is3D ? '3d' : 'image', file };
  const submitButton = modelForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = 'SALVANDO...';
  try {
    const id = await saveModel(model);
    model.id = id;
    const count = (await getModels()).length;
    modelGrid.appendChild(makeCard(model, count + 3));
    modelForm.reset();
    fileName.textContent = 'Nenhum arquivo selecionado';
    closeModal();
    document.getElementById('modelos').scrollIntoView({ behavior: 'smooth' });
  } catch (error) {
    console.error(error);
    alert('Não foi possível salvar o arquivo. Tente um modelo menor ou formato GLB.');
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = 'ADICIONAR À GALERIA ↗';
  }
});
