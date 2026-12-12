import { create } from 'zustand';
import { FeatureFlags } from '../services/featurePolicy';
export const useFeatureStore = create<{ features: FeatureFlags; ready: boolean }>(() => ({ features: {}, ready: false }));
