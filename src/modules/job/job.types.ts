import type { UserRole } from '../../types/express';

export type WorkMode = 'remote' | 'hybrid' | 'onsite';
export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'internship';
export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'lead';
export type SalaryCurrency = 'USD' | 'BDT' | 'EUR';
export type SalaryPeriod = 'year' | 'month' | 'hour';
export type JobStatus = 'open' | 'closed' | 'draft';
export type EffectiveJobStatus = JobStatus | 'expired';
export type JobApplicationStatus =
  'pending' | 'reviewed' | 'shortlisted' | 'interview' | 'hired' | 'rejected';

export type JobSortOption =
  'newest' | 'closing_soon' | 'salary_high' | 'salary_low' | 'most_applied';

export interface JobCreatorInfo {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  role: UserRole;
  isVerified: boolean;
}

export interface Job {
  id: string;
  slug: string;
  title: string;
  companyName: string;
  companyLogo: string | null;
  companyWebsite: string | null;
  department: string;
  location: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  experienceLabel: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: SalaryCurrency;
  salaryPeriod: SalaryPeriod;
  summary: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  vacancies: number;
  status: JobStatus;
  effectiveStatus: EffectiveJobStatus;
  isExpired: boolean;
  daysLeft: number;
  isFeatured: boolean;
  expiresAt: Date;
  createdBy: string;
  creator: JobCreatorInfo;
  applicantsCount: number;
  hasApplied: boolean;
  isSaved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface JobApplicantProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  isVerified: boolean;
}

export interface JobSummaryRef {
  id: string;
  slug: string;
  title: string;
  companyName: string;
  companyLogo: string | null;
  department: string;
  location: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  status: JobStatus;
  effectiveStatus: EffectiveJobStatus;
  expiresAt: Date;
}

export interface JobApplication {
  id: string;
  jobId: string;
  applicantId: string;
  fullName: string;
  email: string;
  phone: string | null;
  resumeUrl: string;
  resumeFileName: string | null;
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  expectedSalary: string | null;
  yearsOfExperience: string | null;
  coverLetter: string;
  status: JobApplicationStatus;
  reviewerNote: string | null;
  applicant: JobApplicantProfile;
  job?: JobSummaryRef;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateJobData {
  slug: string;
  title: string;
  companyName: string;
  companyLogo: string | null;
  companyWebsite: string | null;
  department: string;
  location: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  experienceLabel: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: SalaryCurrency;
  salaryPeriod: SalaryPeriod;
  summary: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  vacancies: number;
  status: JobStatus;
  isFeatured: boolean;
  expiresAt: Date;
  createdBy: string;
}

export interface UpdateJobData {
  slug?: string;
  title?: string;
  companyName?: string;
  companyLogo?: string | null;
  companyWebsite?: string | null;
  department?: string;
  location?: string;
  workMode?: WorkMode;
  employmentType?: EmploymentType;
  experienceLevel?: ExperienceLevel;
  experienceLabel?: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: SalaryCurrency;
  salaryPeriod?: SalaryPeriod;
  summary?: string;
  description?: string;
  responsibilities?: string[];
  requirements?: string[];
  benefits?: string[];
  skills?: string[];
  vacancies?: number;
  status?: JobStatus;
  isFeatured?: boolean;
  expiresAt?: Date;
}

export interface CreateJobApplicationData {
  jobId: string;
  applicantId: string;
  fullName: string;
  email: string;
  phone: string | null;
  resumeUrl: string;
  resumeFileName: string | null;
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  expectedSalary: string | null;
  yearsOfExperience: string | null;
  coverLetter: string;
}

export interface UpdateJobApplicationData {
  status?: JobApplicationStatus;
  reviewerNote?: string | null;
}

export interface JobPaginationMeta extends Record<string, unknown> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PostedJobsStats {
  total: number;
  openCount: number;
  expiredCount: number;
  closedCount: number;
  draftCount: number;
  totalApplications: number;
}

export interface JobApplicationsStats {
  total: number;
  pendingCount: number;
  reviewedCount: number;
  shortlistedCount: number;
  interviewCount: number;
  hiredCount: number;
  rejectedCount: number;
}
