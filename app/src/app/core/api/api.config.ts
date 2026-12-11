import { HttpContextToken, HttpRequest } from '@angular/common/http';

export const API_BASE_PATH = '/api';
export const SKIP_AUTH = new HttpContextToken(() => false);

export function isProtectedApiRequest(request: HttpRequest<unknown>): boolean {
  return request.url.startsWith(`${API_BASE_PATH}/`) && !request.context.get(SKIP_AUTH);
}
