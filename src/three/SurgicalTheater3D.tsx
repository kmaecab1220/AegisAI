import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GamePhase, InstrumentId, SurgeryStage, TargetNodeId } from '../data/surgeryScript';
import { createTheaterMaterials } from './theaterMaterials';
import { buildTheaterAssembly } from './theaterModels';

export type CameraPreset = 'thorax' | 'theater' | 'gallery';
export type MentorConfrontationCue = 'ENTER' | 'TERMINAL' | 'CLOSE_SCARE';

interface SurgicalTheater3DProps {
  phase: GamePhase;
  stage: SurgeryStage;
  selectedTool: InstrumentId | null;
  isFlatline: boolean;
  cameraPreset: CameraPreset;
  endingBeatIndex: number;
  hallwayDoorOpen?: boolean;
  hallwayHalePose?: 'reach' | 'lower' | 'lead';
  mentorCue?: MentorConfrontationCue;
  terminalAssigned?: boolean;
  cameraJolt?: boolean;
  wristbandConfirmed: boolean;
  lampPositioned: boolean;
  sealPlaced: boolean;
  clampApplied: boolean;
  terminalSaysStable: boolean;
  onTargetClick: (targetId: TargetNodeId) => void;
  onWristbandClick?: () => void;
  onOverheadLampClick?: () => void;
  onGalleryHaleClick?: () => void;
  onHoverTargetChange?: (label: string | null) => void;
}

