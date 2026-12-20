import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, Vector2 } from 'three';
import { brushed, grain } from './textures';

/** What the card is made of. The colours of the metals are the measured ones. */
export function makeMaterials() {
  const fine = grain(6, 120, 255);
  const coarse = grain(3, 150, 255, 9);
  return {
    aluminium: new MeshPhysicalMaterial({
      color: '#d3d6da',
      metalness: 1,
      roughness: 0.4,
      roughnessMap: coarse,
      bumpMap: fine,
      bumpScale: 0.25,
    }),
    polished: new MeshPhysicalMaterial({
      color: '#e6e8ea',
      metalness: 1,
      roughness: 0.16,
      anisotropy: 0.6,
      bumpMap: brushed(1, 1),
      bumpScale: 0.12,
    }),
    led: new MeshStandardMaterial({
      color: '#ffe3d6',
      emissive: '#ff6a2b',
      emissiveIntensity: 1,
      roughness: 0.4,
    }),
    fin: new MeshStandardMaterial({
      color: '#d8dbdd',
      metalness: 1,
      roughness: 0.42,
      side: DoubleSide,
    }),
    copper: new MeshPhysicalMaterial({
      color: '#f2a07b',
      metalness: 1,
      roughness: 0.2,
      roughnessMap: coarse,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
    }),
    gold: new MeshStandardMaterial({ color: '#ffd27a', metalness: 1, roughness: 0.24 }),
    steel: new MeshPhysicalMaterial({
      color: '#b9bcbe',
      metalness: 1,
      roughness: 0.34,
      bumpMap: brushed(2, 2),
      bumpScale: 0.3,
    }),
    anodized: new MeshPhysicalMaterial({
      color: '#1d1e21',
      metalness: 0.85,
      roughness: 0.42,
      roughnessMap: coarse,
      bumpMap: fine,
      bumpScale: 0.2,
    }),
    plastic: new MeshPhysicalMaterial({
      color: '#17181b',
      roughness: 0.46,
      roughnessMap: coarse,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
    }),
    blade: new MeshPhysicalMaterial({
      color: '#212327',
      roughness: 0.34,
      clearcoat: 0.6,
      clearcoatRoughness: 0.3,
      side: DoubleSide,
    }),
    epoxy: new MeshStandardMaterial({
      color: '#17181a',
      roughness: 0.62,
      bumpMap: fine,
      bumpScale: 0.3,
    }),
    ferrite: new MeshStandardMaterial({
      color: '#3a3c40',
      roughness: 0.55,
      metalness: 0.25,
      bumpMap: fine,
      bumpScale: 0.6,
    }),
    ceramic: new MeshStandardMaterial({ color: '#a9825c', roughness: 0.5 }),
    resin: new MeshStandardMaterial({ color: '#1c1d1f', roughness: 0.45 }),
    substrate: new MeshPhysicalMaterial({
      color: '#251a52',
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.35,
    }),
    fiber: new MeshStandardMaterial({ color: '#2c2346', roughness: 0.7 }),
    sleeve: new MeshStandardMaterial({
      color: '#f2effa',
      roughness: 0.8,
      bumpMap: grain(1, 40, 255, 13),
      bumpScale: 1.2,
    }),
    die: new MeshPhysicalMaterial({
      color: '#ffffff',
      metalness: 0.75,
      roughness: 0.13,
      iridescence: 1,
      iridescenceIOR: 1.9,
      iridescenceThicknessRange: [260, 520],
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      normalScale: new Vector2(1, 1),
    }),
  };
}

export type Materials = ReturnType<typeof makeMaterials>;
