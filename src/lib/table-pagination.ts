const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50];

export function parseTablePagination(params: {
  page?: string;
  pageSize?: string;
}) {
  const parsedPage = Number(params.page);
  const parsedPageSize = Number(params.pageSize);

  return {
    page: Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    pageSize: PAGE_SIZE_OPTIONS.includes(parsedPageSize) ? parsedPageSize : 10,
  };
}
