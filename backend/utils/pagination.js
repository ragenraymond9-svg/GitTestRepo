export function parsePagination(queryParams = {}) {
  const page = Math.max(parseInt(queryParams.page || '1', 10), 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit || '20', 10), 1), 100);
  const offset = (page - 1) * limit;
  const sort = queryParams.sort || 'created_at';
  const order = (queryParams.order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  const search = queryParams.search || queryParams.q || null;
  return { page, limit, offset, sort, order, search };
}

export function getPaginationMeta(total, page, limit) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 0
  };
}
