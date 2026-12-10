export const loadExcelJS = async () => {
  const mod = await import('exceljs');
  return mod.default || mod;
};

export const loadXLSX = () => import('xlsx');

export const loadJSZip = async () => {
  const mod = await import('jszip');
  return mod.default || mod;
};

export const loadDocxRenderAsync = async () => {
  const { renderAsync } = await import('docx-preview');
  return renderAsync;
};
