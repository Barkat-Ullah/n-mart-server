import { pool } from '../../config/db';
import type { UserRole } from '../../types/express';
import type {
  CreateJobApplicationData,
  CreateJobData,
  EffectiveJobStatus,
  EmploymentType,
  ExperienceLevel,
  Job,
  JobApplication,
  JobApplicationsStats,
  JobApplicationStatus,
  JobSortOption,
  JobStatus,
  PostedJobsStats,
  SalaryCurrency,
  SalaryPeriod,
  UpdateJobApplicationData,
  UpdateJobData,
  WorkMode,
} from './job.types';

interface JobRow {
  id: string;
  slug: string;
  title: string;
  company_name: string;
  company_logo: string | null;
  company_website: string | null;
  department: string;
  location: string;
  work_mode: WorkMode;
  employment_type: EmploymentType;
  experience_level: ExperienceLevel;
  experience_label: string;
  salary_min: string | null;
  salary_max: string | null;
  salary_currency: SalaryCurrency;
  salary_period: SalaryPeriod;
  summary: string;
  description: string;
  responsibilities: string[] | null;
  requirements: string[] | null;
  benefits: string[] | null;
  skills: string[] | null;
  vacancies: number;
  status: JobStatus;
  is_featured: boolean;
  expires_at: Date;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  creator_name: string;
  creator_email: string;
  creator_avatar: string | null;
  creator_role: UserRole;
  creator_is_verified: boolean;
  applicants_count: string;
  has_applied: boolean;
  is_saved: boolean;
}

interface JobApplicationRow {
  id: string;
  job_id: string;
  applicant_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  resume_url: string;
  resume_file_name: string | null;
  portfolio_url: string | null;
  linkedin_url: string | null;
  expected_salary: string | null;
  years_of_experience: string | null;
  cover_letter: string;
  status: JobApplicationStatus;
  reviewer_note: string | null;
  created_at: Date;
  updated_at: Date;
  applicant_name: string;
  applicant_email: string;
  applicant_phone: string | null;
  applicant_avatar: string | null;
  applicant_is_verified: boolean;
  job_slug?: string;
  job_title?: string;
  job_company_name?: string;
  job_company_logo?: string | null;
  job_department?: string;
  job_location?: string;
  job_work_mode?: WorkMode;
  job_employment_type?: EmploymentType;
  job_status?: JobStatus;
  job_expires_at?: Date;
}

function computeExpiryMeta(
  status: JobStatus,
  expiresAt: Date,
): {
  effectiveStatus: EffectiveJobStatus;
  isExpired: boolean;
  daysLeft: number;
} {
  const diffMs = expiresAt.getTime() - Date.now();
  const isExpired = diffMs <= 0;
  const effectiveStatus: EffectiveJobStatus = status === 'open' && isExpired ? 'expired' : status;
  const daysLeft = isExpired ? 0 : Math.max(0, Math.ceil(diffMs / 86_400_000));
  return { effectiveStatus, isExpired, daysLeft };
}

