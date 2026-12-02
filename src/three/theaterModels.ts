import * as THREE from 'three';
import { TargetNodeId } from '../data/surgeryScript';
import { createContactShadowTexture, TheaterMaterials } from './theaterMaterials';

export interface TargetBeaconHandle {
  id: TargetNodeId;
  label: string;
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
}

export interface SurgeonRigRefs {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

export interface TheaterAssembly {
  root: THREE.Group;
  heartMesh: THREE.Group;
  hemorrhagePool: THREE.Mesh;
  clampProp: THREE.Group;
  repairSealMesh: THREE.Group;
  wristbandGroup: THREE.Group;
  wristbandRing: THREE.Mesh;
  wristbandHitMesh: THREE.Mesh;
  robotArms: THREE.Group[];
  lampMount: THREE.Group;
  lampBeaconRing: THREE.Mesh;
  lampHitMesh: THREE.Mesh;
  targetBeacons: TargetBeaconHandle[];
  gallerySurgeons: SurgeonRigRefs[];
  galleryHaleHitMesh: THREE.Mesh;
  mentorActor: THREE.Group;
  hallwayGroup: THREE.Group;
  hallwayAirlockGroup: THREE.Group;
  hallwayHaleRig: {
    group: THREE.Group;
    rightShoulder: THREE.Group;
  };
  corridorTerminalCanvas: HTMLCanvasElement;
  corridorTerminalTexture: THREE.CanvasTexture;
  monitorScreenMat: THREE.MeshBasicMaterial;
  monitorCanvas: HTMLCanvasElement;
  monitorTexture: THREE.CanvasTexture;
  activeInstrument: THREE.Group;
  dispose: () => void;
}

export function buildTheaterAssembly(mats: TheaterMaterials): TheaterAssembly {
  const root = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  // 1. Floor & Contact Grounding
  const floorMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 24)), mats.floor);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  const contactTex = createContactShadowTexture();
  disposableTexs.push(contactTex);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  disposableMats.push(contactMat);
  const tableContactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.8, 5.2)),
    contactMat,
  );
  tableContactShadow.rotation.x = -Math.PI / 2;
  tableContactShadow.position.y = 0.02;
  root.add(tableContactShadow);

  // 2. Curved Operating Theater Bulkheads & Observation Gallery
  const roomGroup = new THREE.Group();
  const wallGeo = trackGeo(new THREE.CylinderGeometry(8.5, 8.5, 6.2, 24, 1, true, Math.PI * 0.6, Math.PI * 0.8));
  const backWallMat = mats.bulkhead.clone();
  backWallMat.side = THREE.BackSide;
  disposableMats.push(backWallMat);
  const backWall = new THREE.Mesh(wallGeo, backWallMat);
  backWall.position.y = 3.1;
  roomGroup.add(backWall);

  // Structural ribs along curved bulkhead
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.28;
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 6.2, 0.36)), mats.darkAlloy);
    pillar.position.set(Math.sin(angle) * 8.2, 3.1, -Math.cos(angle) * 8.2);
    pillar.rotation.y = -angle;
    roomGroup.add(pillar);
  }

  // Elevated Observation Gallery Box behind glass (z = -5.4, y = 2.8)
  const galleryGroup = new THREE.Group();
  galleryGroup.position.set(0, 2.75, -5.5);

  const galleryBacking = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 2.2, 2.0)),
    mats.darkAlloy,
  );
  galleryBacking.position.z = -1.1;
  galleryGroup.add(galleryBacking);

  // Glowing cold light panel inside the gallery behind the surgeons so figures are clearly visible
  const galleryBacklightMat = new THREE.MeshBasicMaterial({
    color: 0x6ba2cc,
    fog: false,
  });
  disposableMats.push(galleryBacklightMat);
  const galleryBacklight = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.2, 1.5)),
    galleryBacklightMat,
  );
  galleryBacklight.position.set(0, 0.1, -1.85);
  galleryGroup.add(galleryBacklight);

  // Gallery window frame
  const topFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.18, 0.2)), mats.steel);
  topFrame.position.set(0, 1.05, 0);
  const botFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.18, 0.2)), mats.steel);
  botFrame.position.set(0, -1.05, 0);
  galleryGroup.add(topFrame, botFrame);

  // 6 Silhouetted Senior Surgeons behind glass (index 3 = Dr. Marcus Hale, standing prominently by the glass)
  const gallerySurgeons: SurgeonRigRefs[] = [];
  let galleryHaleHitMesh!: THREE.Mesh;

  for (let i = 0; i < 6; i++) {
    const isHale = i === 3;
    const sx = isHale ? 0.12 : -2.1 + i * 0.84;
    const sz = isHale ? -0.2 : -0.78;
    const sGroup = new THREE.Group();
    sGroup.position.set(sx, -0.85, sz);

    const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 10)), mats.silhouette);
    torso.position.y = 0.55;
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 12, 10)), mats.silhouette);
    head.position.y = 1.12;

    const leftArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.34, 4, 8)), mats.silhouette);
    leftArm.position.set(-0.22, 0.66, 0.12);
    leftArm.rotation.set(-0.6, 0, -0.2);

    const rightArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.34, 4, 8)), mats.silhouette);
    rightArm.position.set(0.22, 0.66, 0.12);
    rightArm.rotation.set(-0.6, 0, 0.2);

    sGroup.add(torso, head, leftArm, rightArm);

    if (isHale) {
      // Clear amber-gold collar & Fleet badge highlight so Dr. Hale stands out behind the glass as clickable
      const collarMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.72,
        fog: false,
      });
      const haleBadgeMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        fog: false,
      });
      disposableMats.push(collarMat, haleBadgeMat);
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.145, 0.018, 6, 16)), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.96, 0.02);

      const gBadge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.1, 0.02)), haleBadgeMat);
      gBadge.position.set(-0.1, 0.78, 0.21);
      sGroup.add(collar, gBadge);

      // Generous invisible raycast proxy on layer 1 so clicking Hale through the glass works smoothly
      const haleHitMat = new THREE.MeshBasicMaterial({ visible: false });
      disposableMats.push(haleHitMat);
      galleryHaleHitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 1.5, 0.55)), haleHitMat);
      galleryHaleHitMesh.position.set(0, 0.72, 0.05);
      galleryHaleHitMesh.layers.set(1);
      galleryHaleHitMesh.userData.galleryHale = true;
      galleryHaleHitMesh.userData.label = 'Dr. Marcus Hale (Gallery)';
      sGroup.add(galleryHaleHitMesh);
    }

    galleryGroup.add(sGroup);
    gallerySurgeons.push({ group: sGroup, leftArm, rightArm });
  }

  // Tinted Glass Pane (renderOrder 10)
  const glassPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.5, 1.95)), mats.galleryGlass);
  glassPane.position.set(0, 0, 0.05);
  glassPane.renderOrder = 10;
  galleryGroup.add(glassPane);

  roomGroup.add(galleryGroup);
  root.add(roomGroup);

  // 3. Operating Table (Composite multi-part assembly, bottom-center grounded at y=0)
  const tableGroup = new THREE.Group();
  const basePlate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 0.65, 0.08, 20)), mats.darkAlloy);
  basePlate.position.y = 0.04;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;

  const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 16)), mats.steel);
  pedestal.position.y = 0.44;
  pedestal.castShadow = true;

  const tableSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.1, 2.5)), mats.steel);
  tableSlab.position.y = 0.85;
  tableSlab.castShadow = true;
  tableSlab.receiveShadow = true;

  // Side rails
  const leftRail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 2.3, 8)), mats.steel);
  leftRail.rotation.x = Math.PI / 2;
  leftRail.position.set(-0.62, 0.86, 0);
  const rightRail = leftRail.clone();
  rightRail.position.x = 0.62;

  // 4 Magnetic Restraint Cuffs (visual motif matching ending!)
  const cuffPositions: [number, number, number][] = [
    [-0.5, 0.96, -0.05],
    [0.5, 0.96, -0.05],
    [-0.25, 0.96, 0.95],
    [0.25, 0.96, 0.95],
  ];
  cuffPositions.forEach(([cx, cy, cz]) => {
    const cuff = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.07, 0.022, 8, 16, Math.PI)), mats.darkAlloy);
    cuff.position.set(cx, cy, cz);
    tableGroup.add(cuff);
  });

  tableGroup.add(basePlate, pedestal, tableSlab, leftRail, rightRail);
  root.add(tableGroup);

  // 4. Patient (Subject 14-B) + Exposed 3D Thoracic Cavity
  const patientGroup = new THREE.Group();
  patientGroup.position.set(0, 0.9, 0);

  // Draped lower body + shoulders
  const drapeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.24, 1.95)), mats.drape);
  drapeBody.position.set(0, 0.12, 0.22);
  drapeBody.castShadow = true;
  drapeBody.receiveShadow = true;

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 16, 14)), mats.skin);
  head.scale.set(0.88, 0.92, 1.08);
  head.position.set(0, 0.18, -0.92);
  head.castShadow = true;

  // Surgical Thoracic Cavity Recess
  const cavityRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.045, 12, 28)), mats.drape);
  cavityRim.rotation.x = Math.PI / 2;
  cavityRim.scale.set(1.0, 1.25, 1);
  cavityRim.position.set(0, 0.245, -0.22);

  const cavityFloorMat = new THREE.MeshStandardMaterial({ color: 0x21080c, roughness: 0.75 });
  disposableMats.push(cavityFloorMat);
  const cavityFloor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.24, 0.04, 24)), cavityFloorMat);
  cavityFloor.scale.set(1.0, 1, 1.25);
  cavityFloor.position.set(0, 0.22, -0.22);

  // 5 Pairs of Curved Ribs framing the open chest
  for (let r = 0; r < 5; r++) {
    const rz = -0.4 + r * 0.095;
    [-1, 1].forEach((side) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.22, 0.22, rz),
        new THREE.Vector3(side * 0.17, 0.275, rz + 0.01),
        new THREE.Vector3(side * 0.09, 0.265, rz + 0.02),
      ]);
      const rib = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(curve, 8, 0.013, 6, false)), mats.bone);
      patientGroup.add(rib);
    });
  }

  // Major 3D Vessels: Aortic Arch & Subclavian Branch
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 0.24, -0.2),
    new THREE.Vector3(-0.03, 0.275, -0.31),
    new THREE.Vector3(0.04, 0.27, -0.37),
    new THREE.Vector3(0.06, 0.23, -0.33),
  ]);
  const aortaMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(aortaCurve, 14, 0.022, 8, false)), mats.vessel);
  patientGroup.add(aortaMesh);

  const subclavianCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 0.27, -0.35),
    new THREE.Vector3(0.11, 0.265, -0.37),
    new THREE.Vector3(0.19, 0.245, -0.34),
  ]);
  const subclavianMesh = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(subclavianCurve, 10, 0.014, 8, false)),
    mats.vessel,
  );
  patientGroup.add(subclavianMesh);

  // Beating 3D Heart Group
  const heartMesh = new THREE.Group();
  heartMesh.position.set(0.02, 0.265, -0.19);
  const ventricle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 16, 14)), mats.heart);
  ventricle.scale.set(0.88, 0.85, 1.24);
  const atrium = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 12, 10)), mats.heart);
  atrium.position.set(-0.035, 0.02, -0.055);
  heartMesh.add(ventricle, atrium);
  patientGroup.add(heartMesh);

  // Arterial Clamp prop (visible once Stage 2 clamps subclavian, hidden if Stage 4 releases it)
  const clampProp = new THREE.Group();
  clampProp.position.set(0.13, 0.29, -0.36);
  const clampArm1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.012, 0.14)), mats.steel);
  clampArm1.rotation.y = 0.25;
  const clampArm2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.012, 0.14)), mats.steel);
  clampArm2.rotation.y = -0.25;
  clampProp.add(clampArm1, clampArm2);
  clampProp.visible = false;
  patientGroup.add(clampProp);

  // Repair Seal bio-polymer patch (visible once Step 3 places it over the aortic site)
  const repairSealMesh = new THREE.Group();
  repairSealMesh.position.set(-0.02, 0.292, -0.31);
  const sealPadMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    emissive: 0x0e7490,
    emissiveIntensity: 0.45,
    metalness: 0.2,
    roughness: 0.25,
    clearcoat: 0.9,
  });
  disposableMats.push(sealPadMat);
  const sealPad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.046, 0.012, 18)), sealPadMat);
  const sealRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.044, 0.005, 8, 18)), mats.steel);
  sealRim.rotation.x = Math.PI / 2;
  sealRim.position.y = 0.004;
  repairSealMesh.add(sealPad, sealRim);
  repairSealMesh.visible = false;
  patientGroup.add(repairSealMesh);

  // Patient Left Forearm + ID Wristband (interactive in Step 1)
  const forearm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.045, 0.32, 6, 10)), mats.skin);
  forearm.rotation.x = Math.PI / 2;
  forearm.position.set(0.45, 0.08, -0.05);
  patientGroup.add(forearm);

  const wristbandGroup = new THREE.Group();
  wristbandGroup.position.set(0.45, 0.095, -0.04);

  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const wbRingMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const wbHitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposableMats.push(bandMat, wbRingMat, wbHitMat);

  const bandMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 16)), bandMat);
  bandMesh.rotation.x = Math.PI / 2;

  const wristbandRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.07, 0.088, 24)), wbRingMat);
  wristbandRing.rotation.x = -Math.PI / 2;
  wristbandRing.position.y = 0.055;

  const wristbandHitMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), wbHitMat);
  wristbandHitMesh.layers.set(1);
  wristbandHitMesh.userData.wristband = true;
  wristbandHitMesh.userData.label = 'Patient ID Wristband · Click to scan';

  wristbandGroup.add(bandMesh, wristbandRing, wristbandHitMesh);
  patientGroup.add(wristbandGroup);

  // Hemorrhage Pool (scales with bleedLevel)
  const hemorrhagePool = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.01, 24)),
    mats.hemorrhage,
  );
  hemorrhagePool.position.set(0, 0.242, -0.22);
  hemorrhagePool.scale.set(0.01, 1, 0.01);
  hemorrhagePool.visible = false;
  patientGroup.add(hemorrhagePool);

  patientGroup.add(drapeBody, head, cavityRim, cavityFloor);
  root.add(patientGroup);

  // 5. Interactive 3D Target Node Beacons (Layer 1 for clean raycasting)
  const targetSpecs: { id: TargetNodeId; label: string; pos: [number, number, number] }[] = [
    { id: 'intercostal', label: '4th Intercostal Access', pos: [-0.14, 1.18, -0.24] },
    { id: 'subclavian', label: 'Subclavian Branch', pos: [0.13, 1.18, -0.36] },
    { id: 'pericardium', label: 'Pericardial Sac', pos: [0.03, 1.19, -0.17] },
    { id: 'aortic_root', label: 'Aortic Repair Site', pos: [-0.02, 1.2, -0.31] },
  ];

  const targetBeacons: TargetBeaconHandle[] = targetSpecs.map((spec) => {
    const group = new THREE.Group();
    group.position.set(...spec.pos);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });
    disposableMats.push(ringMat, coreMat);

    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.028, 0.038, 24)), ringMat);
    ring.rotation.x = -Math.PI / 2;

    const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.011, 10, 10)), coreMat);

    // Invisible proxy hit sphere (>= 0.075m radius) on layer 1 for effortless 3D picking
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposableMats.push(hitMat);
    const hitMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.075, 10, 10)), hitMat);
    hitMesh.layers.set(1);
    hitMesh.userData.targetId = spec.id;
    hitMesh.userData.label = spec.label;

    group.add(ring, core, hitMesh);
    root.add(group);
    return { id: spec.id, label: spec.label, group, ringMat, coreMat, hitMesh };
  });

  // 6. Overhead Surgical Lamp Cluster + Robotic Micro-Arms
  const lampMount = new THREE.Group();
  lampMount.position.set(-0.55, 3.15, -0.2);

  const ceilingStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 12)), mats.darkAlloy);
  ceilingStem.position.y = 1.1;
  lampMount.add(ceilingStem);

  // 3 circular surgical lamp petals
  const petalAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  petalAngles.forEach((ang) => {
    const px = Math.cos(ang) * 0.42;
    const pz = Math.sin(ang) * 0.42;
    const housing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.09, 20)), mats.steel);
    housing.position.set(px, -0.05, pz);
    housing.lookAt(0, -2.5, 0);
    housing.rotateX(Math.PI / 2);

    const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.26, 20)), mats.lampEmissive);
    lens.position.set(px, -0.1, pz);
    lens.lookAt(0, -2.5, 0);

    lampMount.add(housing, lens);
  });

  // Interactive overhead lamp ring + hit sphere on layer 1 for Step 2 positioning
  const lampBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
  });
  const lampHitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposableMats.push(lampBeaconMat, lampHitMat);

  const lampBeaconRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.66, 0.74, 32)), lampBeaconMat);
  lampBeaconRing.rotation.x = Math.PI / 2;
  lampBeaconRing.position.y = -0.14;
  lampMount.add(lampBeaconRing);

  const lampHitMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 0.35, 16)), lampHitMat);
  lampHitMesh.position.y = -0.1;
  lampHitMesh.layers.set(1);
  lampHitMesh.userData.overheadLamp = true;
  lampHitMesh.userData.label = 'Overhead Surgical Light · Click to position';
  lampMount.add(lampHitMesh);

  // 2 Robotic Surgical Arms (descend ominously in Ending POV!)
  const robotArms: THREE.Group[] = [];
  [-0.52, 0.52].forEach((rx) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(rx, -0.05, -0.15);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.85, 10)), mats.steel);
    upperArm.position.set(-rx * 0.2, -0.38, 0);
    upperArm.rotation.z = rx > 0 ? 0.42 : -0.42;

    const wrist = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 10, 10)), mats.darkAlloy);
    wrist.position.set(-rx * 0.42, -0.76, 0);

    const laserTipMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    disposableMats.push(laserTipMat);
    const needle = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.012, 0.22, 8)), laserTipMat);
    needle.position.set(-rx * 0.42, -0.92, 0);
    needle.rotation.x = Math.PI;

    armGroup.add(upperArm, wrist, needle);
    lampMount.add(armGroup);
    robotArms.push(armGroup);
  });

  root.add(lampMount);

  // 7. Bedside Vital Signs Pedestal Monitor
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(-1.35, 0, -0.55);
  monitorGroup.rotation.y = 0.45;

  const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 10)), mats.darkAlloy);
  stand.position.y = 0.725;
  const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.48, 0.08)), mats.darkAlloy);
  housing.position.y = 1.55;

  const monitorCanvas = document.createElement('canvas');
  monitorCanvas.width = 512;
  monitorCanvas.height = 256;
  const monitorTexture = new THREE.CanvasTexture(monitorCanvas);
  monitorTexture.colorSpace = THREE.SRGBColorSpace;
  disposableTexs.push(monitorTexture);

  const monitorScreenMat = new THREE.MeshBasicMaterial({ map: monitorTexture });
  disposableMats.push(monitorScreenMat);

  const screenPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.64, 0.36)), monitorScreenMat);
  screenPlane.position.set(0, 1.55, 0.045);

  monitorGroup.add(stand, housing, screenPlane);
  root.add(monitorGroup);

  // 8. Mentor Confrontation Actor (hidden until MENTOR_CONFRONTATION in corridor)
  const mentorActor = new THREE.Group();
  mentorActor.position.set(11.66, 0, -0.38);
  mentorActor.rotation.y = 0.18;
  mentorActor.visible = false;

  const mCoat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 1.38, 12)), mats.darkAlloy);
  mCoat.position.y = 0.72;
  const mLapel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.52, 0.08)), mats.steel);
  mLapel.position.set(0, 1.12, 0.18);
  const mBadgeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  disposableMats.push(mBadgeMat);
  const mBadge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.11, 0.02)), mBadgeMat);
  mBadge.position.set(-0.11, 1.22, 0.22);

  // Sculpted head & recognizable facial features for close-up corridor reveal
  const mHeadGroup = new THREE.Group();
  mHeadGroup.position.set(0, 1.58, 0);

  const mHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 16, 14)), mats.skin);
  const mHairMat = new THREE.MeshStandardMaterial({ color: 0x2a313c, roughness: 0.78 });
  const mEyeMat = new THREE.MeshStandardMaterial({ color: 0x0b1118, roughness: 0.25 });
  const mDetailMat = new THREE.MeshStandardMaterial({ color: 0x7a5c4e, roughness: 0.7 });
  disposableMats.push(mHairMat, mEyeMat, mDetailMat);

  const mHair = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    mHairMat,
  );
  mHair.rotation.x = -0.22;

  const mBrow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.135, 0.022, 0.04)), mHairMat);
  mBrow.position.set(0, 0.036, 0.128);

  const mEyeL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.015, 8, 8)), mEyeMat);
  mEyeL.position.set(-0.044, 0.014, 0.132);
  const mEyeR = mEyeL.clone();
  mEyeR.position.x = 0.044;

  const mNose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.052, 0.035)), mDetailMat);
  mNose.position.set(0, -0.012, 0.138);

  const mMouth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.012, 0.02)), mDetailMat);
  mMouth.position.set(0, -0.062, 0.132);

  mHeadGroup.add(mHead, mHair, mBrow, mEyeL, mEyeR, mNose, mMouth);

  // Arms hanging naturally; right hand holds the hypo-injector low at his side
  const mLeftArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.056, 0.44, 4, 8)), mats.darkAlloy);
  mLeftArm.position.set(0.28, 0.9, 0.02);
  mLeftArm.rotation.z = -0.08;

  const mArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.056, 0.44, 4, 8)), mats.darkAlloy);
  mArm.position.set(-0.29, 0.9, 0.05);
  mArm.rotation.set(-0.14, 0, -0.06);

  const hypoBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 10)), mats.steel);
  hypoBody.position.set(-0.31, 0.62, 0.14);
  hypoBody.rotation.set(Math.PI / 2 - 0.18, 0, 0);
  const vialMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  disposableMats.push(vialMat);
  const hypoVial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 8)), vialMat);
  hypoVial.position.set(-0.31, 0.62, 0.14);
  hypoVial.rotation.set(Math.PI / 2 - 0.18, 0, 0);

  mentorActor.add(mCoat, mLapel, mBadge, mHeadGroup, mLeftArm, mArm, hypoBody, hypoVial);
  root.add(mentorActor);

  // 9. Active Surgical Instrument Prop hovering near active target
  const activeInstrument = new THREE.Group();
  const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.012, 0.18, 10)), mats.steel);
  handle.rotation.z = 0.35;
  handle.position.y = 0.1;
  const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.008, 0.055, 8)), mats.lampEmissive);
  tip.rotation.z = 0.35 + Math.PI;
  tip.position.set(-0.032, 0.01, 0);
  activeInstrument.add(handle, tip);
  activeInstrument.visible = false;
  root.add(activeInstrument);

  // 10. Pre-Exam Sterile Corridor & Dr. Hale (x = 12, separated from theater)
  const hallwayGroup = new THREE.Group();
  hallwayGroup.position.set(12, 0, 0);

  const hFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 10)), mats.floor);
  hFloor.rotation.x = -Math.PI / 2;
  hFloor.receiveShadow = true;

  const hCeiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 10)), mats.bulkhead);
  hCeiling.rotation.x = Math.PI / 2;
  hCeiling.position.y = 3.0;

  const hLeftWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10, 3.0)), mats.bulkhead);
  hLeftWall.rotation.y = Math.PI / 2;
  hLeftWall.position.set(-1.55, 1.5, 0);

  const hRightWall = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10, 3.0)), mats.bulkhead);
  hRightWall.rotation.y = -Math.PI / 2;
  hRightWall.position.set(1.55, 1.5, 0);

  // Corridor ceiling light strips & structural ribs
  for (let hz = -3; hz <= 3; hz += 1.5) {
    const strip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 0.14)), mats.lampEmissive);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(0, 2.98, hz);

    const ribL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 3.0, 0.18)), mats.darkAlloy);
    ribL.position.set(-1.48, 1.5, hz);
    const ribR = ribL.clone();
    ribR.position.x = 1.48;
    hallwayGroup.add(strip, ribL, ribR);
  }

  // Operating Bay Airlock Hatch at far end (z = -2.25) with bright OR glow behind it
  const hallwayAirlockGroup = new THREE.Group();

  const airlockDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 2.45, 0.14)), mats.steel);
  airlockDoor.position.set(0, 1.225, -2.25);

  const doorGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  disposableMats.push(doorGlowMat);
  const doorWindow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.8, 0.42)), doorGlowMat);
  doorWindow.position.set(0, 1.65, -2.17);

  const doorSeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 2.4, 0.16)), mats.darkAlloy);
  doorSeam.position.set(0, 1.2, -2.24);

  hallwayAirlockGroup.add(airlockDoor, doorWindow, doorSeam);

  // Frame walls around doorway & illuminated sterile OR interior visible when door slides open
  const thresholdGlowMat = new THREE.MeshBasicMaterial({ color: 0xd9f5ff });
  disposableMats.push(thresholdGlowMat);
  const thresholdBackdrop = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.1, 2.45)), thresholdGlowMat);
  thresholdBackdrop.position.set(0, 1.225, -2.42);

  const leftFrameWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 3.0, 0.2)), mats.darkAlloy);
  leftFrameWall.position.set(-1.35, 1.5, -2.32);
  const rightFrameWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 3.0, 0.2)), mats.darkAlloy);
  rightFrameWall.position.set(1.35, 1.5, -2.32);
  const headerWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.58, 0.2)), mats.darkAlloy);
  headerWall.position.set(0, 2.71, -2.32);

  // Dr. Marcus Hale standing slightly left of center in front of the airlock facing the player (+Z)
  const hallwayHale = new THREE.Group();
  hallwayHale.position.set(-0.34, 0, -0.45);

  const hhCoat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 1.38, 12)), mats.darkAlloy);
  hhCoat.position.y = 0.72;
  const hhLapel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.52, 0.08)), mats.steel);
  hhLapel.position.set(0, 1.12, 0.18);
  const hhHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 14, 12)), mats.skin);
  hhHead.position.y = 1.58;

  // Fleet Examiner badge clipped on left chest
  const badgeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  disposableMats.push(badgeMat);
  const hhBadge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.11, 0.02)), badgeMat);
  hhBadge.position.set(-0.11, 1.22, 0.22);

  const hhLeftArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.44, 4, 8)), mats.darkAlloy);
  hhLeftArm.position.set(-0.26, 0.96, 0.02);
  hhLeftArm.rotation.z = 0.1;

  // Articulated right shoulder pivot so Hale can reach for his badge and lower his arm
  const hhRightShoulder = new THREE.Group();
  hhRightShoulder.position.set(0.26, 1.18, 0.02);
  const hhRightArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.44, 4, 8)), mats.darkAlloy);
  hhRightArm.position.set(0, -0.22, 0);
  hhRightArm.rotation.z = -0.08;
  hhRightShoulder.add(hhRightArm);

  // Wall-mounted Fleet Exam Terminal on right corridor wall (z = 0.68)
  const corridorTerminalCanvas = document.createElement('canvas');
  corridorTerminalCanvas.width = 512;
  corridorTerminalCanvas.height = 256;
  const corridorTerminalTexture = new THREE.CanvasTexture(corridorTerminalCanvas);
  corridorTerminalTexture.colorSpace = THREE.SRGBColorSpace;
  disposableTexs.push(corridorTerminalTexture);

  const corridorTerminalScreenMat = new THREE.MeshBasicMaterial({ map: corridorTerminalTexture });
  disposableMats.push(corridorTerminalScreenMat);

  const corridorTerminalGroup = new THREE.Group();
  corridorTerminalGroup.position.set(1.5, 1.52, 0.68);
  corridorTerminalGroup.rotation.y = -Math.PI / 2;

  const ctFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.54, 0.05)), mats.darkAlloy);
  const ctScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.78, 0.44)), corridorTerminalScreenMat);
  ctScreen.position.set(0, 0, 0.028);
  corridorTerminalGroup.add(ctFrame, ctScreen);

  // Locked rear bay airlock hatch behind the player (z = 2.65)
  const rearHatch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 2.6, 0.16)), mats.steel);
  rearHatch.position.set(0, 1.3, 2.65);

  hallwayHale.add(hhCoat, hhLapel, hhHead, hhBadge, hhLeftArm, hhRightShoulder);
  hallwayGroup.add(
    hFloor,
    hCeiling,
    hLeftWall,
    hRightWall,
    thresholdBackdrop,
    hallwayAirlockGroup,
    leftFrameWall,
    rightFrameWall,
    headerWall,
    corridorTerminalGroup,
    rearHatch,
    hallwayHale,
  );
  root.add(hallwayGroup);

  return {
    root,
    heartMesh,
    hemorrhagePool,
    clampProp,
    repairSealMesh,
    wristbandGroup,
    wristbandRing,
    wristbandHitMesh,
    robotArms,
    lampMount,
    lampBeaconRing,
    lampHitMesh,
    targetBeacons,
    gallerySurgeons,
    galleryHaleHitMesh,
    mentorActor,
    hallwayGroup,
    hallwayAirlockGroup,
    hallwayHaleRig: {
      group: hallwayHale,
      rightShoulder: hhRightShoulder,
    },
    corridorTerminalCanvas,
    corridorTerminalTexture,
    monitorScreenMat,
    monitorCanvas,
    monitorTexture,
    activeInstrument,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
