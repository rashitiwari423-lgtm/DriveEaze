import axios, { type AxiosError } from 'axios';

export interface MobileApiError {
  status: number;
  message: string;
  isOffline: boolean;
  isUnauthorized: boolean;
  isForbidden: boolean;
}

const DEFAULT_FALLBACK = 'Something went wrong. Please try again.';

export function mapApiError(error: unknown): MobileApiError {
  if (!axios.isAxiosError(error)) {
    return {
      status: 0,
      message: DEFAULT_FALLBACK,
      isOffline: false,
      isUnauthorized: false,
      isForbidden: false,
    };
  }

  const axiosError = error as AxiosError<{ message?: string }>;
  if (!axiosError.response) {
    return {
      status: 0,
      message: 'No internet connection or server is unreachable.',
      isOffline: true,
      isUnauthorized: false,
      isForbidden: false,
    };
  }

  const status = axiosError.response.status;
  const serverMessage = axiosError.response.data?.message;

  if (status === 401) {
    return {
      status,
      message: serverMessage || 'Your session has expired. Please sign in again.',
      isOffline: false,
      isUnauthorized: true,
      isForbidden: false,
    };
  }

  if (status === 403) {
    return {
      status,
      message: serverMessage || 'You do not have permission to perform this action.',
      isOffline: false,
      isUnauthorized: false,
      isForbidden: true,
    };
  }

  return {
    status,
    message: serverMessage || DEFAULT_FALLBACK,
    isOffline: false,
    isUnauthorized: false,
    isForbidden: false,
  };
}
