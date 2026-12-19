// SPDX-License-Identifier: AGPL-3.0-or-later
// Original small WASM fixtures encoded as byte arrays; no downloaded code.
const head=[0,97,115,109,1,0,0,0];
export const addModule=Uint8Array.from([...head,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,114,117,110,0,0,10,9,1,7,0,32,0,32,1,106,11]);
export const loopModule=Uint8Array.from([...head,1,5,1,96,0,1,127,3,2,1,0,7,7,1,3,114,117,110,0,0,10,11,1,9,0,3,64,12,0,11,65,0,11]);
export const importModule=Uint8Array.from([...head,2,1,0]); // any import section denied, even empty
export const hugeMemoryModule=Uint8Array.from([...head,5,4,1,1,1,32]);
