import { initialCurriculum } from '../data/curriculum';
import { CurriculumConfig } from '../types';
import { buildMergedCurriculum } from './supabaseHelpers';

export const curriculumService = {
  async getCurriculum(): Promise<{ success: boolean; curriculum: CurriculumConfig }> {
    try {
      const curriculum = await buildMergedCurriculum();
      return {
        success: true,
        curriculum
      };
    } catch {
      return {
        success: true,
        curriculum: initialCurriculum
      };
    }
  },

  async updateCurriculum(curriculum: CurriculumConfig): Promise<{ success: boolean; curriculum: CurriculumConfig }> {
    return {
      success: true,
      curriculum
    };
  }
};
