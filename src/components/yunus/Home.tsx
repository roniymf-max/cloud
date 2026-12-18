import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Plane, PI, V3, canvasTex, plankTex, prng, spriteTex, std, tex2} from './kit';

/**
 * Today: a fisherman's stilt house over the water. Room floor y = HOME.floor; room x [-1.9, 1.9], z [-1.7, 1.7];
 * the window in the back wall (z = -1.7) looks out to sea, the door in the east wall (x = 1.9) opens onto a deck (x 1.9 .. 5.2).
 * The sea is toward -z and +x. A bench (seat HOME.seat) by a low table with the bills; the prayer mat by the window.
 */
export const HOME = {floor: 1.4, seat: 1.4 + 0.52, benchX: -0.9, benchZ: 0.35, tableX: -0.9, tableZ: -0.35, matX: 0.55, matZ: -0.75, doorZ: 0.2, deckX1: 5.2};

const billTex = (title: string, sub: string, stamp: string, seed: number) =>
  canvasTex(384, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = '#f4f1e8';
    g.fillRect(0, 0, 384, 512);
    g.fillStyle = '#2a3a5a';
    g.fillRect(0, 0, 384, 70);
    g.fillStyle = '#fff';
    g.font = '700 30px "Inter"';
    g.fillText(title, 20, 46);
    g.fillStyle = '#3a3a3a';
    g.font = '500 20px "Inter"';
    g.fillText(sub, 20, 108);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(60,60,60,0.35)';
      g.fillRect(20, 140 + i * 28, 200 + r() * 140, 8);
    }
    g.fillStyle = '#1a1a1a';
    g.font = '800 34px "Inter"';
    g.fillText('Rp ' + (1 + Math.floor(r() * 9)) + '.' + (100 + Math.floor(r() * 899)) + '.000', 20, 430);
    g.save();
    g.translate(250, 440);
    g.rotate(-0.25);
    g.strokeStyle = '#c0302a';
    g.lineWidth = 5;
    g.strokeRect(-110, -34, 220, 60);
    g.fillStyle = '#c0302a';
    g.font = '800 26px "Inter"';
    g.textAlign = 'center';
    g.fillText(stamp, 0, 6);
    g.restore();
  });
export const homePhoneTex = () =>
  canvasTex(360, 760, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 760);
    gr.addColorStop(0, '#1a2440');
    gr.addColorStop(1, '#0a0e1a');
    g.fillStyle = gr;
    g.fillRect(0, 0, 360, 760);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = '300 96px "Inter"';
    g.fillText('02:14', 180, 190);
    g.font = '500 24px "Inter"';
    g.fillText('Selasa', 180, 232);
    const card = (y: number, a: string, b: string) => {
      g.fillStyle = 'rgba(255,255,255,0.14)';
      g.beginPath();
      g.roundRect(18, y, 324, 112, 22);
      g.fill();
      g.textAlign = 'left';
      g.fillStyle = '#ffd0a0';
      g.font = '700 22px "Inter"';
      g.fillText(a, 40, y + 42);
      g.fillStyle = '#e8ecf4';
      g.font = '500 21px "Inter"';
      g.fillText(b, 40, y + 80);
    };
    card(300, 'Pengingat Pembayaran', 'Cicilan jatuh tempo hari ini');
    card(426, 'Koperasi Nelayan', 'Mohon segera melunasi tunggakan');
    card(552, 'Listrik', 'Token hampir habis');
  });
const calTex = () =>
  canvasTex(256, 320, (g) => {
    g.fillStyle = '#f6f2e8';
    g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#2a6a5a';
    g.fillRect(0, 0, 256, 56);
    g.fillStyle = '#fff';
    g.font = '700 26px "Inter"';
    g.textAlign = 'center';
    g.fillText('DESEMBER', 128, 38);
    g.fillStyle = '#333';
    g.font = '600 18px "Inter"';
    for (let i = 0; i < 31; i++) {
      const x = 22 + (i % 7) * 35, y = 92 + Math.floor(i / 7) * 42;
      g.fillText(String(i + 1), x + 6, y);
      if (i === 17) {
        g.strokeStyle = '#c0302a';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x + 6, y - 6, 15, 0, PI * 2);
        g.stroke();
      }
    }
  });
