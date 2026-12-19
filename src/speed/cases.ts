import type { Drill } from './model';
// A setup is the exact inverse of the displayed solution from solved.
export const cases: Drill[] = [
  { name: 'OLL · Sune', alg: "R U R' U R U2 R'" },
  { name: 'OLL · Anti-Sune', alg: "R U2 R' U' R U' R'" },
  { name: 'OLL · Line', alg: "F R U R' U' F'" },
  { name: 'OLL · H', alg: "R U R' U R U' R' U R U2 R'" },
  { name: 'OLL · Pi', alg: "R U2 R2 U' R2 U' R2 U2 R" },
  { name: 'PLL · T', alg: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { name: 'PLL · Ua', alg: "M2 U M U2 M' U M2" },
  { name: 'PLL · Ub', alg: "M2 U' M U2 M' U' M2" },
  { name: 'PLL · H', alg: 'M2 U M2 U2 M2 U M2' },
  { name: 'PLL · Jb', alg: "R U R' F' R U R' U' R' F R2 U' R'" },
  { name: 'F2L · Right insert', alg: "U R U' R'" },
  { name: 'F2L · Left insert', alg: "U' L' U L" },
  { name: 'F2L · Front insert', alg: "U' F' U F" },
  { name: 'Cross · Two edges', alg: 'F2 R2' },
  { name: 'Cross · Three edges', alg: 'R F2 U L2' },
  { name: 'Cross · Four edges', alg: 'R2 B2 L2 F2' },
];
