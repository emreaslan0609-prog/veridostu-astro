export const searchAssetDirectory = 'search-assets';
export const searchAssetBase = `${(import.meta.env?.BASE_URL || '/').replace(/\/$/, '')}/${searchAssetDirectory}/`;
export const searchEntryFilename = 'search.js';
export const searchEntryUrl = `${searchAssetBase}${searchEntryFilename}`;
