import { z } from 'zod';

const workModeEnum = z.enum(['remote', 'hybrid', 'onsite']);
const employmentTypeEnum = z.enum(['full_time', 'part_time', 'contract', 'internship']);
const experienceLevelEnum = z.enum(['entry', 'mid', 'senior', 'lead']);
const salaryCurrencyEnum = z.enum(['USD', 'BDT', 'EUR']);
const salaryPeriodEnum = z.enum(['year', 'month', 'hour']);
const jobStatusEnum = z.enum(['open', 'closed', 'draft']);
const filterStatusEnum = z.enum(['open', 'closed', 'draft', 'expired']);
const applicationStatusEnum = z.enum([
  'pending',
  'reviewed',
  'shortlisted',
  'interview',
  'hired',
  'rejected',
]);
const jobSortEnum = z.enum(['newest', 'closing_soon', 'salary_high', 'salary_low', 'most_applied']);

function parseStringArrayInput(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter(Boolean);
        }
      } catch {
        // Fallback to newline/comma splitting below
      }
    }
    return trimmed
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

const optionalUrlField = z
  .string()
  .trim()
  .max(500, 'URL is too long')
  .transform((v) => (v.length > 0 ? v : null))
  .refine(
    (v) => v === null || /^https?:\/\/.+/i.test(v) || v.startsWith('/'),
    'Must be a valid http(s) URL',
  )
  .nullable()
  .optional();

const requiredResumeUrlField = z
  .string()
  .trim()
  .min(1, 'Please upload your CV/Resume or provide a valid resume link')
  .max(600, 'Resume URL is too long')
  .refine(
    (v) => /^https?:\/\/.+/i.test(v) || v.startsWith('/api/v1/uploads/resumes/'),
    'Resume URL must be an uploaded file or a valid http(s) URL',
  );

const optionalNumberField = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}, z.number().min(0, 'Value must be 0 or greater').max(100_000_000).nullable().optional());

const optionalBooleanField = z.preprocess((val) => {
  if (val === 'true' || val === true) return true;
  if (val === 'false' || val === false) return false;
  return val;
}, z.boolean().optional());

const stringArrayField = (maxItems: number, maxLength: number) =>
  z.preprocess(
    (val) => (val === undefined ? undefined : parseStringArrayInput(val)),
    z.array(z.string().min(1).max(maxLength)).max(maxItems).optional(),
  );

const expiresAtField = z
  .string()
  .trim()
  .transform((v) => (v.length > 0 ? v : undefined))
  .refine((v) => v === undefined || !Number.isNaN(Date.parse(v)), 'Invalid expiry date format')
  .optional();

const expiresInDaysField = z.preprocess((val) => {
  if (val === '' || val === null || val === undefined) return undefined;
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}, z.number().int().min(1, 'Expiry must be at least 1 day').max(180, 'Expiry cannot exceed 180 days').optional());

export const createJobBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Job title must be at least 3 characters')
      .max(160, 'Job title must be at most 160 characters'),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        'Slug can only contain lowercase letters, numbers, and hyphens',
      )
      .max(180)
      .optional(),
    companyName: z
      .string()
      .trim()
      .min(2, 'Company name must be at least 2 characters')
      .max(120, 'Company name must be at most 120 characters'),
    companyLogo: optionalUrlField,
    companyWebsite: optionalUrlField,
    department: z
      .string()
      .trim()
      .min(2, 'Department is required')
      .max(60, 'Department must be at most 60 characters'),
    location: z
      .string()
      .trim()
      .min(2, 'Location is required')
      .max(140, 'Location must be at most 140 characters'),
    workMode: workModeEnum.default('remote'),
    employmentType: employmentTypeEnum.default('full_time'),
    experienceLevel: experienceLevelEnum.default('mid'),
    experienceLabel: z
      .string()
      .trim()
      .max(60)
      .transform((v) => (v.length > 0 ? v : undefined))
      .optional(),
    salaryMin: optionalNumberField,
    salaryMax: optionalNumberField,
    salaryCurrency: salaryCurrencyEnum.default('BDT'),
    salaryPeriod: salaryPeriodEnum.default('year'),
    summary: z
      .string()
      .trim()
      .min(15, 'Short summary must be at least 15 characters')
      .max(400, 'Short summary must be at most 400 characters'),
    description: z
      .string()
      .trim()
      .min(30, 'Job description must be at least 30 characters')
      .max(10000, 'Job description is too long'),
    responsibilities: stringArrayField(20, 300),
    requirements: stringArrayField(20, 300),
    benefits: stringArrayField(20, 200),
    skills: stringArrayField(15, 50),
    vacancies: z.coerce.number().int().min(1).max(500).default(1),
    status: jobStatusEnum.default('open'),
    isFeatured: optionalBooleanField,
    expiresAt: expiresAtField,
    expiresInDays: expiresInDaysField,
  })
  .refine(
    (data) =>
      data.salaryMin === null ||
      data.salaryMin === undefined ||
      data.salaryMax === null ||
      data.salaryMax === undefined ||
      data.salaryMax >= data.salaryMin,
    {
      message: 'Maximum salary must be greater than or equal to minimum salary',
      path: ['salaryMax'],
    },
  );

