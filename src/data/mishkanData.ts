import rawData from '../../data/agent_managed.json';
import type { MishkanData } from '../types/mishkan';

// Bundling the validated primary-source dataset directly eliminates async fetch
// 404 failures and guarantees the 3D viewport container mounts on first render.
export const mishkanData = rawData as unknown as MishkanData;
