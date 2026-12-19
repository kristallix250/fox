// SPDX-License-Identifier: AGPL-3.0-or-later
import {obj} from './schema.mjs';
import {tool} from './disciplines.mjs';
import {terminalAdapters} from './fox-terminal.mjs';
import {performanceContract} from './system-monitor.mjs';
export function systemArchitectureTools(){return {
 fox_system_performance_contract:tool('Inspect the bounded performance and regression workload and measurement scope. No benchmark is launched by this read-only call.',obj({}),performanceContract),
 fox_system_architecture:tool('Inspect the system-wide adaptive architecture, calibration, signed snapshots and publication controls. Read-only.',obj({}),()=>({name:'FOX Architects Adaptive Architecture',layers:[
  {id:'production',source:'FOX-PRODUCTION',boundary:'Actual tools and immutable examination.'},
  {id:'metacause',source:'FOX-METACAUSE',boundary:'Verified strategy promotion and fresh regression.'},
  {id:'design',source:'fox_design_compile / fox_design_calibrate',boundary:'Class-based UI, measured comparable candidates; no unreviewed deployment.'},
  {id:'terminal',source:'FOX Terminal',boundary:'Fixed language adapters and toolchain probes, no arbitrary shell.'},
  {id:'keymaster',source:'FOX Key Master',boundary:'Owner-only credentials and signatures, never through model tools.'},
  {id:'journal',source:'SystemLedger',boundary:'Timestamped hashed snapshots and non-destructive restoration, owner-signable checkpoints.'},
  {id:'legal',source:'legalReadiness',boundary:'Private operator profile; incomplete or unreviewed publication blocked.'}
 ],language_adapters:terminalAdapters().length,scope:'Capabilities integrated locally; live market data, continuous provider authorization and public hosting require their own approved connections.'}))
};}