export const updateJobBodySchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid slug format')
      .max(180)
      .optional(),
    companyName: z.string().trim().min(2).max(120).optional(),
    companyLogo: optionalUrlField,
    companyWebsite: optionalUrlField,
    department: z.string().trim().min(2).max(60).optional(),
    location: z.string().trim().min(2).max(140).optional(),
    workMode: workModeEnum.optional(),
    employmentType: employmentTypeEnum.optional(),
    experienceLevel: experienceLevelEnum.optional(),
    experienceLabel: z.string().trim().min(1).max(60).optional(),
    salaryMin: optionalNumberField,
    salaryMax: optionalNumberField,
    salaryCurrency: salaryCurrencyEnum.optional(),
    salaryPeriod: salaryPeriodEnum.optional(),
    summary: z.string().trim().min(15).max(400).optional(),
    description: z.string().trim().min(30).max(10000).optional(),
    responsibilities: stringArrayField(20, 300),
    requirements: stringArrayField(20, 300),
    benefits: stringArrayField(20, 200),
    skills: stringArrayField(15, 50),
    vacancies: z.coerce.number().int().min(1).max(500).optional(),
    status: jobStatusEnum.optional(),
    isFeatured: optionalBooleanField,
    expiresAt: expiresAtField,
    expiresInDays: expiresInDaysField,
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided to update',
  })
  .refine(
    (data) =>
      data.salaryMin === null ||
      data.salaryMin === undefined ||
      data.salaryMax === null ||
      data.salaryMax === undefined ||
      data.salaryMax >= data.salaryMin,
    {
      message: 'Maximum salary must be greater than or equal to minimum salary',
      path: ['salaryMax'],
    },
  );

export const applyJobBodySchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name must be at most 120 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255)
    .pipe(z.email('Please enter a valid email address')),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone number must be at most 30 characters')
    .transform((v) => (v.length > 0 ? v : null))
    .nullable()
    .optional(),
  resumeUrl: requiredResumeUrlField,
  resumeFileName: z
    .string()
    .trim()
    .max(255)
    .transform((v) => (v.length > 0 ? v : null))
    .nullable()
    .optional(),
  portfolioUrl: optionalUrlField,
  linkedinUrl: optionalUrlField,
  expectedSalary: z
    .string()
    .trim()
    .max(80)
    .transform((v) => (v.length > 0 ? v : null))
    .nullable()
    .optional(),
  yearsOfExperience: z
    .string()
    .trim()
    .max(40)
    .transform((v) => (v.length > 0 ? v : null))
    .nullable()
    .optional(),
  coverLetter: z
    .string()
    .trim()
    .min(20, 'Cover letter must be at least 20 characters')
    .max(5000, 'Cover letter must be at most 5000 characters'),
});

export const updateApplicationBodySchema = z
  .object({
    status: applicationStatusEnum.optional(),
    reviewerNote: z
      .string()
      .trim()
      .max(2000, 'Reviewer note must be at most 2000 characters')
      .nullable()
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided to update',
  });

export const jobIdParamsSchema = z.object({
  id: z.uuid('Invalid job ID format'),
});

export const jobIdOrSlugParamsSchema = z.object({
  idOrSlug: z.string().trim().min(1).max(200),
});

export const jobApplicationParamsSchema = z.object({
  id: z.uuid('Invalid job ID format'),
  applicationId: z.uuid('Invalid application ID format'),
});

export const listJobsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  q: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  department: z
    .string()
    .trim()
    .max(60)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  workMode: workModeEnum.optional(),
  employmentType: employmentTypeEnum.optional(),
  experienceLevel: experienceLevelEnum.optional(),
  location: z
    .string()
    .trim()
    .max(100)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  minSalary: z.coerce.number().min(0).optional(),
  maxSalary: z.coerce.number().min(0).optional(),
  featured: optionalBooleanField,
  createdBy: z.uuid().optional(),
  includeExpired: optionalBooleanField,
  sortBy: jobSortEnum.default('newest'),
});

export const listMyPostedQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  search: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  status: filterStatusEnum.optional(),
  scope: z.enum(['mine', 'all']).default('mine'),
});

export const listJobApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: applicationStatusEnum.optional(),
  search: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
});

export const listMyApplicationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: applicationStatusEnum.optional(),
});

export type CreateJobInput = z.infer<typeof createJobBodySchema>;
export type UpdateJobInput = z.infer<typeof updateJobBodySchema>;
export type ApplyJobInput = z.infer<typeof applyJobBodySchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationBodySchema>;
export type ListJobsQuery = z.infer<typeof listJobsQuerySchema>;
export type ListMyPostedQuery = z.infer<typeof listMyPostedQuerySchema>;
export type ListJobApplicationsQuery = z.infer<typeof listJobApplicationsQuerySchema>;
export type ListMyApplicationsQuery = z.infer<typeof listMyApplicationsQuerySchema>;

export const createJobSchema = { body: createJobBodySchema };
export const updateJobSchema = { params: jobIdParamsSchema, body: updateJobBodySchema };
export const jobIdSchema = { params: jobIdParamsSchema };
export const jobIdOrSlugSchema = { params: jobIdOrSlugParamsSchema };
export const applyJobSchema = { params: jobIdParamsSchema, body: applyJobBodySchema };
export const listJobsSchema = { query: listJobsQuerySchema };
export const listMyPostedSchema = { query: listMyPostedQuerySchema };
export const listJobApplicationsSchema = {
  params: jobIdParamsSchema,
  query: listJobApplicationsQuerySchema,
};
export const listMyApplicationsSchema = { query: listMyApplicationsQuerySchema };
export const updateApplicationSchema = {
  params: jobApplicationParamsSchema,
  body: updateApplicationBodySchema,
};
