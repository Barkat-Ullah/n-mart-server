CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(180) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  company_name VARCHAR(120) NOT NULL,
  company_logo TEXT NULL,
  company_website VARCHAR(255) NULL,
  department VARCHAR(60) NOT NULL,
  location VARCHAR(140) NOT NULL,
  work_mode VARCHAR(20) NOT NULL DEFAULT 'remote'
    CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
  employment_type VARCHAR(20) NOT NULL DEFAULT 'full_time'
    CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'internship')),
  experience_level VARCHAR(20) NOT NULL DEFAULT 'mid'
    CHECK (experience_level IN ('entry', 'mid', 'senior', 'lead')),
  experience_label VARCHAR(60) NOT NULL DEFAULT '2-4 yrs',
  salary_min NUMERIC(12, 2) NULL CHECK (salary_min IS NULL OR salary_min >= 0),
  salary_max NUMERIC(12, 2) NULL CHECK (salary_max IS NULL OR salary_max >= 0),
  salary_currency VARCHAR(10) NOT NULL DEFAULT 'USD'
    CHECK (salary_currency IN ('USD', 'BDT', 'EUR')),
  salary_period VARCHAR(12) NOT NULL DEFAULT 'year'
    CHECK (salary_period IN ('year', 'month', 'hour')),
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  responsibilities TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  requirements TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  benefits TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  skills TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  vacancies INTEGER NOT NULL DEFAULT 1 CHECK (vacancies >= 1 AND vacancies <= 500),
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'closed', 'draft')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_jobs_salary_range
    CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min)
);

CREATE INDEX IF NOT EXISTS idx_jobs_status_expires_created
  ON jobs (status, expires_at DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_jobs_department
  ON jobs (LOWER(department));

CREATE INDEX IF NOT EXISTS idx_jobs_work_mode
  ON jobs (work_mode);

CREATE INDEX IF NOT EXISTS idx_jobs_employment_type
  ON jobs (employment_type);

CREATE INDEX IF NOT EXISTS idx_jobs_created_by
  ON jobs (created_by, created_at DESC);

DROP TRIGGER IF EXISTS trg_jobs_set_updated_at ON jobs;
CREATE TRIGGER trg_jobs_set_updated_at
BEFORE UPDATE ON jobs
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  applicant_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(30) NULL,
  resume_url TEXT NOT NULL,
  resume_file_name VARCHAR(255) NULL,
  portfolio_url TEXT NULL,
  linkedin_url TEXT NULL,
  expected_salary VARCHAR(80) NULL,
  years_of_experience VARCHAR(40) NULL,
  cover_letter TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'reviewed', 'shortlisted', 'interview', 'hired', 'rejected')),
  reviewer_note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_job_applications_job_applicant UNIQUE (job_id, applicant_id)
);

CREATE INDEX IF NOT EXISTS idx_job_applications_job_created
  ON job_applications (job_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_applications_applicant_created
  ON job_applications (applicant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_applications_status
  ON job_applications (job_id, status);

DROP TRIGGER IF EXISTS trg_job_applications_set_updated_at ON job_applications;
CREATE TRIGGER trg_job_applications_set_updated_at
BEFORE UPDATE ON job_applications
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS saved_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_saved_jobs_user_job UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_jobs_user_created
  ON saved_jobs (user_id, created_at DESC);
