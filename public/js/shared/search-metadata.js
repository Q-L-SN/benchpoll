import { sceneSummary, scenePath } from './topics.js';

export const SITE_TAGLINE = 'Define Super Intelligence, democratically.';
export const SITE_TITLE = 'BenchPoll - Define Super Intelligence, democratically';
export const SITE_DESCRIPTION = 'Compare AI models using the benchmarks and weights you choose. Open a model score to see which results were measured and which were estimated.';
export const SITE_SOCIAL_IMAGE = '/assets/share-cards-20261130-v2/01-comic-ink-20261201.png';
export const SITE_SOCIAL_IMAGE_ALT = 'Viewed from above, four hands pour colored benchmark liquids that begin to mingle around the BenchPoll logo.';

export function topicSearchMetadata(topic, sceneID = null) {
    const scene = (topic.scenes ?? []).find(item => Number(item.ID) === Number(sceneID))
        ?? (sceneID == null ? topic.scenes?.find(item => item.isDefault) : null);
    const name = scene ? `${topic.name}: ${scene.name}` : topic.name;
    const path = scene ? scenePath(topic.url, scene) : topic.url;
    return { title: `${name} AI Index | BenchPoll`, name,
        description: `${sceneSummary(topic, scene)} Compare AI models using public evaluation weights, scores and coverage.`,
        path, scene };
}

export function updateTopicSearchMetadata(topic, sceneID = null, root = document) {
    if (topic.isPrivate) {
        root.title = `${topic.name} - Private AI Index | BenchPoll`;
        root.querySelector('#bp-search-structured-data')?.remove();
        root.querySelector('link[rel="canonical"]')?.remove();
        return;
    }
    const metadata = topicSearchMetadata(topic, sceneID);
    root.title = metadata.title;
    for (const [selector, value] of [
        ['meta[name="description"]', metadata.description], ['meta[property="og:title"]', metadata.title],
        ['meta[property="og:description"]', metadata.description], ['meta[name="twitter:title"]', metadata.title],
        ['meta[name="twitter:description"]', metadata.description]
    ]) root.querySelector(selector)?.setAttribute('content', value);
    const canonical = root.querySelector('link[rel="canonical"]');
    if (canonical) {
        const url = new URL(metadata.path, canonical.href).href;
        canonical.href = url;
        root.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
        // Interactive filters and personal weights can replace the public server snapshot.
        const structured = root.querySelector('#bp-search-structured-data');
        if (structured) {
            const data = JSON.parse(structured.textContent);
            const page = data['@graph']?.find(item => item['@id']?.endsWith('#page'));
            if (page) {
                if (page.url !== url) {
                    data['@graph'] = data['@graph'].filter(item => item['@type'] !== 'BreadcrumbList');
                    delete page.breadcrumb;
                }
                page['@id'] = url + '#page'; page.url = url; page.name = metadata.title;
                page.description = metadata.description; delete page.mainEntity;
                data['@graph'] = data['@graph'].filter(item => item['@type'] !== 'ItemList');
                structured.textContent = JSON.stringify(data);
            }
        }
    }
}
