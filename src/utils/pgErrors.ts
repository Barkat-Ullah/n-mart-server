import { ApiError } from './ApiError';

interface PgDatabaseError {
  code: string;
  constraint?: string;
  detail?: string;
  table?: string;
}

function isPgDatabaseError(error: unknown): error is PgDatabaseError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  );
}

const UNIQUE_CONSTRAINT_MESSAGES: Record<string, string> = {
  idx_users_email: 'An account with this email already exists',
  users_email_key: 'An account with this email already exists',
  idx_categories_title_active: 'A category with this title already exists',
  idx_categories_slug_active: 'A category with this slug already exists',
  idx_products_slug_active: 'A product with this slug already exists',
  idx_products_sku_active: 'A product with this SKU already exists',
  idx_product_reviews_product_user: 'You have already reviewed this product',
  jobs_slug_key: 'A job posting with this slug already exists',
  uq_job_applications_job_applicant: 'You have already applied for this job',
};

export function mapPgError(error: unknown): ApiError | null {
  if (!isPgDatabaseError(error)) {
    return null;
  }

  switch (error.code) {
    case '23505': {
      const message =
        (error.constraint && UNIQUE_CONSTRAINT_MESSAGES[error.constraint]) ??
        'A record with this unique value already exists';
      return ApiError.conflict(message);
    }
    case '23503':
      return ApiError.badRequest('Referenced resource does not exist');
    case '22P02':
      return ApiError.badRequest('Invalid input syntax');
    case '23514':
      return ApiError.badRequest('Input violates a database constraint');
    default:
      return null;
  }
}
