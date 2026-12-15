import crypto from 'node:crypto';
import type { UserRole } from '../../types/express';
import { ApiError } from '../../utils/ApiError';
import { mapPgError } from '../../utils/pgErrors';
import { jobRepository } from './job.repository';
import type {
  ApplyJobInput,
  CreateJobInput,
  ListJobApplicationsQuery,
  ListJobsQuery,
  ListMyApplicationsQuery,
  ListMyPostedQuery,
  UpdateApplicationInput,
  UpdateJobInput,
} from './job.schema';
import type {
  ExperienceLevel,
  Job,
  JobApplication,
  JobApplicationsStats,
  JobPaginationMeta,
  PostedJobsStats,
  UpdateJobData,
} from './job.types';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface JobActor {
  id: string;
  role: UserRole;
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
  return base || `job-${crypto.randomBytes(3).toString('hex')}`;
}

function defaultExperienceLabel(level: ExperienceLevel): string {
  switch (level) {
    case 'entry':
      return '0-2 yrs';
    case 'mid':
      return '2-4 yrs';
    case 'senior':
      return '4+ yrs';
    case 'lead':
      return '6+ yrs';
  }
}

async function ensureUniqueSlug(desired: string, excludeId?: string): Promise<string> {
  const normalized = slugify(desired);
  if (!(await jobRepository.slugExists(normalized, excludeId))) {
    return normalized;
  }

  for (let attempt = 2; attempt <= 6; attempt += 1) {
    const candidate = `${normalized.slice(0, 165)}-${attempt}`;
    if (!(await jobRepository.slugExists(candidate, excludeId))) {
      return candidate;
    }
  }

  const suffix = crypto.randomBytes(3).toString('hex');
  return `${normalized.slice(0, 165)}-${suffix}`;
}

function resolveExpiryDate(
  expiresAt?: string,
  expiresInDays?: number,
  required = false,
): Date | undefined {
  if (expiresAt) {
    const parsed = new Date(expiresAt);
    if (Number.isNaN(parsed.getTime())) {
      throw ApiError.badRequest('Invalid expiry date');
    }
    if (parsed.getTime() <= Date.now()) {
      throw ApiError.badRequest('Expiry date must be in the future');
    }
    return parsed;
  }

  if (expiresInDays !== undefined) {
    return new Date(Date.now() + expiresInDays * 86_400_000);
  }

  if (required) {
    return new Date(Date.now() + 30 * 86_400_000);
  }

  return undefined;
}

function assertJobManagementPermission(job: Job, actor: JobActor): void {
  if (job.createdBy !== actor.id && actor.role !== 'admin') {
    throw ApiError.forbidden('Only the job creator or an administrator can perform this action');
  }
}

function buildMeta(page: number, limit: number, total: number): JobPaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / limit),
  };
}

