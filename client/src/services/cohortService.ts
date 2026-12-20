import { supabase } from '../lib/supabase';
import {
  CohortConfig,
  DEFAULT_COHORT_CONFIG,
  getActiveCohortConfig,
  normalizeCohortConfig,
  setActiveCohortConfig,
} from '../utils/yearCategory';

export const COHORT_UPDATED_EVENT = 'csda-cohort-updated';
export const NOTICE_UPDATED_EVENT = 'csda-notice-updated';

export interface DepartmentNotice {
  title: string;
  message: string;
  deadline: string | null;
  active: boolean;
  updatedAt: string | null;
}

const DEFAULT_NOTICE: DepartmentNotice = {
  title: '',
  message: '',
  deadline: null,
  active: false,
  updatedAt: null,
};

function emitCohortUpdate(config: CohortConfig) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(COHORT_UPDATED_EVENT, { detail: config }));
  }
}

function emitNoticeUpdate(notice: DepartmentNotice) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTICE_UPDATED_EVENT, { detail: notice }));
  }
}

export const cohortService = {
  async fetchCohortConfig(): Promise<CohortConfig> {
    try {
      const { data, error } = await supabase
        .from('portal_settings')
        .select('first_year_prefix, second_year_prefix, third_year_prefix, academic_year_label')
        .eq('id', 'default')
        .maybeSingle();

      if (error || !data) {
        return getActiveCohortConfig();
      }

      const normalized = setActiveCohortConfig({
        firstYearPrefix: data.first_year_prefix,
        secondYearPrefix: data.second_year_prefix,
        thirdYearPrefix: data.third_year_prefix,
        academicYearLabel: data.academic_year_label,
      });
      emitCohortUpdate(normalized);
      return normalized;
    } catch {
      return DEFAULT_COHORT_CONFIG;
    }
  },

  async updateCohortConfig(config: CohortConfig): Promise<CohortConfig> {
    const cleanFirst = (config.firstYearPrefix || '').trim();
    const cleanSecond = (config.secondYearPrefix || '').trim();
    const cleanThird = (config.thirdYearPrefix || '').trim();
    const cleanLabel = (config.academicYearLabel || '').trim();

    if (
      !/^\d{2}$/.test(cleanFirst) ||
      !/^\d{2}$/.test(cleanSecond) ||
      !/^\d{2}$/.test(cleanThird)
    ) {
      throw new Error('Each batch prefix must be a 2-digit year (e.g., 26, 27).');
    }

    if (!cleanLabel) {
      throw new Error('Academic year label is required (e.g., 2027-28).');
    }

    const { data: userData } = await supabase.auth.getUser();
    const normalized = normalizeCohortConfig({
      firstYearPrefix: cleanFirst,
      secondYearPrefix: cleanSecond,
      thirdYearPrefix: cleanThird,
      academicYearLabel: cleanLabel,
    });

    const { error } = await supabase
      .from('portal_settings')
      .upsert(
        {
          id: 'default',
          first_year_prefix: normalized.firstYearPrefix,
          second_year_prefix: normalized.secondYearPrefix,
          third_year_prefix: normalized.thirdYearPrefix,
          academic_year_label: normalized.academicYearLabel,
          updated_at: new Date().toISOString(),
          updated_by: userData?.user?.id || null,
        },
        { onConflict: 'id' }
      );

    if (error) {
      throw new Error(error.message || 'Failed to update academic cohort settings.');
    }

    setActiveCohortConfig(normalized);
    emitCohortUpdate(normalized);
    return normalized;
  },

  async fetchDepartmentNotice(): Promise<DepartmentNotice> {
    try {
      const { data, error } = await supabase
        .from('portal_settings')
        .select('notice_title, notice_message, notice_deadline, notice_active, notice_updated_at')
        .eq('id', 'default')
        .maybeSingle();

      if (error || !data) {
        return DEFAULT_NOTICE;
      }

      return {
        title: data.notice_title || '',
        message: data.notice_message || '',
        deadline: data.notice_deadline || null,
        active: Boolean(data.notice_active),
        updatedAt: data.notice_updated_at || null,
      };
    } catch {
      return DEFAULT_NOTICE;
    }
  },

  async updateDepartmentNotice(notice: {
    title: string;
    message: string;
    deadline: string | null;
    active: boolean;
  }): Promise<DepartmentNotice> {
    const cleanTitle = (notice.title || '').trim();
    const cleanMessage = (notice.message || '').trim();
    const cleanDeadline = notice.deadline ? notice.deadline.trim() : null;

    if (notice.active && !cleanTitle && !cleanMessage) {
      throw new Error('Please enter a notice title or message before publishing.');
    }

    const { data: userData } = await supabase.auth.getUser();
    const nowIso = new Date().toISOString();

    const { error } = await supabase
      .from('portal_settings')
      .update({
        notice_title: cleanTitle,
        notice_message: cleanMessage,
        notice_deadline: cleanDeadline || null,
        notice_active: Boolean(notice.active),
        notice_updated_at: nowIso,
        updated_at: nowIso,
        updated_by: userData?.user?.id || null,
      })
      .eq('id', 'default');

    if (error) {
      throw new Error(error.message || 'Failed to update department notice.');
    }

    const saved: DepartmentNotice = {
      title: cleanTitle,
      message: cleanMessage,
      deadline: cleanDeadline || null,
      active: Boolean(notice.active),
      updatedAt: nowIso,
    };
    emitNoticeUpdate(saved);
    return saved;
  },
};
