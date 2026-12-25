// Fica em globalThis porque cada rota do Next tem a própria cópia dos módulos.
type Hit = { at: number; body: string; etag: string };
const state = globalThis as typeof globalThis & { movvaCatalog?: Map<string, Hit> };
export const memo = (state.movvaCatalog ??= new Map<string, Hit>());
export const clearCatalog = () => memo.clear();