function mapJobRow(row: JobRow): Job {
  const { effectiveStatus, isExpired, daysLeft } = computeExpiryMeta(row.status, row.expires_at);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    companyName: row.company_name,
    companyLogo: row.company_logo,
    companyWebsite: row.company_website,
    department: row.department,
    location: row.location,
    workMode: row.work_mode,
    employmentType: row.employment_type,
    experienceLevel: row.experience_level,
    experienceLabel: row.experience_label,
    salaryMin: row.salary_min !== null ? Number(row.salary_min) : null,
    salaryMax: row.salary_max !== null ? Number(row.salary_max) : null,
    salaryCurrency: row.salary_currency,
    salaryPeriod: row.salary_period,
    summary: row.summary,
    description: row.description,
    responsibilities: row.responsibilities ?? [],
    requirements: row.requirements ?? [],
    benefits: row.benefits ?? [],
    skills: row.skills ?? [],
    vacancies: row.vacancies,
    status: row.status,
    effectiveStatus,
    isExpired,
    daysLeft,
    isFeatured: row.is_featured,
    expiresAt: row.expires_at,
    createdBy: row.created_by,
    creator: {
      id: row.created_by,
      name: row.creator_name,
      email: row.creator_email,
      avatar: row.creator_avatar,
      role: row.creator_role,
      isVerified: row.creator_is_verified,
    },
    applicantsCount: Number(row.applicants_count ?? 0),
    hasApplied: Boolean(row.has_applied),
    isSaved: Boolean(row.is_saved),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapApplicationRow(row: JobApplicationRow): JobApplication {
  const application: JobApplication = {
    id: row.id,
    jobId: row.job_id,
    applicantId: row.applicant_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    resumeUrl: row.resume_url,
    resumeFileName: row.resume_file_name,
    portfolioUrl: row.portfolio_url,
    linkedinUrl: row.linkedin_url,
    expectedSalary: row.expected_salary,
    yearsOfExperience: row.years_of_experience,
    coverLetter: row.cover_letter,
    status: row.status,
    reviewerNote: row.reviewer_note,
    applicant: {
      id: row.applicant_id,
      name: row.applicant_name,
      email: row.applicant_email,
      phone: row.applicant_phone,
      avatar: row.applicant_avatar,
      isVerified: row.applicant_is_verified,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (
    row.job_slug &&
    row.job_title &&
    row.job_company_name &&
    row.job_department &&
    row.job_location &&
    row.job_work_mode &&
    row.job_employment_type &&
    row.job_status &&
    row.job_expires_at
  ) {
    const { effectiveStatus } = computeExpiryMeta(row.job_status, row.job_expires_at);
    application.job = {
      id: row.job_id,
      slug: row.job_slug,
      title: row.job_title,
      companyName: row.job_company_name,
      companyLogo: row.job_company_logo ?? null,
      department: row.job_department,
      location: row.job_location,
      workMode: row.job_work_mode,
      employmentType: row.job_employment_type,
      status: row.job_status,
      effectiveStatus,
      expiresAt: row.job_expires_at,
    };
  }

  return application;
}

function buildJobSelectColumns(viewerParamIndex: number): string {
  return `
    j.id, j.slug, j.title, j.company_name, j.company_logo, j.company_website,
    j.department, j.location, j.work_mode, j.employment_type,
    j.experience_level, j.experience_label,
    j.salary_min, j.salary_max, j.salary_currency, j.salary_period,
    j.summary, j.description, j.responsibilities, j.requirements, j.benefits, j.skills,
    j.vacancies, j.status, j.is_featured, j.expires_at, j.created_by,
    j.created_at, j.updated_at,
    u.name AS creator_name,
    u.email AS creator_email,
    u.avatar AS creator_avatar,
    u.role AS creator_role,
    u.is_verified AS creator_is_verified,
    COALESCE((SELECT COUNT(*) FROM job_applications ja WHERE ja.job_id = j.id), 0)::TEXT AS applicants_count,
    CASE
      WHEN $${viewerParamIndex}::uuid IS NULL THEN FALSE
      ELSE EXISTS (
        SELECT 1 FROM job_applications ja2
        WHERE ja2.job_id = j.id AND ja2.applicant_id = $${viewerParamIndex}::uuid
      )
    END AS has_applied,
    CASE
      WHEN $${viewerParamIndex}::uuid IS NULL THEN FALSE
      ELSE EXISTS (
        SELECT 1 FROM saved_jobs sj
        WHERE sj.job_id = j.id AND sj.user_id = $${viewerParamIndex}::uuid
      )
    END AS is_saved
  `;
}

function resolveSortClause(sortBy: JobSortOption): string {
  switch (sortBy) {
    case 'closing_soon':
      return 'j.expires_at ASC, j.created_at DESC';
    case 'salary_high':
      return 'COALESCE(j.salary_max, j.salary_min, 0) DESC, j.created_at DESC';
    case 'salary_low':
      return 'COALESCE(j.salary_min, j.salary_max, 999999999) ASC, j.created_at DESC';
    case 'most_applied':
      return '(SELECT COUNT(*) FROM job_applications ja3 WHERE ja3.job_id = j.id) DESC, j.created_at DESC';
    case 'newest':
    default:
      return 'j.is_featured DESC, j.created_at DESC';
  }
}

export interface ListPublicJobsFilter {
  page: number;
  limit: number;
  search?: string;
  department?: string;
  workMode?: WorkMode;
  employmentType?: EmploymentType;
  experienceLevel?: ExperienceLevel;
  location?: string;
  minSalary?: number;
  maxSalary?: number;
  featured?: boolean;
  createdBy?: string;
  includeExpired?: boolean;
  sortBy: JobSortOption;
  viewerUserId: string | null;
}

export const jobRepository = {
  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const params: unknown[] = [slug];
    let sql = 'SELECT 1 FROM jobs WHERE slug = $1';
    if (excludeId) {
      params.push(excludeId);
      sql += ' AND id <> $2';
    }
    sql += ' LIMIT 1';
    const result = await pool.query(sql, params);
    return (result.rowCount ?? 0) > 0;
  },

  async create(data: CreateJobData, viewerUserId: string | null): Promise<Job> {
    const insertResult = await pool.query<{ id: string }>(
      `INSERT INTO jobs (
         slug, title, company_name, company_logo, company_website,
         department, location, work_mode, employment_type,
         experience_level, experience_label,
         salary_min, salary_max, salary_currency, salary_period,
         summary, description, responsibilities, requirements, benefits, skills,
         vacancies, status, is_featured, expires_at, created_by
       )
       VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9,
         $10, $11,
         $12, $13, $14, $15,
         $16, $17, $18, $19, $20, $21,
         $22, $23, $24, $25, $26
       )
       RETURNING id`,
      [
        data.slug,
        data.title,
        data.companyName,
        data.companyLogo,
        data.companyWebsite,
        data.department,
        data.location,
        data.workMode,
        data.employmentType,
        data.experienceLevel,
        data.experienceLabel,
        data.salaryMin,
        data.salaryMax,
        data.salaryCurrency,
        data.salaryPeriod,
        data.summary,
        data.description,
        data.responsibilities,
        data.requirements,
        data.benefits,
        data.skills,
        data.vacancies,
        data.status,
        data.isFeatured,
        data.expiresAt,
        data.createdBy,
      ],
    );

    const createdId = insertResult.rows[0]?.id;
    if (!createdId) {
      throw new Error('Failed to insert job');
    }
    const created = await this.findById(createdId, viewerUserId);
    if (!created) {
      throw new Error('Failed to load created job');
    }
    return created;
  },

  async findById(id: string, viewerUserId: string | null): Promise<Job | null> {
    const result = await pool.query<JobRow>(
      `SELECT ${buildJobSelectColumns(2)}
       FROM jobs j
       INNER JOIN users u ON u.id = j.created_by
       WHERE j.id = $1
       LIMIT 1`,
      [id, viewerUserId],
    );
    const row = result.rows[0];
    return row ? mapJobRow(row) : null;
  },

  async findBySlug(slug: string, viewerUserId: string | null): Promise<Job | null> {
    const result = await pool.query<JobRow>(
      `SELECT ${buildJobSelectColumns(2)}
       FROM jobs j
       INNER JOIN users u ON u.id = j.created_by
       WHERE j.slug = $1
       LIMIT 1`,
      [slug, viewerUserId],
    );
    const row = result.rows[0];
    return row ? mapJobRow(row) : null;
  },

  async listPublic(filter: ListPublicJobsFilter): Promise<{
    jobs: Job[];
    total: number;
    departments: string[];
  }> {
    const conditions: string[] = [];
    const filterParams: unknown[] = [];

    if (!filter.includeExpired) {
      conditions.push(`j.status = 'open' AND j.expires_at > NOW()`);
    } else {
      conditions.push(`j.status <> 'draft'`);
    }

    if (filter.search) {
      filterParams.push(`%${filter.search}%`);
      const idx = filterParams.length;
      conditions.push(
        `(j.title ILIKE $${idx} OR j.company_name ILIKE $${idx} OR j.department ILIKE $${idx} OR j.location ILIKE $${idx} OR j.summary ILIKE $${idx} OR EXISTS (SELECT 1 FROM unnest(j.skills) sk WHERE sk ILIKE $${idx}))`,
      );
    }

    if (filter.department) {
      filterParams.push(filter.department);
      conditions.push(`LOWER(j.department) = LOWER($${filterParams.length})`);
    }

    if (filter.workMode) {
      filterParams.push(filter.workMode);
      conditions.push(`j.work_mode = $${filterParams.length}`);
    }

    if (filter.employmentType) {
      filterParams.push(filter.employmentType);
      conditions.push(`j.employment_type = $${filterParams.length}`);
    }

    if (filter.experienceLevel) {
      filterParams.push(filter.experienceLevel);
      conditions.push(`j.experience_level = $${filterParams.length}`);
    }

    if (filter.location) {
      filterParams.push(`%${filter.location}%`);
      conditions.push(`j.location ILIKE $${filterParams.length}`);
    }

    if (filter.minSalary !== undefined) {
      filterParams.push(filter.minSalary);
      conditions.push(`COALESCE(j.salary_max, j.salary_min, 0) >= $${filterParams.length}`);
    }

    if (filter.maxSalary !== undefined) {
      filterParams.push(filter.maxSalary);
      conditions.push(`COALESCE(j.salary_min, j.salary_max, 0) <= $${filterParams.length}`);
    }

    if (filter.featured !== undefined) {
      filterParams.push(filter.featured);
      conditions.push(`j.is_featured = $${filterParams.length}`);
    }

    if (filter.createdBy) {
      filterParams.push(filter.createdBy);
      conditions.push(`j.created_by = $${filterParams.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (filter.page - 1) * filter.limit;
    const orderByClause = resolveSortClause(filter.sortBy);

    const viewerIdx = filterParams.length + 1;
    const limitIdx = filterParams.length + 2;
    const offsetIdx = filterParams.length + 3;

    const [rowsResult, countResult, deptResult] = await Promise.all([
      pool.query<JobRow>(
        `SELECT ${buildJobSelectColumns(viewerIdx)}
         FROM jobs j
         INNER JOIN users u ON u.id = j.created_by
         ${whereClause}
         ORDER BY ${orderByClause}
         LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        [...filterParams, filter.viewerUserId, filter.limit, offset],
      ),
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::TEXT AS total FROM jobs j ${whereClause}`,
        filterParams,
      ),
      pool.query<{ department: string }>(
        `SELECT DISTINCT department FROM jobs WHERE status = 'open' AND expires_at > NOW() ORDER BY department ASC`,
      ),
    ]);

    return {
      jobs: rowsResult.rows.map(mapJobRow),
      total: Number(countResult.rows[0]?.total ?? 0),
      departments: deptResult.rows.map((r) => r.department),
    };
  },

  async listManaged(options: {
    ownerUserId: string | null;
    viewerUserId: string;
    page: number;
    limit: number;
    search?: string;
    status?: 'open' | 'closed' | 'draft' | 'expired';
  }): Promise<{ jobs: Job[]; total: number; stats: PostedJobsStats }> {
    const baseConditions: string[] = [];
    const baseParams: unknown[] = [];

    if (options.ownerUserId) {
      baseParams.push(options.ownerUserId);
      baseConditions.push(`j.created_by = $${baseParams.length}`);
    }

    const baseWhere = baseConditions.length > 0 ? `WHERE ${baseConditions.join(' AND ')}` : '';

    const conditions = [...baseConditions];
    const params = [...baseParams];

    if (options.search) {
      params.push(`%${options.search}%`);
      const idx = params.length;
      conditions.push(
        `(j.title ILIKE $${idx} OR j.company_name ILIKE $${idx} OR j.department ILIKE $${idx} OR j.location ILIKE $${idx})`,
      );
    }

    if (options.status === 'open') {
      conditions.push(`j.status = 'open' AND j.expires_at > NOW()`);
    } else if (options.status === 'expired') {
      conditions.push(`j.status = 'open' AND j.expires_at <= NOW()`);
    } else if (options.status === 'closed' || options.status === 'draft') {
      params.push(options.status);
      conditions.push(`j.status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (options.page - 1) * options.limit;

    const viewerIdx = params.length + 1;
    const limitIdx = params.length + 2;
    const offsetIdx = params.length + 3;

    const [rowsResult, countResult, statsResult] = await Promise.all([
      pool.query<JobRow>(
        `SELECT ${buildJobSelectColumns(viewerIdx)}
         FROM jobs j
         INNER JOIN users u ON u.id = j.created_by
         ${whereClause}
         ORDER BY j.created_at DESC
         LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        [...params, options.viewerUserId, options.limit, offset],
      ),
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::TEXT AS total FROM jobs j ${whereClause}`,
        params,
      ),
      pool.query<{
        total: string;
        open_count: string;
        expired_count: string;
        closed_count: string;
        draft_count: string;
        total_applications: string;
      }>(
        `SELECT
           COUNT(*)::TEXT AS total,
           COUNT(*) FILTER (WHERE j.status = 'open' AND j.expires_at > NOW())::TEXT AS open_count,
           COUNT(*) FILTER (WHERE j.status = 'open' AND j.expires_at <= NOW())::TEXT AS expired_count,
           COUNT(*) FILTER (WHERE j.status = 'closed')::TEXT AS closed_count,
           COUNT(*) FILTER (WHERE j.status = 'draft')::TEXT AS draft_count,
           COALESCE(
             (SELECT COUNT(*) FROM job_applications ja INNER JOIN jobs j2 ON j2.id = ja.job_id ${baseWhere.replace(/j\./g, 'j2.')}),
             0
           )::TEXT AS total_applications
         FROM jobs j
         ${baseWhere}`,
        baseParams,
      ),
    ]);

    const s = statsResult.rows[0];
    return {
      jobs: rowsResult.rows.map(mapJobRow),
      total: Number(countResult.rows[0]?.total ?? 0),
      stats: {
        total: Number(s?.total ?? 0),
        openCount: Number(s?.open_count ?? 0),
        expiredCount: Number(s?.expired_count ?? 0),
        closedCount: Number(s?.closed_count ?? 0),
        draftCount: Number(s?.draft_count ?? 0),
        totalApplications: Number(s?.total_applications ?? 0),
      },
    };
  },

  async update(id: string, data: UpdateJobData, viewerUserId: string | null): Promise<Job | null> {
    const sets: string[] = [];
    const values: unknown[] = [];

    const addField = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };

    if (data.slug !== undefined) addField('slug', data.slug);
    if (data.title !== undefined) addField('title', data.title);
    if (data.companyName !== undefined) addField('company_name', data.companyName);
    if (data.companyLogo !== undefined) addField('company_logo', data.companyLogo);
    if (data.companyWebsite !== undefined) addField('company_website', data.companyWebsite);
    if (data.department !== undefined) addField('department', data.department);
    if (data.location !== undefined) addField('location', data.location);
    if (data.workMode !== undefined) addField('work_mode', data.workMode);
    if (data.employmentType !== undefined) addField('employment_type', data.employmentType);
    if (data.experienceLevel !== undefined) addField('experience_level', data.experienceLevel);
    if (data.experienceLabel !== undefined) addField('experience_label', data.experienceLabel);
    if (data.salaryMin !== undefined) addField('salary_min', data.salaryMin);
    if (data.salaryMax !== undefined) addField('salary_max', data.salaryMax);
    if (data.salaryCurrency !== undefined) addField('salary_currency', data.salaryCurrency);
    if (data.salaryPeriod !== undefined) addField('salary_period', data.salaryPeriod);
    if (data.summary !== undefined) addField('summary', data.summary);
    if (data.description !== undefined) addField('description', data.description);
    if (data.responsibilities !== undefined) addField('responsibilities', data.responsibilities);
    if (data.requirements !== undefined) addField('requirements', data.requirements);
    if (data.benefits !== undefined) addField('benefits', data.benefits);
    if (data.skills !== undefined) addField('skills', data.skills);
    if (data.vacancies !== undefined) addField('vacancies', data.vacancies);
    if (data.status !== undefined) addField('status', data.status);
    if (data.isFeatured !== undefined) addField('is_featured', data.isFeatured);
    if (data.expiresAt !== undefined) addField('expires_at', data.expiresAt);

    if (sets.length === 0) {
      return this.findById(id, viewerUserId);
    }

    values.push(id);
    const updated = await pool.query<{ id: string }>(
      `UPDATE jobs SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING id`,
      values,
    );

    if ((updated.rowCount ?? 0) === 0) {
      return null;
    }

    return this.findById(id, viewerUserId);
  },

  async remove(id: string): Promise<boolean> {
    const result = await pool.query('DELETE FROM jobs WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  },

  async toggleSave(userId: string, jobId: string): Promise<boolean> {
    const existing = await pool.query<{ id: string }>(
      'SELECT id FROM saved_jobs WHERE user_id = $1 AND job_id = $2 LIMIT 1',
      [userId, jobId],
    );

    if ((existing.rowCount ?? 0) > 0) {
      await pool.query('DELETE FROM saved_jobs WHERE user_id = $1 AND job_id = $2', [
        userId,
        jobId,
      ]);
      return false;
    }

    await pool.query(
      'INSERT INTO saved_jobs (user_id, job_id) VALUES ($1, $2) ON CONFLICT (user_id, job_id) DO NOTHING',
      [userId, jobId],
    );
    return true;
  },

  async listSavedJobs(userId: string): Promise<Job[]> {
    const result = await pool.query<JobRow>(
      `SELECT ${buildJobSelectColumns(1)}
       FROM saved_jobs sj_filter
       INNER JOIN jobs j ON j.id = sj_filter.job_id
       INNER JOIN users u ON u.id = j.created_by
       WHERE sj_filter.user_id = $1
       ORDER BY sj_filter.created_at DESC`,
      [userId],
    );
    return result.rows.map(mapJobRow);
  },

  async findApplicationByJobAndApplicant(
    jobId: string,
    applicantId: string,
  ): Promise<JobApplication | null> {
    const result = await pool.query<JobApplicationRow>(
      `SELECT
         ja.*,
         u.name AS applicant_name,
         u.email AS applicant_email,
         u.phone AS applicant_phone,
         u.avatar AS applicant_avatar,
         u.is_verified AS applicant_is_verified
       FROM job_applications ja
       INNER JOIN users u ON u.id = ja.applicant_id
       WHERE ja.job_id = $1 AND ja.applicant_id = $2
       LIMIT 1`,
      [jobId, applicantId],
    );
    const row = result.rows[0];
    return row ? mapApplicationRow(row) : null;
  },

  async createApplication(data: CreateJobApplicationData): Promise<JobApplication> {
    const insertResult = await pool.query<{ id: string }>(
      `INSERT INTO job_applications (
         job_id, applicant_id, full_name, email, phone,
         resume_url, resume_file_name, portfolio_url, linkedin_url,
         expected_salary, years_of_experience, cover_letter
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [
        data.jobId,
        data.applicantId,
        data.fullName,
        data.email,
        data.phone,
        data.resumeUrl,
        data.resumeFileName,
        data.portfolioUrl,
        data.linkedinUrl,
        data.expectedSalary,
        data.yearsOfExperience,
        data.coverLetter,
      ],
    );

    const createdId = insertResult.rows[0]?.id;
    if (!createdId) {
      throw new Error('Failed to create job application');
    }

    const loaded = await this.findApplicationById(createdId);
    if (!loaded) {
      throw new Error('Failed to load created job application');
    }
    return loaded;
  },

  async findApplicationById(applicationId: string): Promise<JobApplication | null> {
    const result = await pool.query<JobApplicationRow>(
      `SELECT
         ja.*,
         u.name AS applicant_name,
         u.email AS applicant_email,
         u.phone AS applicant_phone,
         u.avatar AS applicant_avatar,
         u.is_verified AS applicant_is_verified,
         j.slug AS job_slug,
         j.title AS job_title,
         j.company_name AS job_company_name,
         j.company_logo AS job_company_logo,
         j.department AS job_department,
         j.location AS job_location,
         j.work_mode AS job_work_mode,
         j.employment_type AS job_employment_type,
         j.status AS job_status,
         j.expires_at AS job_expires_at
       FROM job_applications ja
       INNER JOIN users u ON u.id = ja.applicant_id
       INNER JOIN jobs j ON j.id = ja.job_id
       WHERE ja.id = $1
       LIMIT 1`,
      [applicationId],
    );
    const row = result.rows[0];
    return row ? mapApplicationRow(row) : null;
  },

  async listApplicationsForJob(options: {
    jobId: string;
    page: number;
    limit: number;
    status?: JobApplicationStatus;
    search?: string;
  }): Promise<{
    applications: JobApplication[];
    total: number;
    stats: JobApplicationsStats;
  }> {
    const conditions: string[] = ['ja.job_id = $1'];
    const params: unknown[] = [options.jobId];

    if (options.status) {
      params.push(options.status);
      conditions.push(`ja.status = $${params.length}`);
    }

    if (options.search) {
      params.push(`%${options.search}%`);
      const idx = params.length;
      conditions.push(
        `(ja.full_name ILIKE $${idx} OR ja.email ILIKE $${idx} OR COALESCE(ja.phone, '') ILIKE $${idx} OR ja.cover_letter ILIKE $${idx})`,
      );
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const offset = (options.page - 1) * options.limit;
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const [rowsResult, countResult, statsResult] = await Promise.all([
      pool.query<JobApplicationRow>(
        `SELECT
           ja.*,
           u.name AS applicant_name,
           u.email AS applicant_email,
           u.phone AS applicant_phone,
           u.avatar AS applicant_avatar,
           u.is_verified AS applicant_is_verified
         FROM job_applications ja
         INNER JOIN users u ON u.id = ja.applicant_id
         ${whereClause}
         ORDER BY ja.created_at DESC
         LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        [...params, options.limit, offset],
      ),
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::TEXT AS total FROM job_applications ja ${whereClause}`,
        params,
      ),
      pool.query<{
        total: string;
        pending_count: string;
        reviewed_count: string;
        shortlisted_count: string;
        interview_count: string;
        hired_count: string;
        rejected_count: string;
      }>(
        `SELECT
           COUNT(*)::TEXT AS total,
           COUNT(*) FILTER (WHERE status = 'pending')::TEXT AS pending_count,
           COUNT(*) FILTER (WHERE status = 'reviewed')::TEXT AS reviewed_count,
           COUNT(*) FILTER (WHERE status = 'shortlisted')::TEXT AS shortlisted_count,
           COUNT(*) FILTER (WHERE status = 'interview')::TEXT AS interview_count,
           COUNT(*) FILTER (WHERE status = 'hired')::TEXT AS hired_count,
           COUNT(*) FILTER (WHERE status = 'rejected')::TEXT AS rejected_count
         FROM job_applications
         WHERE job_id = $1`,
        [options.jobId],
      ),
    ]);

    const s = statsResult.rows[0];
    return {
      applications: rowsResult.rows.map(mapApplicationRow),
      total: Number(countResult.rows[0]?.total ?? 0),
      stats: {
        total: Number(s?.total ?? 0),
        pendingCount: Number(s?.pending_count ?? 0),
        reviewedCount: Number(s?.reviewed_count ?? 0),
        shortlistedCount: Number(s?.shortlisted_count ?? 0),
        interviewCount: Number(s?.interview_count ?? 0),
        hiredCount: Number(s?.hired_count ?? 0),
        rejectedCount: Number(s?.rejected_count ?? 0),
      },
    };
  },

  async listApplicationsByApplicant(options: {
    applicantId: string;
    page: number;
    limit: number;
    status?: JobApplicationStatus;
  }): Promise<{ applications: JobApplication[]; total: number }> {
    const conditions: string[] = ['ja.applicant_id = $1'];
    const params: unknown[] = [options.applicantId];

    if (options.status) {
      params.push(options.status);
      conditions.push(`ja.status = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const offset = (options.page - 1) * options.limit;
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const [rowsResult, countResult] = await Promise.all([
      pool.query<JobApplicationRow>(
        `SELECT
           ja.*,
           u.name AS applicant_name,
           u.email AS applicant_email,
           u.phone AS applicant_phone,
           u.avatar AS applicant_avatar,
           u.is_verified AS applicant_is_verified,
           j.slug AS job_slug,
           j.title AS job_title,
           j.company_name AS job_company_name,
           j.company_logo AS job_company_logo,
           j.department AS job_department,
           j.location AS job_location,
           j.work_mode AS job_work_mode,
           j.employment_type AS job_employment_type,
           j.status AS job_status,
           j.expires_at AS job_expires_at
         FROM job_applications ja
         INNER JOIN users u ON u.id = ja.applicant_id
         INNER JOIN jobs j ON j.id = ja.job_id
         ${whereClause}
         ORDER BY ja.created_at DESC
         LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
        [...params, options.limit, offset],
      ),
      pool.query<{ total: string }>(
        `SELECT COUNT(*)::TEXT AS total FROM job_applications ja ${whereClause}`,
        params,
      ),
    ]);

    return {
      applications: rowsResult.rows.map(mapApplicationRow),
      total: Number(countResult.rows[0]?.total ?? 0),
    };
  },

  async updateApplication(
    jobId: string,
    applicationId: string,
    data: UpdateJobApplicationData,
  ): Promise<JobApplication | null> {
    const sets: string[] = [];
    const values: unknown[] = [];

    if (data.status !== undefined) {
      values.push(data.status);
      sets.push(`status = $${values.length}`);
    }

    if (data.reviewerNote !== undefined) {
      values.push(data.reviewerNote);
      sets.push(`reviewer_note = $${values.length}`);
    }

    if (sets.length === 0) {
      return this.findApplicationById(applicationId);
    }

    values.push(applicationId, jobId);
    const updated = await pool.query<{ id: string }>(
      `UPDATE job_applications
       SET ${sets.join(', ')}
       WHERE id = $${values.length - 1} AND job_id = $${values.length}
       RETURNING id`,
      values,
    );

    if ((updated.rowCount ?? 0) === 0) {
      return null;
    }

    return this.findApplicationById(applicationId);
  },
};