export const jobService = {
  async createJob(input: CreateJobInput, actor: JobActor): Promise<Job> {
    const desiredSlug = input.slug || `${input.title}-${input.companyName}`;
    const slug = await ensureUniqueSlug(desiredSlug);
    const expiresAt = resolveExpiryDate(input.expiresAt, input.expiresInDays, true)!;
    const isFeatured = actor.role === 'admin' ? Boolean(input.isFeatured) : false;

    try {
      return await jobRepository.create(
        {
          slug,
          title: input.title,
          companyName: input.companyName,
          companyLogo: input.companyLogo ?? null,
          companyWebsite: input.companyWebsite ?? null,
          department: input.department,
          location: input.location,
          workMode: input.workMode,
          employmentType: input.employmentType,
          experienceLevel: input.experienceLevel,
          experienceLabel: input.experienceLabel ?? defaultExperienceLabel(input.experienceLevel),
          salaryMin: input.salaryMin ?? null,
          salaryMax: input.salaryMax ?? null,
          salaryCurrency: input.salaryCurrency,
          salaryPeriod: input.salaryPeriod,
          summary: input.summary,
          description: input.description,
          responsibilities: input.responsibilities ?? [],
          requirements: input.requirements ?? [],
          benefits: input.benefits ?? [],
          skills: input.skills ?? [],
          vacancies: input.vacancies,
          status: input.status,
          isFeatured,
          expiresAt,
          createdBy: actor.id,
        },
        actor.id,
      );
    } catch (err: unknown) {
      const mapped = mapPgError(err);
      if (mapped) {
        throw mapped;
      }
      throw err;
    }
  },

  async listPublicJobs(
    query: ListJobsQuery,
    viewer: JobActor | null,
  ): Promise<{ jobs: Job[]; departments: string[]; meta: JobPaginationMeta }> {
    const searchTerm = query.search ?? query.q;
    const { jobs, total, departments } = await jobRepository.listPublic({
      page: query.page,
      limit: query.limit,
      search: searchTerm,
      department: query.department,
      workMode: query.workMode,
      employmentType: query.employmentType,
      experienceLevel: query.experienceLevel,
      location: query.location,
      minSalary: query.minSalary,
      maxSalary: query.maxSalary,
      featured: query.featured,
      createdBy: query.createdBy,
      includeExpired: Boolean(query.includeExpired),
      sortBy: query.sortBy,
      viewerUserId: viewer?.id ?? null,
    });

    return {
      jobs,
      departments,
      meta: buildMeta(query.page, query.limit, total),
    };
  },

  async listManagedJobs(
    query: ListMyPostedQuery,
    actor: JobActor,
  ): Promise<{ jobs: Job[]; stats: PostedJobsStats; meta: JobPaginationMeta }> {
    const ownerUserId = actor.role === 'admin' && query.scope === 'all' ? null : actor.id;
    const { jobs, total, stats } = await jobRepository.listManaged({
      ownerUserId,
      viewerUserId: actor.id,
      page: query.page,
      limit: query.limit,
      search: query.search,
      status: query.status,
    });

    return {
      jobs,
      stats,
      meta: buildMeta(query.page, query.limit, total),
    };
  },

  async getJobByIdOrSlug(idOrSlug: string, viewer: JobActor | null): Promise<Job> {
    const viewerId = viewer?.id ?? null;
    const job = UUID_REGEX.test(idOrSlug)
      ? await jobRepository.findById(idOrSlug, viewerId)
      : await jobRepository.findBySlug(idOrSlug.toLowerCase(), viewerId);

    if (!job) {
      throw ApiError.notFound('Job posting not found');
    }

    if (job.status === 'draft' && job.createdBy !== viewer?.id && viewer?.role !== 'admin') {
      throw ApiError.notFound('Job posting not found');
    }

    return job;
  },

  async updateJob(id: string, input: UpdateJobInput, actor: JobActor): Promise<Job> {
    const existing = await jobRepository.findById(id, actor.id);
    if (!existing) {
      throw ApiError.notFound('Job posting not found');
    }

    assertJobManagementPermission(existing, actor);

    const effectiveMin = input.salaryMin !== undefined ? input.salaryMin : existing.salaryMin;
    const effectiveMax = input.salaryMax !== undefined ? input.salaryMax : existing.salaryMax;
    if (effectiveMin !== null && effectiveMax !== null && effectiveMax < effectiveMin) {
      throw ApiError.badRequest('Maximum salary must be greater than or equal to minimum salary');
    }

    const updateData: UpdateJobData = {};

    if (input.slug !== undefined) {
      updateData.slug = await ensureUniqueSlug(input.slug, id);
    }
    if (input.title !== undefined) updateData.title = input.title;
    if (input.companyName !== undefined) updateData.companyName = input.companyName;
    if (input.companyLogo !== undefined) updateData.companyLogo = input.companyLogo;
    if (input.companyWebsite !== undefined) updateData.companyWebsite = input.companyWebsite;
    if (input.department !== undefined) updateData.department = input.department;
    if (input.location !== undefined) updateData.location = input.location;
    if (input.workMode !== undefined) updateData.workMode = input.workMode;
    if (input.employmentType !== undefined) updateData.employmentType = input.employmentType;
    if (input.experienceLevel !== undefined) updateData.experienceLevel = input.experienceLevel;
    if (input.experienceLabel !== undefined) updateData.experienceLabel = input.experienceLabel;
    if (input.salaryMin !== undefined) updateData.salaryMin = input.salaryMin;
    if (input.salaryMax !== undefined) updateData.salaryMax = input.salaryMax;
    if (input.salaryCurrency !== undefined) updateData.salaryCurrency = input.salaryCurrency;
    if (input.salaryPeriod !== undefined) updateData.salaryPeriod = input.salaryPeriod;
    if (input.summary !== undefined) updateData.summary = input.summary;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.responsibilities !== undefined) updateData.responsibilities = input.responsibilities;
    if (input.requirements !== undefined) updateData.requirements = input.requirements;
    if (input.benefits !== undefined) updateData.benefits = input.benefits;
    if (input.skills !== undefined) updateData.skills = input.skills;
    if (input.vacancies !== undefined) updateData.vacancies = input.vacancies;
    if (input.status !== undefined) updateData.status = input.status;
    if (input.isFeatured !== undefined && actor.role === 'admin') {
      updateData.isFeatured = input.isFeatured;
    }

    const nextExpiry = resolveExpiryDate(input.expiresAt, input.expiresInDays, false);
    if (nextExpiry) {
      updateData.expiresAt = nextExpiry;
    }

    const updated = await jobRepository.update(id, updateData, actor.id);
    if (!updated) {
      throw ApiError.notFound('Job posting not found');
    }
    return updated;
  },

  async deleteJob(id: string, actor: JobActor): Promise<void> {
    const existing = await jobRepository.findById(id, actor.id);
    if (!existing) {
      throw ApiError.notFound('Job posting not found');
    }

    assertJobManagementPermission(existing, actor);

    const deleted = await jobRepository.remove(id);
    if (!deleted) {
      throw ApiError.notFound('Job posting not found');
    }
  },

  async toggleSaveJob(jobId: string, actor: JobActor): Promise<{ jobId: string; saved: boolean }> {
    const existing = await jobRepository.findById(jobId, actor.id);
    if (!existing) {
      throw ApiError.notFound('Job posting not found');
    }

    const saved = await jobRepository.toggleSave(actor.id, jobId);
    return { jobId, saved };
  },

  async listSavedJobs(actor: JobActor): Promise<Job[]> {
    return jobRepository.listSavedJobs(actor.id);
  },

  async applyToJob(jobId: string, input: ApplyJobInput, actor: JobActor): Promise<JobApplication> {
    const job = await jobRepository.findById(jobId, actor.id);
    if (!job) {
      throw ApiError.notFound('Job posting not found');
    }

    if (job.status !== 'open') {
      throw ApiError.badRequest(
        'This job posting is currently closed and not accepting applications',
      );
    }

    if (job.isExpired) {
      throw ApiError.badRequest(
        'This job posting has expired and is no longer accepting applications',
      );
    }

    if (job.createdBy === actor.id) {
      throw ApiError.badRequest('You cannot apply to a job posting that you created');
    }

    const duplicate = await jobRepository.findApplicationByJobAndApplicant(jobId, actor.id);
    if (duplicate) {
      throw ApiError.conflict('You have already applied for this job');
    }

    try {
      return await jobRepository.createApplication({
        jobId,
        applicantId: actor.id,
        fullName: input.fullName,
        email: input.email,
        phone: input.phone ?? null,
        resumeUrl: input.resumeUrl,
        resumeFileName: input.resumeFileName ?? null,
        portfolioUrl: input.portfolioUrl ?? null,
        linkedinUrl: input.linkedinUrl ?? null,
        expectedSalary: input.expectedSalary ?? null,
        yearsOfExperience: input.yearsOfExperience ?? null,
        coverLetter: input.coverLetter,
      });
    } catch (err: unknown) {
      const mapped = mapPgError(err);
      if (mapped) {
        throw mapped;
      }
      throw err;
    }
  },

  async listJobApplications(
    jobId: string,
    query: ListJobApplicationsQuery,
    actor: JobActor,
  ): Promise<{
    job: Job;
    applications: JobApplication[];
    stats: JobApplicationsStats;
    meta: JobPaginationMeta;
  }> {
    const job = await jobRepository.findById(jobId, actor.id);
    if (!job) {
      throw ApiError.notFound('Job posting not found');
    }

    assertJobManagementPermission(job, actor);

    const { applications, total, stats } = await jobRepository.listApplicationsForJob({
      jobId,
      page: query.page,
      limit: query.limit,
      status: query.status,
      search: query.search,
    });

    return {
      job,
      applications,
      stats,
      meta: buildMeta(query.page, query.limit, total),
    };
  },

  async listMyApplications(
    query: ListMyApplicationsQuery,
    actor: JobActor,
  ): Promise<{ applications: JobApplication[]; meta: JobPaginationMeta }> {
    const { applications, total } = await jobRepository.listApplicationsByApplicant({
      applicantId: actor.id,
      page: query.page,
      limit: query.limit,
      status: query.status,
    });

    return {
      applications,
      meta: buildMeta(query.page, query.limit, total),
    };
  },

  async updateJobApplication(
    jobId: string,
    applicationId: string,
    input: UpdateApplicationInput,
    actor: JobActor,
  ): Promise<JobApplication> {
    const job = await jobRepository.findById(jobId, actor.id);
    if (!job) {
      throw ApiError.notFound('Job posting not found');
    }

    assertJobManagementPermission(job, actor);

    const updated = await jobRepository.updateApplication(jobId, applicationId, {
      status: input.status,
      reviewerNote: input.reviewerNote,
    });

    if (!updated) {
      throw ApiError.notFound('Job application not found');
    }

    return updated;
  },
};
