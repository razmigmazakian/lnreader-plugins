import { load } from 'cheerio';
import { fetchApi } from '@libs/fetch';
import { Plugin } from '@/types/plugin';
import {
  PluginError,
  assertNoChallenge,
  checkResponse,
  createPluginError,
} from '@libs/pluginError';

class MtlNovelMe implements Plugin.PluginBase {
  id = 'mtlnovelme';
  name = 'MTL Novel ME';
  icon = 'siteNotAvailable.png';
  site = 'https://mtlnovel.me';
  version = '1.0.0';

  resolveUrl = (path: string) => {
    const url = new URL(path, this.site);
    if (url.origin !== this.site) {
      throw createPluginError(PluginError.InvalidResponse, { url: path });
    }
    return url.href;
  };

  private async page(path: string) {
    const url = this.resolveUrl(path);
    const response = await fetchApi(url);
    checkResponse(response);
    const html = await response.text();
    assertNoChallenge(html, url, response.url);
    return load(html);
  }

  private async list(path: string) {
    const $ = await this.page(path);
    const novels: Plugin.NovelItem[] = [];
    $('a[href^="/info/"] img').each((_, img) => {
      const path = $(img).closest('a').attr('href');
      const name = $(img)
        .attr('alt')
        ?.replace(/ poster$/i, '')
        .trim();
      const src = $(img).attr('src');
      if (path && name) {
        novels.push({ path, name, cover: src && this.resolveUrl(src) });
      }
    });
    return novels;
  }

  popularNovels(page: number) {
    return this.list('/list/?page=' + page);
  }

  async searchNovels(term: string, page: number) {
    if (!term.trim()) return [];
    return this.list(
      '/search/?keyword=' + encodeURIComponent(term.trim()) + '&page=' + page,
    );
  }

  async parseNovel(path: string): Promise<Plugin.SourceNovel> {
    const slug = /^\/info\/([\w-]+)\/?$/.exec(path)?.[1];
    if (!slug)
      throw createPluginError(PluginError.InvalidResponse, { url: path });
    const $ = await this.page(path);
    const img = $('img[itemprop="image"]').first();
    const name = img.attr('alt')?.trim();
    const src = img.attr('src');
    const list = await this.page('/ajax/chapters/?slug=' + slug);
    const chapters: Plugin.ChapterItem[] = [];
    list('.chapter-group a[href]').each((_, link) => {
      const href = list(link).attr('href');
      if (href) chapters.push({ path: href, name: list(link).text().trim() });
    });
    if (!name || !chapters.length) {
      throw createPluginError(PluginError.InvalidResponse, { url: path });
    }
    return { name, path, cover: src && this.resolveUrl(src), chapters };
  }

  async parseChapter(path: string) {
    const $ = await this.page(path);
    const text = $('article.m-card p')
      .map((_, p) => $('<p>').text($(p).text()).toString())
      .get()
      .join('');
    if (!text) throw createPluginError(PluginError.EmptyContent, { url: path });
    return text;
  }
}

export default new MtlNovelMe();
