// ============================================================
// DANIAL 3D AI Office — Karakter agen humanoid low-poly
// ============================================================
import * as THREE from 'three';
import { STATUS_COLORS } from './config.js';

const SIT_OFFSET = -0.2;
const WALK_SPEED = 3.6;

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class AgentActor {
  constructor(config, monitorSurface, places) {
    this.id = config.id;
    this.monitor = monitorSurface || null;
    this.places = {
      desk: { pos: places.desk.pos.clone(), yaw: places.desk.yaw },
      meeting: { pos: places.meeting.pos.clone(), yaw: places.meeting.yaw },
    };
    this.colorHex = config.color;
    this.color = new THREE.Color(config.color);
    this.status = 'idle';
    this.mode = 'desk';
    this.place = 'desk';
    this.moving = false;
    this.targetPos = null;
    this.targetYaw = places.desk.yaw;
    this.resolveMove = null;
    this.walkPhase = 0;
    this.phaseOffset = Math.random() * Math.PI * 2;

    this.group = new THREE.Group();
    this.group.userData.agentId = config.id;
    this.group.position.copy(this.places.desk.pos);
    this.group.rotation.y = places.desk.yaw;

    this.rig = new THREE.Group();
    this.group.add(this.rig);

    this._build(config);
  }

  _build(config) {
    const accentColor = config.color;
    this.mats = {
      skin: new THREE.MeshStandardMaterial({ color: config.skin || '#e8b58a', roughness: 0.72 }),
      outfit: new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.78 }),
      outfitDark: new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentColor).multiplyScalar(0.55),
        roughness: 0.85,
      }),
      accent: new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.4,
        emissive: accentColor,
        emissiveIntensity: 0.45,
      }),
      dark: new THREE.MeshStandardMaterial({ color: 0x1a2234, roughness: 0.9 }),
      hair: new THREE.MeshStandardMaterial({ color: config.hair || 0x1f2937, roughness: 0.95 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0x0a0e18, roughness: 0.8 }),
      eye: new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.35 }),
      mouth: new THREE.MeshStandardMaterial({ color: 0x8a4b3a, roughness: 0.7 }),
      frame: new THREE.MeshStandardMaterial({ color: 0x0b1020, roughness: 0.4, metalness: 0.3 }),
    };

    const add = (mesh, parent = this.rig) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Kaki
    this.legL = new THREE.Group();
    this.legL.position.set(-0.13, 0.78, 0);
    this.legR = new THREE.Group();
    this.legR.position.set(0.13, 0.78, 0);
    [this.legL, this.legR].forEach((leg) => {
      const thigh = add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.68, 0.2), this.mats.dark), leg);
      thigh.position.y = -0.34;
      const shoe = add(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.3), this.mats.shoe), leg);
      shoe.position.set(0, -0.7, 0.045);
      this.rig.add(leg);
    });

    // Panggul & torso (jaket warna peran)
    const pelvis = add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.27), this.mats.dark));
    pelvis.position.y = 0.88;

    this.torso = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.36, 6, 14), this.mats.outfit));
    this.torso.position.y = 1.2;

    const zipper = add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.46, 0.035), this.mats.accent));
    zipper.position.set(0, 1.22, 0.228);

    const belt = add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.29), this.mats.outfitDark));
    belt.position.y = 0.97;

    // Lengan
    this.armL = new THREE.Group();
    this.armL.position.set(-0.31, 1.44, 0);
    this.armR = new THREE.Group();
    this.armR.position.set(0.31, 1.44, 0);
    [[this.armL, -1], [this.armR, 1]].forEach(([arm, side]) => {
      const upper = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.34, 4, 10), this.mats.outfit), arm);
      upper.position.y = -0.23;
      const cuff = add(new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.05, 10), this.mats.outfitDark), arm);
      cuff.position.y = -0.42;
      const hand = add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), this.mats.skin), arm);
      hand.position.y = -0.5;
      arm.rotation.z = side * 0.12;
      this.rig.add(arm);
    });

    // Leher & kepala
    const neck = add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 12), this.mats.skin));
    neck.position.y = 1.62;

    this.head = new THREE.Group();
    this.head.position.y = 1.8;
    this.rig.add(this.head);

    const skull = add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 18), this.mats.skin), this.head);
    skull.position.y = 0;

    const hair = add(new THREE.Mesh(new THREE.SphereGeometry(0.235, 24, 18), this.mats.hair), this.head);
    hair.position.set(0, 0.085, -0.035);
    hair.scale.set(1, 0.86, 1);

    for (const side of [-1, 1]) {
      const eye = add(new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), this.mats.eye), this.head);
      eye.position.set(0.08 * side, 0.03, 0.2);
      const brow = add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.02), this.mats.hair), this.head);
      brow.position.set(0.08 * side, 0.097, 0.205);
      brow.rotation.z = side * -0.12;
      const ear = add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.mats.skin), this.head);
      ear.position.set(0.215 * side, 0, 0);
      ear.scale.set(0.6, 1, 0.8);
    }
    const mouth = add(new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.016, 0.02), this.mats.mouth), this.head);
    mouth.position.set(0, -0.085, 0.205);

    // Gaya rambut
    if (config.hairStyle === 'ponytail') {
      const tieBack = add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), this.mats.accent), this.head);
      tieBack.position.set(0, 0.08, -0.22);
      const tail = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.24, 4, 10), this.mats.hair), this.head);
      tail.position.set(0, -0.11, -0.27);
      tail.rotation.x = 0.35;
    } else if (config.hairStyle === 'bun') {
      const bun = add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), this.mats.hair), this.head);
      bun.position.set(0, 0.26, -0.07);
      const pin = add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.02), this.mats.accent), this.head);
      pin.position.set(0, 0.28, -0.04);
      pin.rotation.z = 0.35;
    } else {
      const fringe = add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.1), this.mats.hair), this.head);
      fringe.position.set(0.03, 0.17, 0.14);
      fringe.rotation.z = -0.1;
    }

    // Aksesori
    if (config.accessory === 'tie') {
      const tie = add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.3, 0.035), this.mats.accent));
      tie.position.set(0, 1.32, 0.242);
      const collar = add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.04), this.mats.dark));
      collar.position.set(0, 1.48, 0.215);
    }
    if (config.accessory === 'glasses') {
      for (const side of [-1, 1]) {
        const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 20), this.mats.frame), this.head);
        ring.position.set(0.08 * side, 0.03, 0.212);
      }
      const bridge = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.014), this.mats.frame), this.head);
      bridge.position.set(0, 0.035, 0.216);
      for (const side of [-1, 1]) {
        const temple = add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.2), this.mats.frame), this.head);
        temple.position.set(0.152 * side, 0.035, 0.12);
      }
    }
    if (config.accessory === 'headset') {
      const band = add(new THREE.Mesh(new THREE.TorusGeometry(0.238, 0.018, 8, 28, Math.PI), this.mats.frame), this.head);
      band.position.y = 0.02;
      for (const side of [-1, 1]) {
        const cup = add(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 14), this.mats.accent), this.head);
        cup.position.set(0.24 * side, 0.0, 0);
        cup.rotation.z = Math.PI / 2;
        const pad = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.065, 12), this.mats.frame), this.head);
        pad.position.set(0.242 * side, 0.0, 0);
        pad.rotation.z = Math.PI / 2;
      }
      const mic = add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.16), this.mats.frame), this.head);
      mic.position.set(0.17, -0.1, 0.13);
      mic.rotation.x = 0.35;
    }
    if (config.accessory === 'badge') {
      const badge = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.03), this.mats.accent));
      badge.position.set(0.12, 1.34, 0.24);
      const clip = add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.035), this.mats.frame));
      clip.position.set(0.12, 1.4, 0.235);
    }

    // Halo status di atas kepala
    this.haloMat = new THREE.MeshBasicMaterial({
      color: STATUS_COLORS.idle,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 36), this.haloMat);
    this.halo.name = 'halo';
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 2.2;
    this.rig.add(this.halo);

    this.rig.scale.setScalar(0.92);
  }

  goToPlace(placeName) {
    const dest = this.places[placeName];
    if (!dest) return Promise.resolve(false);
    this.mode = placeName === 'desk' ? 'desk' : 'meeting';
    if (!this.moving && this.place === placeName && this.group.position.distanceTo(dest.pos) < 0.15) {
      this.targetYaw = dest.yaw;
      return Promise.resolve(true);
    }
    if (this.resolveMove) {
      const prev = this.resolveMove;
      this.resolveMove = null;
      prev(false);
    }
    this.moving = true;
    this.place = placeName;
    this.targetPos = dest.pos.clone();
    this.targetYaw = dest.yaw;
    return new Promise((resolve) => {
      this.resolveMove = resolve;
    });
  }

  setStatus(status) {
    this.status = status;
  }

  applyConfig(cfg) {
    this.colorHex = cfg.color;
    this.color.set(cfg.color);
    this.mats.outfit.color.set(cfg.color);
    this.mats.outfitDark.color.set(cfg.color).multiplyScalar(0.55);
    this.mats.accent.color.set(cfg.color);
    this.mats.accent.emissive.set(cfg.color);
  }

  update(dt, time) {
    const step = Math.min(dt, 0.05);

    if (this.moving && this.targetPos) {
      const pos = this.group.position;
      const dx = this.targetPos.x - pos.x;
      const dz = this.targetPos.z - pos.z;
      const dist = Math.hypot(dx, dz);
      const move = WALK_SPEED * step;
      if (dist <= move + 0.01) {
        pos.x = this.targetPos.x;
        pos.z = this.targetPos.z;
        pos.y = 0;
        this.moving = false;
        const resolve = this.resolveMove;
        this.resolveMove = null;
        if (resolve) resolve(true);
      } else {
        const dirYaw = Math.atan2(dx, dz);
        this.group.rotation.y = lerpAngle(this.group.rotation.y, dirYaw, Math.min(1, step * 10));
        pos.x += (dx / dist) * move;
        pos.z += (dz / dist) * move;
      }
      this.walkPhase += step * 9.2;
    } else {
      this.group.rotation.y = lerpAngle(this.group.rotation.y, this.targetYaw, Math.min(1, step * 8));
    }

    const { legL, legR, armL, armR, head } = this;
    const k = Math.min(1, step * 12);
    const t = time + this.phaseOffset;
    const walking = this.moving;

    if (walking) {
      const s = Math.sin(this.walkPhase);
      legL.rotation.x = s * 0.72;
      legR.rotation.x = -s * 0.72;
      armL.rotation.x = -s * 0.58;
      armR.rotation.x = s * 0.58;
      armL.rotation.z += (-0.12 - armL.rotation.z) * k;
      armR.rotation.z += (0.12 - armR.rotation.z) * k;
      this.rig.position.y += (0.03 * Math.abs(Math.cos(this.walkPhase)) - this.rig.position.y) * k;
      this.rig.rotation.z += (0 - this.rig.rotation.z) * k;
      head.rotation.y += (0 - head.rotation.y) * k;
      head.rotation.x += (0 - head.rotation.x) * k;
    } else {
      const sitting = this.mode === 'desk';
      const sitTarget = sitting ? SIT_OFFSET : 0;
      const breathe = Math.sin(t * 1.7) * 0.012;
      const legTarget = sitting ? -1.32 : 0;
      legL.rotation.x += (legTarget - legL.rotation.x) * k;
      legR.rotation.x += (legTarget - legR.rotation.x) * k;
      this.rig.position.y += (sitTarget + breathe - this.rig.position.y) * k;

      let armLX = 0;
      let armRX = 0;
      let armLZ = -0.12;
      let armRZ = 0.12;
      let headY = 0;
      let headX = 0;
      let rigZ = 0;

      if (sitting) {
        if (this.status === 'working') {
          armLX = -1.12 + Math.sin(t * 11) * 0.1;
          armRX = -1.12 - Math.sin(t * 11) * 0.1;
          armLZ = -0.06;
          armRZ = 0.06;
          headX = 0.1 + Math.sin(t * 2.2) * 0.02;
        } else if (this.status === 'speaking') {
          armRX = -0.95 + Math.sin(t * 4.4) * 0.22;
          armLX = -0.55 + Math.sin(t * 3.2) * 0.14;
          headY = Math.sin(t * 2.2) * 0.18;
        } else {
          armLX = -0.28 + Math.sin(t * 1.4) * 0.03;
          armRX = -0.28 - Math.sin(t * 1.4) * 0.03;
        }
      } else if (this.status === 'speaking') {
        armRX = -1.38 + Math.sin(t * 4.2) * 0.24;
        armLX = -0.42 + Math.sin(t * 3.1) * 0.15;
        headY = Math.sin(t * 2.3) * 0.2;
        headX = Math.sin(t * 3.4) * 0.06;
        rigZ = Math.sin(t * 2.1) * 0.02;
      } else if (this.status === 'working') {
        armRX = -1.02 + Math.sin(t * 3.4) * 0.12;
        armLX = -0.72 + Math.sin(t * 2.7) * 0.1;
        headX = 0.1 + Math.sin(t * 2.4) * 0.04;
      } else {
        armLX = Math.sin(t * 1.2) * 0.04;
        armRX = -Math.sin(t * 1.2) * 0.04;
      }

      armL.rotation.x += (armLX - armL.rotation.x) * k;
      armR.rotation.x += (armRX - armR.rotation.x) * k;
      armL.rotation.z += (armLZ - armL.rotation.z) * k;
      armR.rotation.z += (armRZ - armR.rotation.z) * k;
      head.rotation.y += (headY - head.rotation.y) * k;
      head.rotation.x += (headX - head.rotation.x) * k;
      this.rig.rotation.z += (rigZ - this.rig.rotation.z) * k;
    }

    // Halo status
    let haloHex;
    if (walking) haloHex = STATUS_COLORS.walking;
    else if (this.status === 'working' || this.status === 'speaking') haloHex = this.colorHex;
    else if (this.status === 'done') haloHex = STATUS_COLORS.done;
    else haloHex = STATUS_COLORS.idle;

    this.haloMat.color.set(haloHex);
    const pulse = !walking && (this.status === 'working' || this.status === 'speaking');
    const scale = pulse ? 1 + Math.sin(t * 5) * 0.13 : 1;
    this.halo.scale.set(scale, scale, scale);
    this.haloMat.opacity = pulse ? 0.72 + Math.sin(t * 5) * 0.22 : 0.85;
    this.halo.rotation.z += step * 0.9;
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
        else obj.material?.dispose?.();
      }
    });
  }
}

export function createAgentActor(config, monitorSurface, places) {
  return new AgentActor(config, monitorSurface, places);
}
