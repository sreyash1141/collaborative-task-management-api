let token = '';
export function setToken(value) { token = value; }
export async function request(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options,
    headers: { ...(options.body ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:'Bearer ' + token} : {}), ...options.headers },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({}));
    const error = new Error(problem.errors?.join(', ') || problem.detail || (response.status === 401 ? 'Your session has expired. Please sign in again.' : 'Request failed (' + response.status + ').'));
    error.status = response.status; throw error;
  }
  return response.status === 204 ? null : response.json();
}
export async function allPages(path) {
  const result = []; let page = 0;
  while (true) {
    const data = await request(path + (path.includes('?') ? '&' : '?') + 'size=100&page=' + page);
    result.push(...data.content);
    if (++page >= data.totalPages) return result;
  }
}
