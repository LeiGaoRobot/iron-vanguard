// WeChat mini-game entry: the adapter must evaluate before three.js and the game modules.
import './diag.js';      // first: catches errors from everything below and reports a stalled boot
import './adapter.js';
import './env.js';       // defines the ambient-light check main.js calls while it sets up the scene
import '../../site/main.js';
import { initHud } from './hud.js';

initHud();   // pixel ratio / MSAA / Bloom / shadows are set by quality.js once the renderer exists
