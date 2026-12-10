import api from '@/lib/apiClient';

const notifyBinUpdated = () => {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('bin:updated'));
    }
};

export const getBinSummary = () =>
    api.get('/bin', {
        params: { summaryOnly: true }
    });

export const getBinItems = (entity, page = 1, limit = 20) =>
    api.get('/bin', {
        params: {
            ...(entity ? { entity } : {}),
            page,
            limit
        }
    });

export const restoreBinItem = (entity, id, payload = {}) =>
    api.post(`/bin/${entity}/${id}/restore`, payload).then((res) => {
        notifyBinUpdated();
        return res;
    });

export const permanentDeleteBinItem = (entity, id) =>
    api.delete(`/bin/${entity}/${id}/permanent`).then((res) => {
        notifyBinUpdated();
        return res;
    });

export const emptyBin = (entity) =>
    api.delete('/bin/empty', {
        params: entity ? { entity } : {}
    }).then((res) => {
        notifyBinUpdated();
        return res;
    });