// Module-scope pre-allocated math objects (zero GC in render loop)
const _raycaster = new THREE.Raycaster();
const _mouse = new THREE.Vector2();
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const SurgicalTheater3D: React.FC<SurgicalTheater3DProps> = ({
  phase,
  stage,
  selectedTool,
  isFlatline,
  cameraPreset,
  endingBeatIndex,
  hallwayDoorOpen = false,
  hallwayHalePose = 'reach',
  mentorCue = 'ENTER',
  terminalAssigned = false,
  cameraJolt = false,
  wristbandConfirmed,
  lampPositioned,
  sealPlaced,
  clampApplied,
  terminalSaysStable,
  onTargetClick,
  onWristbandClick,
  onOverheadLampClick,
  onGalleryHaleClick,
  onHoverTargetChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store reactive state in refs so WebGL scene never tears down on UI state changes
  const stateRef = useRef({
    phase,
    stage,
    selectedTool,
    isFlatline,
    cameraPreset,
    endingBeatIndex,
    hallwayDoorOpen,
    hallwayHalePose,
    mentorCue,
    terminalAssigned,
    cameraJolt,
    wristbandConfirmed,
    lampPositioned,
    sealPlaced,
    clampApplied,
    terminalSaysStable,
    onTargetClick,
    onWristbandClick,
    onOverheadLampClick,
    onGalleryHaleClick,
    onHoverTargetChange,
    hoveredTarget: null as string | null,
    cameraTransitionActive: true,
    mentorNeedsReset: true,
    prevMentorCue: mentorCue,
    closeScareElapsed: 0,
    joltImpulse: 0,
    prevCameraJolt: cameraJolt,
    drawnTerminalAssigned: null as boolean | null,
    strikeAnim: 0,
  });

  useEffect(() => {
    const prevPreset = stateRef.current.cameraPreset;
    const prevPhase = stateRef.current.phase;
    const prevCue = stateRef.current.prevMentorCue;
    const prevJolt = stateRef.current.prevCameraJolt;

    stateRef.current.phase = phase;
    stateRef.current.stage = stage;
    stateRef.current.selectedTool = selectedTool;
    stateRef.current.isFlatline = isFlatline;
    stateRef.current.cameraPreset = cameraPreset;
    stateRef.current.endingBeatIndex = endingBeatIndex;
    stateRef.current.hallwayDoorOpen = hallwayDoorOpen;
    stateRef.current.hallwayHalePose = hallwayHalePose;
    stateRef.current.mentorCue = mentorCue;
    stateRef.current.terminalAssigned = terminalAssigned;
    stateRef.current.cameraJolt = cameraJolt;
    stateRef.current.wristbandConfirmed = wristbandConfirmed;
    stateRef.current.lampPositioned = lampPositioned;
    stateRef.current.sealPlaced = sealPlaced;
    stateRef.current.clampApplied = clampApplied;
    stateRef.current.terminalSaysStable = terminalSaysStable;
    stateRef.current.onTargetClick = onTargetClick;
    stateRef.current.onWristbandClick = onWristbandClick;
    stateRef.current.onOverheadLampClick = onOverheadLampClick;
    stateRef.current.onGalleryHaleClick = onGalleryHaleClick;
    stateRef.current.onHoverTargetChange = onHoverTargetChange;

    if (prevPreset !== cameraPreset || prevPhase !== phase) {
      stateRef.current.cameraTransitionActive = true;
    }
    if (prevPhase !== phase && phase === 'MENTOR_CONFRONTATION') {
      stateRef.current.mentorNeedsReset = true;
      stateRef.current.closeScareElapsed = 0;
      stateRef.current.joltImpulse = 0;
    }
    if (prevCue !== mentorCue && mentorCue === 'CLOSE_SCARE') {
      stateRef.current.closeScareElapsed = 0;
    }
    if (!prevJolt && cameraJolt) {
      stateRef.current.joltImpulse = 1.0;
    }
    stateRef.current.prevMentorCue = mentorCue;
    stateRef.current.prevCameraJolt = cameraJolt;
  }, [
    phase,
    stage,
    selectedTool,
    isFlatline,
    cameraPreset,
    endingBeatIndex,
    hallwayDoorOpen,
    hallwayHalePose,
    mentorCue,
    terminalAssigned,
    cameraJolt,
    wristbandConfirmed,
    lampPositioned,
    sealPlaced,
    clampApplied,
    terminalSaysStable,
    onTargetClick,
    onWristbandClick,
    onOverheadLampClick,
    onGalleryHaleClick,
    onHoverTargetChange,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070a0f);
    scene.fog = new THREE.FogExp2(0x070a0f, 0.068);

    const camera = new THREE.PerspectiveCamera(49, width / height, 0.08, 45);
    camera.position.set(1.45, 2.25, 1.35);

    // Studio environment reflection for brushed steel, surgical tools, and glass
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Studio + Surgical Theater Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x88b4d8, 0x161215, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.85);
    keyLight.position.set(2.2, 4.4, 2.4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const surgicalSpot = new THREE.SpotLight(0xd9f5ff, 9.5, 9, Math.PI / 5, 0.55, 1.6);
    surgicalSpot.position.set(-0.55, 3.15, -0.2);
    surgicalSpot.target.position.set(0, 1.1, -0.22);
    scene.add(surgicalSpot.target);
    scene.add(surgicalSpot);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-2.5, 2.8, -3.5);
    scene.add(rimLight);

    const hallwayLight = new THREE.PointLight(0xdbeafe, 6.5, 9, 1.6);
    hallwayLight.position.set(12, 2.55, 0.75);
    scene.add(hallwayLight);

    // Build Procedural Theater & Patient Assembly
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const materials = createTheaterMaterials(maxAniso, isSoftwareGl);
    const theater = buildTheaterAssembly(materials);
    scene.add(theater.root);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.15, -0.22);
    controls.minDistance = 0.75;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI * 0.68;

    controls.addEventListener('start', () => {
      stateRef.current.cameraTransitionActive = false;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting restricted to layer 1 (target beacons + wristband + overhead lamp + gallery Hale)
    _raycaster.layers.set(1);
    const hitMeshes = [
      ...theater.targetBeacons.map((b) => b.hitMesh),
      theater.wristbandHitMesh,
      theater.lampHitMesh,
      theater.galleryHaleHitMesh,
    ];

    const isInteractiveHit = (obj: THREE.Object3D): boolean => {
      const cur = stateRef.current;
      if (obj.userData.galleryHale === true) return true;
      if (obj.userData.wristband === true) {
        return cur.stage.index === 0 && !cur.wristbandConfirmed;
      }
      if (obj.userData.overheadLamp === true) {
        return cur.stage.index === 1 && !cur.lampPositioned;
      }
      if (obj.userData.targetId) {
        return cur.stage.index === 2 || cur.stage.index >= 6;
      }
      return false;
    };

    let lastHoverCheck = 0;
    const updateMouseNDC = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      if (stateRef.current.phase !== 'SURGERY' || stateRef.current.isFlatline) {
        if (stateRef.current.hoveredTarget) {
          stateRef.current.hoveredTarget = null;
          renderer.domElement.style.cursor = 'default';
          stateRef.current.onHoverTargetChange?.(null);
        }
        return;
      }

      updateMouseNDC(e.clientX, e.clientY);
      _raycaster.setFromCamera(_mouse, camera);
      const activeHit = _raycaster
        .intersectObjects(hitMeshes, false)
        .find((h) => isInteractiveHit(h.object));

      if (activeHit) {
        const hitObj = activeHit.object;
        if (hitObj.userData.galleryHale === true) {
          if (stateRef.current.hoveredTarget !== 'gallery_hale') {
            stateRef.current.hoveredTarget = 'gallery_hale';
            stateRef.current.onHoverTargetChange?.(
              'Dr. Marcus Hale (Gallery) · Click to speak',
            );
          }
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        if (hitObj.userData.wristband === true) {
          if (stateRef.current.hoveredTarget !== 'wristband') {
            stateRef.current.hoveredTarget = 'wristband';
            stateRef.current.onHoverTargetChange?.(
              'Patient ID Wristband · Click to confirm',
            );
          }
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        if (hitObj.userData.overheadLamp === true) {
          if (stateRef.current.hoveredTarget !== 'overhead_lamp') {
            stateRef.current.hoveredTarget = 'overhead_lamp';
            stateRef.current.onHoverTargetChange?.(
              'Overhead Surgical Light · Click to position',
            );
          }
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
        const hitId = hitObj.userData.targetId as TargetNodeId;
        const hitLabel = hitObj.userData.label as string;
        if (stateRef.current.hoveredTarget !== hitId) {
          stateRef.current.hoveredTarget = hitId;
          stateRef.current.onHoverTargetChange?.(hitLabel);
        }
        renderer.domElement.style.cursor = stateRef.current.selectedTool ? 'crosshair' : 'pointer';
      } else if (stateRef.current.hoveredTarget !== null) {
        stateRef.current.hoveredTarget = null;
        stateRef.current.onHoverTargetChange?.(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (stateRef.current.phase !== 'SURGERY' || stateRef.current.isFlatline) return;
      updateMouseNDC(e.clientX, e.clientY);
      _raycaster.setFromCamera(_mouse, camera);
      const activeHit = _raycaster
        .intersectObjects(hitMeshes, false)
        .find((h) => isInteractiveHit(h.object));
      if (activeHit) {
        const hitObj = activeHit.object;
        if (hitObj.userData.galleryHale === true) {
          stateRef.current.onGalleryHaleClick?.();
          return;
        }
        if (hitObj.userData.wristband === true) {
          stateRef.current.onWristbandClick?.();
          return;
        }
        if (hitObj.userData.overheadLamp === true) {
          stateRef.current.onOverheadLampClick?.();
          return;
        }
        const targetId = hitObj.userData.targetId as TargetNodeId;
        stateRef.current.strikeAnim = 1;
        stateRef.current.onTargetClick(targetId);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Update procedural bedside 3D ECG monitor canvas texture
    let lastScreenRedraw = 0;
    const redrawMonitorTexture = (
      elapsed: number,
      st: SurgeryStage,
      flat: boolean,
      forceStable: boolean,
    ) => {
      const ctx = theater.monitorCanvas.getContext('2d');
      if (!ctx) return;

      const shownBpm = forceStable ? 72 : st.bpm;
      const shownSpo2 = forceStable ? 99 : st.spo2;
      const shownBp = forceStable ? '120/78' : st.bp;
      const traceColor = flat ? '#e11d48' : !forceStable && st.isSabotage ? '#f43f5e' : '#22d3ee';

      ctx.fillStyle = '#060c14';
      ctx.fillRect(0, 0, 512, 256);

      ctx.strokeStyle = traceColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const mid = 152;
      for (let px = 0; px < 512; px += 4) {
        let py = mid;
        if (!flat) {
          const cycle = ((px / 140) + elapsed * (shownBpm / 60)) % 1;
          if (cycle > 0.35 && cycle < 0.42) py = mid - 54;
          else if (cycle >= 0.42 && cycle < 0.48) py = mid + 24;
          else if (cycle > 0.6 && cycle < 0.72) py = mid - 14;
        }
        if (px === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.fillStyle = flat ? '#f43f5e' : '#e2e8f0';
      ctx.font = 'bold 46px monospace';
      ctx.fillText(flat ? '00 BPM' : `${shownBpm} BPM`, 24, 62);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '24px monospace';
      ctx.fillText(flat ? 'SpO2 0%' : `SpO2 ${shownSpo2}%   ${shownBp}`, 24, 224);

      theater.monitorTexture.needsUpdate = true;
    };

    const redrawCorridorTerminal = (assigned: boolean) => {
      const ctx = theater.corridorTerminalCanvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#07111c';
      ctx.fillRect(0, 0, 512, 256);

      ctx.strokeStyle = assigned ? '#22d3ee' : '#1e3a5f';
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, 492, 236);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('FLEET MEDICAL TERMINAL · BAY 04', 28, 46);

      ctx.strokeStyle = '#164e63';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(28, 62);
      ctx.lineTo(484, 62);
      ctx.stroke();

      if (assigned) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 31px monospace';
        ctx.fillText('REMEDIAL ASSESSMENT', 28, 128);
        ctx.fillStyle = '#22d3ee';
        ctx.font = 'bold 34px monospace';
        ctx.fillText('READY', 28, 170);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '18px monospace';
        ctx.fillText('AEGIS SCHEDULER · CONFIRM CANDIDATE NAME', 28, 218);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 26px monospace';
        ctx.fillText('AIRLOCK STATUS: SEALED', 28, 140);
        ctx.font = '18px monospace';
        ctx.fillText('STANDING BY', 28, 185);
      }

      theater.corridorTerminalTexture.needsUpdate = true;
    };
    redrawCorridorTerminal(false);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const syncState = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (syncState === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const cur = stateRef.current;

      // 1. Live Beating 3D Heart + Bleeding Pool + Clamp Visibility
      if (cur.isFlatline || cur.phase === 'GALLERY_APPLAUSE' || cur.phase === 'MENTOR_CONFRONTATION') {
        theater.heartMesh.scale.setScalar(0.95);
      } else {
        const freq = (cur.stage.bpm / 60) * Math.PI * 2;
        const beat = Math.pow(Math.max(0, Math.sin(elapsed * freq)), 6);
        const s = 1 + beat * 0.14;
        theater.heartMesh.scale.set(s, s, s);
      }

      // Visual repair seal, arterial clamp & wristband/lamp highlights
      theater.clampProp.visible = cur.clampApplied;
      theater.repairSealMesh.visible = cur.sealPlaced;

      const showWristbandBeacon =
        cur.phase === 'SURGERY' && !cur.isFlatline && cur.stage.index === 0 && !cur.wristbandConfirmed;
      theater.wristbandRing.visible = showWristbandBeacon;
      if (showWristbandBeacon) {
        theater.wristbandRing.scale.setScalar(1 + Math.sin(elapsed * 4.5) * 0.14);
      }

      const showLampBeacon =
        cur.phase === 'SURGERY' && !cur.isFlatline && cur.stage.index === 1 && !cur.lampPositioned;
      theater.lampBeaconRing.visible = showLampBeacon;
      if (showLampBeacon) {
        theater.lampBeaconRing.scale.setScalar(1 + Math.sin(elapsed * 4.2) * 0.06);
      }

      const lightCentered = cur.phase !== 'SURGERY' || cur.lampPositioned;
      const targetLampX = lightCentered ? 0 : -0.55;
      const targetLampRotZ = lightCentered ? 0 : -0.22;
      theater.lampMount.position.x = THREE.MathUtils.damp(
        theater.lampMount.position.x,
        targetLampX,
        5.5,
        delta,
      );
      theater.lampMount.rotation.z = THREE.MathUtils.damp(
        theater.lampMount.rotation.z,
        targetLampRotZ,
        5.5,
        delta,
      );
      surgicalSpot.position.x = theater.lampMount.position.x;
      surgicalSpot.intensity = THREE.MathUtils.damp(
        surgicalSpot.intensity,
        lightCentered ? 9.5 : 3.4,
        5.5,
        delta,
      );

      // Hemorrhage pool expansion
      const bleedScale =
        cur.stage.bleedLevel === 0
          ? 0.01
          : cur.stage.bleedLevel === 1
            ? 0.48
            : cur.stage.bleedLevel === 2
              ? 0.85
              : 1.18;
      theater.hemorrhagePool.visible = cur.stage.bleedLevel > 0;
      const curBleed = theater.hemorrhagePool.scale.x;
      const nextBleed = THREE.MathUtils.damp(curBleed, bleedScale, 2.5, delta);
      theater.hemorrhagePool.scale.set(nextBleed, 1, nextBleed);

      // 2. Shift Rim/Surgical Light Mood During Sabotage & Flatline
      const targetRimColor = cur.stage.isSabotage || cur.isFlatline ? 0xe11d48 : 0x38bdf8;
      rimLight.color.lerp(new THREE.Color(targetRimColor), 1 - Math.exp(-3 * delta));
      const targetFogColor = cur.phase === 'ENDING_STERILE_ROOM' ? 0x161d26 : 0x070a0f;
      (scene.background as THREE.Color).lerp(new THREE.Color(targetFogColor), 1 - Math.exp(-3 * delta));
      (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);

      // 3. Target Beacon Highlights (active during Step 3 repair placement and Steps 7-11 post-override interventions)
      const beaconsActive =
        cur.phase === 'SURGERY' &&
        !cur.isFlatline &&
        (cur.stage.index === 2 || cur.stage.index >= 6);
      theater.targetBeacons.forEach((b) => {
        b.group.visible = beaconsActive;
        if (!beaconsActive) return;

        const isHovered = cur.hoveredTarget === b.id;
        const isDirectiveTarget =
          cur.selectedTool === cur.stage.requiredTool && cur.stage.requiredTarget === b.id;

        const targetColor = isDirectiveTarget
          ? cur.stage.isSabotage
            ? 0xf43f5e
            : 0x22d3ee
          : isHovered
            ? 0xfbbf24
            : 0x64748b;

        b.ringMat.color.setHex(targetColor);
        b.ringMat.opacity = isHovered || isDirectiveTarget ? 0.95 : 0.45;
        const pulse = isDirectiveTarget ? 1.15 + Math.sin(elapsed * 5) * 0.14 : isHovered ? 1.2 : 1.0;
        b.group.scale.setScalar(pulse);
      });

      // 4. Active Surgical Instrument Hover & Strike Animation
      if (beaconsActive && cur.selectedTool) {
        theater.activeInstrument.visible = true;
        const hoveredBeacon = theater.targetBeacons.find(
          (b) => b.id === (cur.hoveredTarget ?? cur.stage.requiredTarget),
        );
        if (hoveredBeacon) {
          const strikeDrop = cur.strikeAnim * 0.08;
          cur.strikeAnim = THREE.MathUtils.damp(cur.strikeAnim, 0, 10, delta);
          theater.activeInstrument.position.set(
            THREE.MathUtils.damp(theater.activeInstrument.position.x, hoveredBeacon.group.position.x + 0.04, 12, delta),
            THREE.MathUtils.damp(
              theater.activeInstrument.position.y,
              hoveredBeacon.group.position.y + 0.14 - strikeDrop + Math.sin(elapsed * 3) * 0.01,
              12,
              delta,
            ),
            THREE.MathUtils.damp(theater.activeInstrument.position.z, hoveredBeacon.group.position.z + 0.02, 12, delta),
          );
        }
      } else {
        theater.activeInstrument.visible = false;
      }

      // 5. Gallery Surgeons Applause Animation
      const isApplauding = cur.phase === 'GALLERY_APPLAUSE';
      theater.gallerySurgeons.forEach((s, idx) => {
        if (isApplauding) {
          const clap = Math.sin(elapsed * 9 + idx * 0.4) * 0.28;
          s.leftArm.rotation.z = -0.35 + clap;
          s.rightArm.rotation.z = 0.35 - clap;
          s.group.position.y = THREE.MathUtils.damp(s.group.position.y, -0.78, 3, delta);
        } else {
          s.leftArm.rotation.z = -0.2;
          s.rightArm.rotation.z = 0.2;
          s.group.position.y = -0.85;
        }
      });

      // 6. Mentor Actor & Hallway Visibility / Choreography
      const inCorridor =
        cur.phase === 'HALLWAY_CUTSCENE' || cur.phase === 'MENTOR_CONFRONTATION';
      theater.hallwayGroup.visible = inCorridor;
      hallwayLight.visible = inCorridor;
      theater.hallwayHaleRig.group.visible = cur.phase === 'HALLWAY_CUTSCENE';
      theater.mentorActor.visible = cur.phase === 'MENTOR_CONFRONTATION';

      if (cur.drawnTerminalAssigned !== cur.terminalAssigned) {
        cur.drawnTerminalAssigned = cur.terminalAssigned;
        redrawCorridorTerminal(cur.terminalAssigned);
      }

      if (cur.phase !== 'SURGERY' && renderer.domElement.style.cursor !== 'default') {
        renderer.domElement.style.cursor = 'default';
      }

      if (theater.mentorActor.visible) {
        if (cur.mentorNeedsReset) {
          theater.mentorActor.position.set(11.66, 0, -0.98);
          theater.mentorActor.rotation.y = 0.16;
          cur.mentorNeedsReset = false;
        }

        if (cur.mentorCue === 'CLOSE_SCARE') {
          // One crisp movement into frame from the left edge, filling most of the view
          cur.closeScareElapsed += delta;
          const t = Math.min(1, cur.closeScareElapsed / 0.055);
          const eased = 1 - Math.pow(1 - t, 3);
          const z = THREE.MathUtils.lerp(0.46, 0.70, eased);
          const rotY = THREE.MathUtils.lerp(-Math.PI / 2 + 0.24, -Math.PI / 2, eased);
          theater.mentorActor.position.set(12.64, -0.04, z);
          theater.mentorActor.rotation.y = rotY;
        } else if (cur.mentorCue === 'TERMINAL') {
          // Off the left edge of the terminal camera while player reads and confirms
          theater.mentorActor.position.set(12.64, -0.04, 0.14);
          theater.mentorActor.rotation.y = -Math.PI / 2 + 0.24;
        } else {
          // Steps into view down the corridor holding injector low at his side
          theater.mentorActor.position.x = THREE.MathUtils.damp(
            theater.mentorActor.position.x,
            11.66,
            4.5,
            delta,
          );
          theater.mentorActor.position.y = Math.sin(elapsed * 1.4) * 0.005;
          theater.mentorActor.position.z = THREE.MathUtils.damp(
            theater.mentorActor.position.z,
            -0.36,
            3.2,
            delta,
          );
          theater.mentorActor.rotation.y = THREE.MathUtils.damp(
            theater.mentorActor.rotation.y,
            0.18,
            4.5,
            delta,
          );
        }
      } else {
        theater.mentorActor.position.set(11.66, 0, -0.98);
        theater.mentorActor.rotation.y = 0.16;
      }

      if (cur.phase === 'HALLWAY_CUTSCENE') {
        const doorTargetX = cur.hallwayDoorOpen ? -1.85 : 0;
        theater.hallwayAirlockGroup.position.x = THREE.MathUtils.damp(
          theater.hallwayAirlockGroup.position.x,
          doorTargetX,
          2.1,
          delta,
        );

        const isReaching = cur.hallwayHalePose === 'reach' && !cur.hallwayDoorOpen;
        const targetShoulderX = isReaching ? -0.82 : 0;
        const targetShoulderZ = isReaching ? 0.42 : 0;
        theater.hallwayHaleRig.rightShoulder.rotation.x = THREE.MathUtils.damp(
          theater.hallwayHaleRig.rightShoulder.rotation.x,
          targetShoulderX,
          5.0,
          delta,
        );
        theater.hallwayHaleRig.rightShoulder.rotation.z = THREE.MathUtils.damp(
          theater.hallwayHaleRig.rightShoulder.rotation.z,
          targetShoulderZ,
          5.0,
          delta,
        );

        const isLeading = cur.hallwayHalePose === 'lead' || cur.hallwayDoorOpen;
        const haleTargetX = isLeading ? 0.14 : -0.34;
        const haleTargetZ = isLeading ? -1.65 : -0.45;
        const haleTargetRotY = isLeading ? -2.65 : 0.22;
        theater.hallwayHaleRig.group.position.x = THREE.MathUtils.damp(
          theater.hallwayHaleRig.group.position.x,
          haleTargetX,
          2.2,
          delta,
        );
        theater.hallwayHaleRig.group.position.z = THREE.MathUtils.damp(
          theater.hallwayHaleRig.group.position.z,
          haleTargetZ,
          2.0,
          delta,
        );
        theater.hallwayHaleRig.group.rotation.y = THREE.MathUtils.damp(
          theater.hallwayHaleRig.group.rotation.y,
          haleTargetRotY,
          2.4,
          delta,
        );
      } else {
        theater.hallwayAirlockGroup.position.x = 0;
        theater.hallwayHaleRig.group.position.set(-0.34, 0, -0.45);
        theater.hallwayHaleRig.group.rotation.y = 0.22;
        theater.hallwayHaleRig.rightShoulder.rotation.set(0, 0, 0);
      }

      // 7. Robotic Surgical Arms Descending in Ending POV
      const descendTarget =
        cur.phase === 'ENDING_STERILE_ROOM'
          ? -0.25 - cur.endingBeatIndex * 0.45
          : -0.25;
      theater.robotArms.forEach((arm, idx) => {
        arm.position.y = THREE.MathUtils.damp(arm.position.y, descendTarget, 2.2, delta);
        arm.rotation.z = Math.sin(elapsed * 0.8 + idx) * 0.04;
      });

      // 8. Smooth Camera Choreography Across Game Phases & Presets
      if (cur.phase === 'TITLE_MENU') {
        controls.enabled = false;
        const angle = elapsed * 0.14;
        camera.position.set(Math.sin(angle) * 2.75, 2.15, Math.cos(angle) * 2.75);
        camera.lookAt(0, 1.35, -0.4);
      } else if (cur.phase === 'HALLWAY_CUTSCENE') {
        controls.enabled = false;
        // First-person POV framing Dr. Hale cleanly in the upper-left/center above the bottom dialogue bar
        const desiredCamZ = cur.hallwayDoorOpen ? 0.55 : 1.68;
        const desiredCamX = cur.hallwayDoorOpen
          ? 12.02
          : 12.14 + Math.sin(elapsed * 0.65) * 0.01;
        const desiredCamY = 1.65 + Math.sin(elapsed * 1.2) * 0.006;

        if (cur.cameraTransitionActive) {
          camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
          controls.target.set(11.88, 1.24, -0.55);
          cur.cameraTransitionActive = false;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 1.8, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamY, 3.0, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 1.4, delta);
          _desiredTarget.set(
            cur.hallwayDoorOpen ? 11.95 : 11.88,
            cur.hallwayDoorOpen ? 1.32 : 1.24,
            cur.hallwayDoorOpen ? -1.85 : -0.55,
          );
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 2.0, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 2.0, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 2.0, delta);
        }
        camera.lookAt(controls.target);
      } else if (cur.phase === 'GALLERY_APPLAUSE') {
        controls.enabled = false;
        _desiredCamPos.set(0, 1.55, 1.2);
        _desiredTarget.set(0, 2.75, -5.5);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 3.2, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 3.2, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 3.2, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 3.2, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 3.2, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 3.2, delta);
        camera.lookAt(controls.target);
      } else if (cur.phase === 'MENTOR_CONFRONTATION') {
        controls.enabled = false;
        // Keep corridor lighting steady
        hallwayLight.intensity = 6.5;

        if (cur.mentorCue === 'TERMINAL') {
          // Smooth pan right toward the wall terminal, taking Hale out of frame
          _desiredCamPos.set(12.2, 1.54, 0.72);
          _desiredTarget.set(13.5, 1.52, 0.68);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 4.4, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 4.4, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 4.4, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 4.8, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 4.8, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 4.8, delta);
        } else if (cur.mentorCue === 'CLOSE_SCARE') {
          // Lock framing on foreground Hale with one sharp camera jolt
          cur.joltImpulse = THREE.MathUtils.damp(cur.joltImpulse, 0, 20, delta);
          const joltY = cur.joltImpulse * 0.038;
          const joltZ = -cur.joltImpulse * 0.022;
          camera.position.set(12.2, 1.54 + joltY, 0.72 + joltZ);
          controls.target.set(13.5, 1.52 + joltY * 0.65, 0.68);
        } else {
          // 'ENTER': First-person corridor view facing Hale with injector low at his side
          const desiredCamX = 12.14 + Math.sin(elapsed * 0.65) * 0.008;
          const desiredCamY = 1.62 + Math.sin(elapsed * 1.1) * 0.005;
          const desiredCamZ = 1.56;
          if (cur.cameraTransitionActive) {
            camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
            controls.target.set(11.88, 1.32, -0.45);
            cur.cameraTransitionActive = false;
          } else {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamX, 3.5, delta);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamY, 3.5, delta);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamZ, 3.5, delta);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, 11.88, 3.5, delta);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, 1.32, 3.5, delta);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, -0.45, 3.5, delta);
          }
        }
        camera.lookAt(controls.target);
      } else if (cur.phase === 'ENDING_STERILE_ROOM') {
        controls.enabled = false;
        // First-person POV from table height looking up at the 3-petal overhead surgical light
        camera.position.set(0, 1.12, -0.78);
        const lookZ = -0.22 + Math.sin(elapsed * 0.6) * 0.025;
        camera.lookAt(Math.sin(elapsed * 0.45) * 0.02, 3.22, lookZ);
      } else {
        // Active SURGERY phase
        controls.enabled = true;
        if (cur.cameraTransitionActive) {
          if (cur.cameraPreset === 'thorax') {
            // Frames the patient chest & wristband below while keeping gallery Dr. Hale visible above
            _desiredCamPos.set(1.18, 1.72, 1.48);
            _desiredTarget.set(0.0, 1.38, -0.85);
          } else if (cur.cameraPreset === 'theater') {
            _desiredCamPos.set(2.35, 2.15, 2.05);
            _desiredTarget.set(0, 1.55, -0.9);
          } else {
            // gallery look-up
            _desiredCamPos.set(0.25, 1.85, 0.35);
            _desiredTarget.set(0.12, 2.75, -5.5);
          }

          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 5, delta);

          if (camera.position.distanceTo(_desiredCamPos) < 0.02) {
            cur.cameraTransitionActive = false;
          }
        }
        controls.update();
      }

      // Redraw bedside 3D ECG monitor ~10fps
      if (elapsed - lastScreenRedraw > 0.1) {
        lastScreenRedraw = elapsed;
        redrawMonitorTexture(elapsed, cur.stage, cur.isFlatline, cur.terminalSaysStable);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      theater.dispose();
      materials.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-[#070A0F]">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#070A0F] text-slate-300 text-sm font-mono p-6 text-center">
          3D WebGL context was suspended by the browser. Restoring operating theater view...
        </div>
      )}
    </div>
  );
};
