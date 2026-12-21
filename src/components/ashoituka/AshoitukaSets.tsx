import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {NightStreet} from '../night/NightStreet';
import {Rain} from '../World';
import {canvasTex, prng} from '../warung/textures';
import {FPS} from '../../config';

export type AshPlace = 'street' | 'courtyard' | 'hall';

// ---------- procedural textures ----------

const karaokeSignTex = () =>
  canvasTex(256, 768, (g) => {
    g.fillStyle = '#0e0614';
    g.fillRect(0, 0, 256, 768);
    g.strokeStyle = '#ff2e97';
    g.lineWidth = 10;
    g.strokeRect(16, 16, 224, 736);
    g.fillStyle = '#ffd6ef';
    g.shadowColor = '#ff1a8c';
    g.shadowBlur = 28;
    g.font = 'bold 84px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['K', 'A', 'R', 'A', 'O', 'K', 'E'].forEach((ch, i) => g.fillText(ch, 128, 86 + i * 98));
  });

const clubMarqueeTex = () =>
  canvasTex(640, 192, (g) => {
    g.fillStyle = '#090412';
    g.fillRect(0, 0, 640, 192);
    g.strokeStyle = '#00e5ff';
    g.lineWidth = 8;
    g.strokeRect(14, 14, 612, 164);
    g.fillStyle = '#e0fcff';
    g.shadowColor = '#00d4ff';
    g.shadowBlur = 24;
    g.font = 'bold 74px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('NIGHT CLUB', 320, 98);
  });

const clubDoorTex = () =>
  canvasTex(384, 512, (g) => {
    // Dark smoky club entrance glass with warm magenta/violet light spilling from inside
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, '#14061f');
    grd.addColorStop(0.45, '#3b0e47');
    grd.addColorStop(0.85, '#6e1658');
    grd.addColorStop(1, '#1d0724');
    g.fillStyle = grd;
    g.fillRect(0, 0, 384, 512);
    // Soft interior club spotlight beams behind glass
    const rad = g.createRadialGradient(192, 230, 18, 192, 230, 190);
    rad.addColorStop(0, 'rgba(255, 70, 175, 0.55)');
    rad.addColorStop(0.55, 'rgba(130, 35, 195, 0.25)');
    rad.addColorStop(1, 'rgba(15, 5, 25, 0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 384, 512);
    // Double door frames + center seam + sleek metallic handles
    g.strokeStyle = '#0a0510';
    g.lineWidth = 14;
    g.strokeRect(10, 10, 364, 492);
    g.beginPath();
    g.moveTo(192, 10);
    g.lineTo(192, 502);
    g.stroke();
    // Frosted horizontal bars
    g.fillStyle = 'rgba(10, 4, 18, 0.65)';
    g.fillRect(16, 360, 352, 136);
    // Metallic door handles
    g.fillStyle = '#c8a86b';
    g.fillRect(166, 235, 10, 74);
    g.fillRect(208, 235, 10, 74);
    // Outer thin neon magenta border
    g.strokeStyle = '#ff2e97';
    g.lineWidth = 6;
    g.strokeRect(4, 4, 376, 504);
  });

const marbleTileTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(41);
    g.fillStyle = '#3c414c';
    g.fillRect(0, 0, 512, 512);
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const shade = 52 + Math.floor(r() * 18);
        g.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
        g.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    // subtle marble veining
    g.strokeStyle = 'rgba(220,225,235,0.08)';
    g.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      g.beginPath();
      const x0 = r() * 512, y0 = r() * 512;
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + (r() - 0.5) * 140, y0 + (r() - 0.5) * 140, x0 + (r() - 0.5) * 200, y0 + (r() - 0.5) * 200);
      g.stroke();
    }
    // wet puddle gloss patches
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(12,18,28,${0.18 + r() * 0.16})`;
      g.beginPath();
      g.ellipse(r() * 512, r() * 512, 35 + r() * 75, 22 + r() * 50, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });

const stoneTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(77);
    g.fillStyle = '#8b7e6d';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      const off = ((y / 32) % 2) * 48;
      for (let x = -48; x < 560; x += 96) {
        const v = 122 + Math.floor(r() * 24);
        g.fillStyle = `rgb(${v},${v - 10},${v - 22})`;
        g.fillRect(x + off + 2, y + 2, 92, 28);
      }
    }
    for (let i = 0; i < 2000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,248,235,0.05)';
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });

const carpetTex = () =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = '#253948';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(218,182,110,0.32)';
    g.lineWidth = 4;
    for (let y = 0; y < 512; y += 128) {
      g.strokeRect(12, y + 12, 488, 104);
      for (let x = 32; x < 480; x += 64) {
        g.beginPath();
        g.moveTo(x, y + 95);
        g.lineTo(x + 32, y + 28);
        g.lineTo(x + 64, y + 95);
        g.stroke();
      }
    }
  });

const latticeTex = () =>
  canvasTex(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    g.strokeStyle = '#3a2d22';
    g.lineWidth = 10;
    const step = 64;
    for (let i = -512; i < 1024; i += step) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 512, 512); g.stroke();
      g.beginPath(); g.moveTo(i, 512); g.lineTo(i + 512, 0); g.stroke();
    }
    g.lineWidth = 6;
    for (let x = 0; x <= 512; x += step) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
    }
    for (let y = 0; y <= 512; y += step) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
    }
  });

// ---------- Scene 1: Rainy Night Street outside Karaoke / Night Club ----------

const StreetSet: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const karaoke = useMemo(() => karaokeSignTex(), []);
  const marquee = useMemo(() => clubMarqueeTex(), []);
  const door = useMemo(() => clubDoorTex(), []);
  // Subtle nightclub neon pulse
  const pulse = 0.85 + 0.15 * Math.sin(t * 4.2);
  const pulse2 = 0.85 + 0.15 * Math.cos(t * 3.1);

  return (
    <group>
      <NightStreet bare />
      {/* Karaoke / Nightclub dark exterior wall directly behind the character (z = -5.0) */}
      <group position={[-1.0, 0, -5.0]}>
        {/* Club facade wall */}
        <mesh position={[0, 3.0, 0]} receiveShadow>
          <boxGeometry args={[8.2, 6.0, 0.5]} />
          <meshStandardMaterial color="#100916" roughness={0.55} metalness={0.28} />
        </mesh>
        {/* Moody tinted-glass club double doorway with magenta-violet interior glow */}
        <mesh position={[0.35, 1.24, 0.27]}>
          <planeGeometry args={[1.65, 2.42]} />
          <meshBasicMaterial map={door} toneMapped={false} />
        </mesh>
        {/* Dark tinted entrance awning + cyan neon under-trim */}
        <mesh position={[0.35, 2.52, 0.62]}>
          <boxGeometry args={[2.55, 0.18, 0.85]} />
          <meshStandardMaterial color="#160b20" roughness={0.4} metalness={0.45} />
        </mesh>
        <mesh position={[0.35, 2.43, 1.02]}>
          <boxGeometry args={[2.5, 0.04, 0.04]} />
          <meshBasicMaterial color="#00e5ff" toneMapped={false} />
        </mesh>
        {/* Glowing cyan horizontal NIGHT CLUB marquee cleanly framed above awning */}
        <mesh position={[0.35, 2.98, 0.30]}>
          <planeGeometry args={[2.25, 0.64]} />
          <meshBasicMaterial map={marquee} toneMapped={false} />
        </mesh>
        {/* Vertical glowing magenta KARAOKE neon sign cleanly visible to left of entrance */}
        <group position={[-1.02, 1.98, 0.36]}>
          <mesh>
            <boxGeometry args={[0.56, 1.88, 0.14]} />
            <meshStandardMaterial color="#14071b" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <planeGeometry args={[0.52, 1.82]} />
            <meshBasicMaterial map={karaoke} toneMapped={false} />
          </mesh>
        </group>
        {/* Vertical neon accent strips framing the club facade */}
        {[-1.55, 1.78].map((sx, i) => (
          <mesh key={sx} position={[sx, 2.2, 0.28]}>
            <boxGeometry args={[0.055, 4.2, 0.05]} />
            <meshBasicMaterial color={i === 0 ? '#ff2e97' : '#00e5ff'} toneMapped={false} />
          </mesh>
        ))}
        {/* Gold stanchion posts outside the club entrance */}
        {[-0.62, 1.32].map((px) => (
          <mesh key={px} position={[px, 0.48, 0.85]}>
            <cylinderGeometry args={[0.032, 0.05, 0.96, 10]} />
            <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
        {/* Club neon lights spilling onto wet asphalt and character */}
        <pointLight position={[-1.0, 2.6, 1.4]} color="#ff2e97" intensity={8.5 * pulse} distance={13} decay={2} />
        <pointLight position={[1.2, 2.8, 1.4]} color="#00d8ff" intensity={7.5 * pulse2} distance={13} decay={2} />
        <pointLight position={[0.35, 1.6, 1.0]} color="#b838ff" intensity={5.5 * pulse} distance={10} decay={2} />
      </group>

      {/* Character key + rim lights matching the moody karaoke/club night exterior */}
      <directionalLight position={[-2.2, 4.2, 3.5]} intensity={0.95} color="#ffd8ec" castShadow />
      <pointLight position={[2.0, 2.4, -2.6]} color="#00d4ff" intensity={5.0 * pulse2} distance={9} decay={2} />
      <pointLight position={[-2.2, 2.2, -2.4]} color="#ff3898" intensity={4.8 * pulse} distance={9} decay={2} />
      <ambientLight intensity={0.34} color="#3b2854" />
    </group>
  );
};

// ---------- Scene 2: Detailed 3D Wet Marble Mosque Courtyard at Pre-Dawn ----------

const MosqueCourtyardSet: React.FC<{dawn: number}> = ({dawn}) => {
  const frame = useCurrentFrame();
  const tile = useMemo(() => {
    const t = marbleTileTex();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 22);
    return t;
  }, []);
  const stone = useMemo(() => {
    const t = stoneTex();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 2);
    return t;
  }, []);

  const skyCol = useMemo(() => new THREE.Color('#0c1428').lerp(new THREE.Color('#282542'), dawn), [dawn]);
  const horizCol = useMemo(() => new THREE.Color('#4a342a').lerp(new THREE.Color('#d98442'), dawn), [dawn]);

  return (
    <group>
      <color attach="background" args={[skyCol.getStyle()]} />
      <fog attach="fog" args={[skyCol.getStyle(), 16, 62]} />

      {/* Pre-dawn horizon glow backdrop */}
      <mesh position={[0, 7, -42]}>
        <planeGeometry args={[90, 26]} />
        <meshBasicMaterial color={horizCol} transparent opacity={0.42 + 0.35 * dawn} />
      </mesh>
      {/* Crescent moon */}
      <group position={[-7.5, 14.5, -36]}>
        <mesh>
          <circleGeometry args={[0.72, 24]} />
          <meshBasicMaterial color="#fff3d2" />
        </mesh>
        <mesh position={[0.26, 0.14, 0.05]}>
          <circleGeometry args={[0.64, 24]} />
          <meshBasicMaterial color={skyCol} />
        </mesh>
      </group>

      {/* Wet reflective marble courtyard floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -14]} receiveShadow>
        <planeGeometry args={[28, 48]} />
        <meshStandardMaterial map={tile} roughness={0.14} metalness={0.35} />
      </mesh>

      {/* Left & Right Arched Stone Colonnades with Hanging Brass Lanterns */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 6.8, 0, 0]}>
          {/* Continuous roof beam */}
          <mesh position={[0, 4.9, -12]} castShadow receiveShadow>
            <boxGeometry args={[2.6, 0.7, 36]} />
            <meshStandardMaterial map={stone} roughness={0.78} />
          </mesh>
          {/* Back arcade wall */}
          <mesh position={[side * 1.1, 2.4, -12]} receiveShadow>
            <boxGeometry args={[0.4, 4.8, 36]} />
            <meshStandardMaterial map={stone} color="#74695c" roughness={0.85} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const z = 2 - i * 4.4;
            return (
              <group key={i} position={[0, 0, z]}>
                {/* Marble column */}
                <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.22, 0.26, 4.4, 16]} />
                  <meshStandardMaterial color="#b9afa0" roughness={0.45} />
                </mesh>
                <mesh position={[0, 4.4, 0]}>
                  <boxGeometry args={[0.62, 0.24, 0.62]} />
                  <meshStandardMaterial color="#a69a88" roughness={0.55} />
                </mesh>
                {/* Arch ring */}
                <mesh position={[0, 3.85, -2.2]} rotation={[0, Math.PI / 2, 0]}>
                  <torusGeometry args={[1.6, 0.22, 10, 20, Math.PI]} />
                  <meshStandardMaterial map={stone} roughness={0.75} />
                </mesh>
                {/* Warm hanging brass lantern */}
                {i < 6 && (
                  <group position={[-side * 0.1, 3.35, -2.2]}>
                    <mesh position={[0, 0.55, 0]}>
                      <cylinderGeometry args={[0.015, 0.015, 1.1, 6]} />
                      <meshStandardMaterial color="#3b2f24" metalness={0.7} roughness={0.4} />
                    </mesh>
                    <mesh>
                      <cylinderGeometry args={[0.14, 0.10, 0.34, 8]} />
                      <meshBasicMaterial color="#ffd482" toneMapped={false} />
                    </mesh>
                    {i < 4 && (
                      <pointLight position={[0, -0.2, 0]} color="#ffae4a" intensity={5.5} distance={11} decay={2} />
                    )}
                  </group>
                )}
              </group>
            );
          })}
        </group>
      ))}

      {/* Grand Central Mosque Sanctuary Facade (at z = -22) */}
      <group position={[0, 0, -22]}>
        {/* Main sanctuary wall */}
        <mesh position={[0, 4.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[16, 8.4, 2.2]} />
          <meshStandardMaterial map={stone} color="#8f8374" roughness={0.78} />
        </mesh>
        {/* Warm glowing central arched entrance */}
        <mesh position={[0, 2.3, 1.12]}>
          <planeGeometry args={[3.4, 4.6]} />
          <meshBasicMaterial color="#ffca74" toneMapped={false} />
        </mesh>
        <mesh position={[0, 4.2, 1.15]}>
          <torusGeometry args={[1.7, 0.28, 12, 24, Math.PI]} />
          <meshStandardMaterial color="#c8baa4" roughness={0.6} />
        </mesh>
        <pointLight position={[0, 3.2, 3.5]} color="#ffba5c" intensity={16} distance={24} decay={1.8} />

        {/* Flanking glowing windows */}
        {[-4.8, 4.8].map((wx) => (
          <mesh key={wx} position={[wx, 2.8, 1.14]}>
            <planeGeometry args={[1.6, 2.6]} />
            <meshBasicMaterial color="#ffb95e" toneMapped={false} />
          </mesh>
        ))}

        {/* Grand Central 3D Dome + Golden Finial */}
        <mesh position={[0, 8.4, -1.5]}>
          <cylinderGeometry args={[5.2, 5.4, 1.8, 28]} />
          <meshStandardMaterial color="#8c8070" roughness={0.7} />
        </mesh>
        <mesh position={[0, 9.2, -1.5]}>
          <sphereGeometry args={[5.15, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#4a5a6e" roughness={0.42} metalness={0.3} />
        </mesh>
        <mesh position={[0, 14.9, -1.5]}>
          <cylinderGeometry args={[0.05, 0.1, 1.5, 8]} />
          <meshStandardMaterial color="#e8c47a" metalness={0.85} roughness={0.25} />
        </mesh>

        {/* Twin Tall Minarets */}
        {[-8.4, 8.4].map((mx) => (
          <group key={mx} position={[mx, 0, -0.5]}>
            <mesh position={[0, 8.5, 0]}>
              <cylinderGeometry args={[0.72, 1.05, 17, 16]} />
              <meshStandardMaterial map={stone} color="#968a7a" roughness={0.72} />
            </mesh>
            {/* Glowing minaret balcony */}
            <mesh position={[0, 13.8, 0]}>
              <cylinderGeometry args={[1.05, 0.9, 0.65, 16]} />
              <meshBasicMaterial color="#ffca74" toneMapped={false} />
            </mesh>
            {/* Pointed minaret spire */}
            <mesh position={[0, 18.8, 0]}>
              <coneGeometry args={[0.76, 3.8, 16]} />
              <meshStandardMaterial color="#3c495a" roughness={0.4} metalness={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Atmospheric pre-dawn lighting + easing rain */}
      <hemisphereLight args={['#6e8cc8', '#2a221c', 1.15 + 0.45 * dawn]} />
      <ambientLight intensity={0.45 + 0.20 * dawn} color="#8da4d0" />
      <directionalLight position={[6, 14, 10]} intensity={1.1 + 0.8 * dawn} color="#ffd098" castShadow />
      <directionalLight position={[-6, 12, -16]} intensity={1.4 + 1.0 * dawn} color="#ffba72" />
      <Rain frame={frame} count={220} />
    </group>
  );
};

// ---------- Scene 3: 3D Mosque Interior Archway & Golden Dawn Rays ----------

const MosqueHallSet: React.FC<{dawn: number}> = ({dawn}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const stone = useMemo(() => {
    const tx = stoneTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    return tx;
  }, []);
  const carpet = useMemo(() => {
    const tx = carpetTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(5, 5);
    return tx;
  }, []);
  const lattice = useMemo(() => latticeTex(), []);

  // Floating golden dust motes
  const motes = useMemo(() => {
    const r = prng(91);
    return Array.from({length: 40}, () => ({
      x: (r() - 0.5) * 4.2,
      y: 0.4 + r() * 3.4,
      z: -2.5 + r() * 3.6,
      s: 0.012 + r() * 0.018,
      p: r() * Math.PI * 2,
    }));
  }, []);

  const winCol = useMemo(
    () => new THREE.Color('#4a6ea8').lerp(new THREE.Color('#ffda8c'), dawn),
    [dawn]
  );

  return (
    <group>
      <color attach="background" args={['#0d1220']} />
      <fog attach="fog" args={['#141824', 8, 26]} />

      {/* Patterned mosque prayer carpet floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 16]} />
        <meshStandardMaterial map={carpet} roughness={0.9} />
      </mesh>

      {/* Back stone wall with tall carved arched mashrabiya window */}
      <mesh position={[-3.8, 3.2, -3.4]} receiveShadow>
        <boxGeometry args={[4.4, 6.6, 0.6]} />
        <meshStandardMaterial map={stone} color="#7e7264" roughness={0.82} />
      </mesh>
      <mesh position={[3.8, 3.2, -3.4]} receiveShadow>
        <boxGeometry args={[4.4, 6.6, 0.6]} />
        <meshStandardMaterial map={stone} color="#7e7264" roughness={0.82} />
      </mesh>
      <mesh position={[0, 5.7, -3.4]}>
        <boxGeometry args={[3.4, 1.8, 0.6]} />
        <meshStandardMaterial map={stone} color="#7e7264" roughness={0.82} />
      </mesh>
      {/* Glowing dawn sky seen through the tall window */}
      <mesh position={[0, 2.6, -3.75]}>
        <planeGeometry args={[3.6, 5.2]} />
        <meshBasicMaterial color={winCol} toneMapped={false} />
      </mesh>
      {/* Ornate geometric mashrabiya lattice overlay */}
      <mesh position={[0, 2.6, -3.42]}>
        <planeGeometry args={[3.3, 4.9]} />
        <meshStandardMaterial map={lattice} transparent alphaTest={0.2} roughness={0.7} />
      </mesh>

      {/* Framing marble columns & pointed interior arch */}
      {[-1.75, 1.75].map((cx) => (
        <mesh key={cx} position={[cx, 2.5, -3.05]} castShadow>
          <cylinderGeometry args={[0.20, 0.23, 5.0, 16]} />
          <meshStandardMaterial color="#c4b8a4" roughness={0.42} />
        </mesh>
      ))}
      <mesh position={[0, 3.85, -3.05]}>
        <torusGeometry args={[1.75, 0.24, 12, 24, Math.PI]} />
        <meshStandardMaterial color="#bfb19c" roughness={0.55} />
      </mesh>

      {/* Warm hanging mosque brass lantern */}
      <group position={[1.15, 3.15, -1.65]}>
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 1.8, 6]} />
          <meshStandardMaterial color="#3c3024" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.16, 0.11, 0.42, 8]} />
          <meshBasicMaterial color="#ffd98a" toneMapped={false} />
        </mesh>
        <pointLight position={[0, -0.15, 0.2]} color="#ffba62" intensity={5.5} distance={9} decay={2} />
      </group>

      {/* Volumetric golden dawn light shafts streaming diagonally through window */}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[-0.6 + i * 0.65, 2.35, -1.6]}
          rotation={[0.28, 0.15, -0.32]}
        >
          <planeGeometry args={[0.95, 5.8]} />
          <meshBasicMaterial
            color="#ffcf78"
            transparent
            opacity={(0.04 + 0.13 * dawn) * (0.85 + 0.15 * Math.sin(t * 0.9 + i))}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Drifting golden dust motes */}
      {motes.map((m, i) => (
        <mesh
          key={i}
          position={[
            m.x + 0.12 * Math.sin(t * 0.6 + m.p),
            ((m.y + t * 0.08) % 3.6) + 0.3,
            m.z,
          ]}
        >
          <sphereGeometry args={[m.s, 6, 6]} />
          <meshBasicMaterial
            color="#ffe09e"
            transparent
            opacity={(0.22 + 0.55 * dawn) * (0.5 + 0.5 * Math.sin(t * 2.5 + m.p))}
          />
        </mesh>
      ))}

      {/* Lighting transitioning from cool pre-dawn blue to warm golden sunrise */}
      <ambientLight intensity={0.38 + 0.22 * dawn} color={dawn > 0.4 ? '#d8c4a8' : '#7a94c2'} />
      <directionalLight
        position={[2.5, 4.5, -4.5]}
        intensity={1.1 + 2.2 * dawn}
        color={dawn > 0.3 ? '#ffd28a' : '#8cb8ff'}
        castShadow
      />
      <directionalLight
        position={[-1.8, 2.8, 3.2]}
        intensity={0.75 + 0.65 * dawn}
        color={dawn > 0.4 ? '#ffe0b0' : '#a8c2e8'}
      />
    </group>
  );
};

export const AshoitukaSet: React.FC<{place: AshPlace; dawn: number}> = ({place, dawn}) => {
  if (place === 'street') return <StreetSet />;
  if (place === 'courtyard') return <MosqueCourtyardSet dawn={dawn} />;
  return <MosqueHallSet dawn={dawn} />;
};
