import type * as THREE from 'three';
import type { DishPreset } from '../../types';
import type { ParticleSystem } from '../particles';
import type { DishPhysicsWorld } from '../physicsWorld';
import { buildBiryaniDish } from './biryani';
import { buildBurgerDish } from './burger';
import { buildFriesDish } from './fries';
import { buildLavaCakeDish } from './lavaCake';
import { buildMomosDish } from './momos';
import { buildPaneerTikkaDish } from './paneerTikka';
import { buildPizzaDish } from './pizza';
import { buildShakeDish } from './shake';

export interface DishBuildResult {
  root: THREE.Group;
  particles?: ParticleSystem;
  cameraPos: THREE.Vector3;
  cameraTarget: THREE.Vector3;
}

export function buildDishScene(preset: DishPreset, physics: DishPhysicsWorld): DishBuildResult {
  switch (preset) {
    case 'burger':
      return buildBurgerDish(physics);
    case 'pizza':
      return buildPizzaDish(physics);
    case 'biryani':
      return buildBiryaniDish(physics);
    case 'fries':
      return buildFriesDish(physics);
    case 'paneer':
      return buildPaneerTikkaDish(physics);
    case 'momos':
      return buildMomosDish(physics);
    case 'shake':
      return buildShakeDish(physics);
    case 'lavacake':
      return buildLavaCakeDish(physics);
    default:
      return buildBurgerDish(physics);
  }
}

export const DISH_PRESET_OPTIONS: { value: DishPreset; label: string; emoji: string }[] = [
  { value: 'burger', label: 'Classic Cheeseburger', emoji: '🍔' },
  { value: 'pizza', label: 'Margherita Pizza', emoji: '🍕' },
  { value: 'biryani', label: 'Dum Biryani Handi', emoji: '🍲' },
  { value: 'fries', label: 'Loaded Masala Fries', emoji: '🍟' },
  { value: 'paneer', label: 'Paneer Tikka Platter', emoji: '🍢' },
  { value: 'momos', label: 'Chili Momos Steamer', emoji: '🥟' },
  { value: 'shake', label: 'Cold Brew Choco Shake', emoji: '🥤' },
  { value: 'lavacake', label: 'Molten Choco Lava Cake', emoji: '🍫' },
];