const sajadahTex = () =>
  canvasTex(256, 512, (g) => {
    g.fillStyle = '#7a1e24';
    g.fillRect(0, 0, 256, 512);
    g.strokeStyle = '#d8b060';
    g.lineWidth = 6;
    g.strokeRect(14, 14, 228, 484);
    g.lineWidth = 3;
    g.strokeRect(28, 28, 200, 456);
    g.fillStyle = '#5a141a';
    g.beginPath();
    g.moveTo(40, 470);
    g.lineTo(40, 160);
    g.quadraticCurveTo(40, 70, 128, 50);
    g.quadraticCurveTo(216, 70, 216, 160);
    g.lineTo(216, 470);
    g.closePath();
    g.fill();
    g.strokeStyle = '#d8b060';
    g.stroke();
    g.fillStyle = '#d8b060';
    g.beginPath();
    g.arc(128, 120, 10, 0, PI * 2);
    g.fill();
  });
const netTex = () =>
  canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(70,90,80,0.9)';
    g.lineWidth = 2;
    for (let i = -256; i < 512; i += 18) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 256, 256);
      g.moveTo(i + 256, 0);
      g.lineTo(i, 256);
      g.stroke();
    }
  });

export const Home: React.FC<{t: number; bulb: number; dawn: number; phone?: THREE.Texture; phoneLit: number; doorOpen: number; flash: number; tablePhone?: boolean}> = ({t, bulb, dawn, phone, phoneLit, doorOpen, flash, tablePhone = true}) => {
  const M = useMemo(() => {
    const wall = tex2(plankTex('#8a6a4c', 31, 14), 2, 1);
    wall.rotation = PI / 2;
    return {
      wall: std({map: wall, roughness: 0.85, side: THREE.DoubleSide}),
      floor: std({map: tex2(plankTex('#7a5a3e', 32, 10), 2, 2), roughness: 0.8}),
      deck: std({map: tex2(plankTex('#6a5038', 33, 10), 2, 1), roughness: 0.85}),
      post: std({color: '#4a3424', roughness: 0.9}),
      roof: std({color: '#5a5048', roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide}),
      table: std({color: '#6a4a30', roughness: 0.7}),
      bills: [billTex('TAGIHAN', 'Koperasi Nelayan Sejahtera', 'JATUH TEMPO', 1), billTex('PERINGATAN', 'Cicilan Perahu & Mesin', 'TERLAMBAT', 2), billTex('LISTRIK', 'Rekening Bulan Ini', 'BELUM LUNAS', 3)].map(
        (tx) => new THREE.MeshStandardMaterial({map: tx, roughness: 0.9})
      ),
      wallet: std({color: '#3a2618', roughness: 0.6}),
      glass: new THREE.MeshStandardMaterial({color: '#cfe0e8', roughness: 0.05, transparent: true, opacity: 0.35}),
      bulb: new THREE.MeshBasicMaterial({color: '#ffe0a0', toneMapped: false}),
      wire: std({color: '#1a1a1a'}),
      cal: new THREE.MeshStandardMaterial({map: calTex(), roughness: 0.9}),
      saj: new THREE.MeshStandardMaterial({map: sajadahTex(), roughness: 1}),
      net: new THREE.MeshStandardMaterial({map: netTex(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 1}),
      float: std({color: '#d8582a', roughness: 0.5}),
      cloth: std({color: '#3a5a7a', roughness: 1, side: THREE.DoubleSide}),
      sky: new THREE.MeshBasicMaterial({color: '#0a1020', toneMapped: false}),
      phoneBody: std({color: '#151515', roughness: 0.4}),
      boat: std({color: '#2a6a8a', roughness: 0.7}),
      boat2: std({color: '#c8c0a8', roughness: 0.7}),
      jerry: std({color: '#2a5aa8', roughness: 0.6}),
    };
  }, []);
  const glow = useMemo(() => spriteTex(1, 0.3), []);
  const F = HOME.floor;
  const sw = Math.sin(t * 0.9) * 0.04;
  return (
    <group>
      {/* stilts and the deck */}
      {[-1.8, 0, 1.8, 3.5, 5.1].flatMap((x) =>
        [-1.6, 0, 1.6].map((z) => <Cyl key={x + ':' + z} p={[x, F / 2 - 1.5, z]} r0={0.09} r1={0.11} h={F + 3} m={M.post} seg={7} />)
      )}
      <Box p={[0, F - 0.06, 0]} s={[3.9, 0.12, 3.5]} m={M.floor} />
      <Box p={[3.55, F - 0.08, 0]} s={[3.3, 0.1, 3.5]} m={M.deck} />
      {/* the deck rail */}
      {[-1.7, 1.7].map((z) => (
        <Box key={'rl' + z} p={[3.55, F + 0.92, z]} s={[3.3, 0.07, 0.07]} m={M.post} />
      ))}
      <Box p={[5.17, F + 0.92, 0]} s={[0.07, 0.07, 3.4]} m={M.post} />
      {[2.2, 3.2, 4.2, 5.15].flatMap((x) => [-1.7, 1.7].map((z) => <Box key={'rp' + x + z} p={[x, F + 0.46, z]} s={[0.07, 0.92, 0.07]} m={M.post} />))}
      {[-0.9, 0, 0.9].map((z) => (
        <Box key={'rp2' + z} p={[5.17, F + 0.46, z]} s={[0.07, 0.92, 0.07]} m={M.post} />
      ))}
      {/* walls: back with the window, west, front, east with the door */}
      <group>
        <Box p={[-1.25, F + 1.25, -1.72]} s={[1.4, 2.5, 0.06]} m={M.wall} />
        <Box p={[1.35, F + 1.25, -1.72]} s={[1.2, 2.5, 0.06]} m={M.wall} />
        <Box p={[0.05, F + 0.45, -1.72]} s={[1.2, 0.9, 0.06]} m={M.wall} />
        <Box p={[0.05, F + 2.2, -1.72]} s={[1.2, 0.6, 0.06]} m={M.wall} />
        {/* window frame and open shutters */}
        <Box p={[0.05, F + 0.92, -1.68]} s={[1.3, 0.06, 0.16]} m={M.post} />
        <Box p={[0.05, F + 1.88, -1.68]} s={[1.3, 0.06, 0.16]} m={M.post} />
        <Box p={[0.05, F + 1.4, -1.7]} s={[0.04, 0.95, 0.04]} m={M.post} />
        <Box p={[-1.9, F + 1.25, 0]} s={[0.06, 2.5, 3.5]} m={M.wall} />
        <Box p={[0, F + 1.25, 1.72]} s={[3.9, 2.5, 0.06]} m={M.wall} />
        <Box p={[1.92, F + 1.25, -1.05]} s={[0.06, 2.5, 1.4]} m={M.wall} />
        <Box p={[1.92, F + 1.25, 1.25]} s={[0.06, 2.5, 0.9]} m={M.wall} />
        <Box p={[1.92, F + 2.3, HOME.doorZ]} s={[0.06, 0.4, 1.0]} m={M.wall} />
        {/* the door leaf swings out onto the deck */}
        <group position={[1.95, F, HOME.doorZ - 0.5]} rotation={[0, -doorOpen * 1.7, 0]}>
          <Box p={[0, 1.05, 0.5]} s={[0.05, 2.1, 0.98]} m={M.wall} />
        </group>
      </group>
      {/* the roof: corrugated sheet sloping to the back */}
      <Box p={[1.0, F + 2.68, 0]} s={[6.6, 0.04, 4.2]} m={M.roof} r={[-0.12, 0, 0]} />
      {/* furniture */}
      <Box p={[HOME.benchX, F + 0.48, HOME.benchZ]} s={[1.3, 0.08, 0.42]} m={M.table} />
      {[-0.55, 0.55].map((x) => (
        <Box key={'bl' + x} p={[HOME.benchX + x, F + 0.22, HOME.benchZ]} s={[0.06, 0.44, 0.38]} m={M.table} />
      ))}
      <Box p={[HOME.tableX, F + 0.58, HOME.tableZ]} s={[1.2, 0.06, 0.62]} m={M.table} />
      {[[-0.52, -0.25], [0.52, -0.25], [-0.52, 0.25], [0.52, 0.25]].map(([x, z], i) => (
        <Box key={'tl' + i} p={[HOME.tableX + x, F + 0.28, HOME.tableZ + z]} s={[0.05, 0.56, 0.05]} m={M.table} />
      ))}
      {/* the bills, fanned on the table; the empty wallet; a glass of water; the phone */}
      {M.bills.map((m, i) => (
        <mesh key={'b' + i} material={m} position={[HOME.tableX - 0.28 + i * 0.2, F + 0.613 + i * 0.002, HOME.tableZ - 0.02 + i * 0.03]} rotation={[-PI / 2, 0, 0.3 - i * 0.28]}>
          <planeGeometry args={[0.21, 0.28]} />
        </mesh>
      ))}
      <group position={[HOME.tableX + 0.36, F + 0.62, HOME.tableZ + 0.1]} rotation={[0, 0.4, 0]}>
        <Box p={[-0.055, 0.006, 0]} s={[0.1, 0.012, 0.09]} m={M.wallet} r={[0, 0, 0.12]} />
        <Box p={[0.055, 0.006, 0]} s={[0.1, 0.012, 0.09]} m={M.wallet} r={[0, 0, -0.12]} />
      </group>
      <Cyl p={[HOME.tableX + 0.42, F + 0.67, HOME.tableZ - 0.2]} r0={0.035} r1={0.03} h={0.11} m={M.glass} seg={12} cast={false} />
      <group position={[HOME.tableX + 0.05, F + 0.618, HOME.tableZ + 0.16]} rotation={[0, -0.3, 0]} visible={tablePhone}>
        <Box p={[0, 0, 0]} s={[0.075, 0.008, 0.155]} m={M.phoneBody} />
        {phone && (
          <mesh position={[0, 0.0045, 0]} rotation={[-PI / 2, 0, 0]}>
            <planeGeometry args={[0.068, 0.144]} />
            <meshBasicMaterial map={phone} toneMapped={false} color={new THREE.Color().setScalar(0.06 + 0.94 * phoneLit)} />
          </mesh>
        )}
      </group>
      {/* the prayer mat by the window */}
      <mesh material={M.saj} position={[HOME.matX, F + 0.006, HOME.matZ]} rotation={[-PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.66, 1.2]} />
      </mesh>
      {/* the net and floats hanging on the west wall; a shirt on a nail; the calendar */}
      <mesh material={M.net} position={[-1.86, F + 1.35, -0.4]} rotation={[0, PI / 2, 0]}>
        <planeGeometry args={[1.8, 1.6, 8, 8]} />
      </mesh>
      {[-1.1, -0.6, -0.1, 0.4].map((z, i) => (
        <mesh key={'fl' + i} material={M.float} position={[-1.83, F + 2.1 - (i % 2) * 0.06, z]}>
          <sphereGeometry args={[0.07, 10, 8]} />
        </mesh>
      ))}
      <mesh material={M.cloth} position={[-1.0, F + 1.5, 1.68]} rotation={[0, PI, sw]}>
        <planeGeometry args={[0.6, 0.75]} />
      </mesh>
      <mesh material={M.cal} position={[1.0, F + 1.6, -1.68]}>
        <planeGeometry args={[0.32, 0.4]} />
      </mesh>
      <Cyl p={[1.6, F + 0.22, -1.3]} r0={0.16} r1={0.16} h={0.44} m={M.jerry} seg={10} />
      {/* the bulb on its wire */}
      <group position={[-0.5, F + 2.5, -0.1]} rotation={[sw * 0.5, 0, sw]}>
        <Cyl p={[0, -0.25, 0]} r0={0.005} r1={0.005} h={0.5} m={M.wire} seg={4} cast={false} />
        <mesh material={bulb > 0.05 ? M.bulb : M.wire} position={[0, -0.54, 0]}>
          <sphereGeometry args={[0.045, 12, 10]} />
        </mesh>
        {bulb > 0.01 && (
          <>
            <sprite position={[0, -0.54, 0]} scale={[0.9, 0.9, 1]} renderOrder={7}>
              <spriteMaterial map={glow} color="#ffcf8a" transparent opacity={0.8 * bulb} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </sprite>
            <pointLight position={[0, -0.6, 0]} color="#ffc27a" intensity={4.2 * bulb} distance={7} decay={1.7} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.002} />
          </>
        )}
      </group>
      {/* lightning through the window */}
      {flash > 0.01 && <pointLight position={[0.05, F + 1.4, -3.5]} color="#b8c8ff" intensity={30 * flash} distance={12} decay={1.4} />}
      {/* fishing boats moored by the deck and out on the water */}
      {(
        [
          [7.2, -1.0, 0.2, 'boat'], [8.6, 3.2, -0.3, 'boat2'], [-6, -9, 1.2, 'boat'], [14, -16, 0.6, 'boat2'], [-18, -26, 0.3, 'boat'],
        ] as [number, number, number, 'boat' | 'boat2'][]
      ).map(([x, z, r, m], i) => (
        <group key={'pb' + i} position={[x, -0.32 + Math.sin(t * 0.9 + i) * 0.05, z]} rotation={[Math.sin(t * 0.7 + i) * 0.03, r, Math.sin(t * 0.8 + i * 2) * 0.04]}>
          <mesh material={M[m]} scale={[0.55, 0.4, 3.2]} castShadow>
            <sphereGeometry args={[1, 18, 8, 0, PI * 2, PI / 2, PI / 2]} />
          </mesh>
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <Cyl p={[sd * 1.6, -0.05, 0]} r0={0.06} r1={0.06} h={4} m={M.post} seg={6} r={[PI / 2, 0, 0]} />
              <Cyl p={[sd * 0.8, 0.12, 1.0]} r0={0.03} r1={0.03} h={1.6} m={M.post} seg={5} r={[0, 0, PI / 2]} />
              <Cyl p={[sd * 0.8, 0.12, -1.0]} r0={0.03} r1={0.03} h={1.6} m={M.post} seg={5} r={[0, 0, PI / 2]} />
            </group>
          ))}
        </group>
      ))}
      {dawn > 0 && null}
      <Plane p={[0, -40, 0]} s={[1, 1]} m={M.sky} />
    </group>
  );
};
