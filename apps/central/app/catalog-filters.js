export function catalogFilters(query) {
  return {
    branch: ['A', 'B'].includes(query.branch) ? query.branch : '',
    tool: typeof query.tool === 'string' ? query.tool.slice(0, 120) : '',
    available: query.available === '1',
  };
}

export function catalogHref(path, { branch, tool, available }) {
  const search = new URLSearchParams();
  if (tool) search.set('tool', tool);
  if (branch) search.set('branch', branch);
  if (available) search.set('available', '1');
  return search.size ? path + '?' + search : path;
}

export const canRequest = (item) => item.connected && item.status === 'available';
