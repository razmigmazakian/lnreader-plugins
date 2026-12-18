import { load } from 'cheerio';
import { fetchApi } from '@libs/fetch';
import { Plugin } from '@/types/plugin';
import {
  PluginError,
  assertNoChallenge,
  checkResponse,
  createPluginError,
} from '@libs/pluginError';

class ReadOnlineFreeBook implements Plugin.PluginBase {
  id = 'readonlinefreebook';
  name = 'Read Online Free Book';
  icon = 'siteNotAvailable.png';
  site = 'https://readonlinefreebook.com';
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

  private async list(path: string, pageNo: number) {
    const $ = await this.page(pageNo > 1 ? path + '/p/' + pageNo : path);
    const novels: Plugin.NovelItem[] = [];
    $('.item .images a[href]').each((_, el) => {
      const img = $(el).find('img');
      const name = img.attr('alt')?.trim();
      const path = $(el).attr('href');
      const src = img.attr('src');
      if (name && path) {
        novels.push({ name, path, cover: src && this.resolveUrl(src) });
      }
    });
    return novels;
  }

  popularNovels(pageNo: number) {
    return this.list('/new', pageNo);
  }

  async searchNovels(term: string, pageNo: number) {
    if (!term.trim()) return [];
    return this.list(
      '/index/search/q/' + encodeURIComponent(term.trim()),
      pageNo,
    );
  }

  async parseNovel(path: string): Promise<Plugin.SourceNovel> {
    const $ = await this.page(path);
    const img = $('.intro_novel .images img').first();
    const name = img.attr('alt')?.trim();
    const src = img.attr('src');
    const chapters: Plugin.ChapterItem[] = [];
    $('.list-page-novel td a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (href) chapters.push({ path: href, name: $(el).text().trim() });
    });
    if (!name || !chapters.length) {
      throw createPluginError(PluginError.InvalidResponse, { url: path });
    }
    return {
      path,
      name,
      cover: src && this.resolveUrl(src),
      summary: $('.des_novel').first().text().trim(),
      chapters,
    };
  }

  async parseChapter(path: string) {
    const $ = await this.page(path);
    const body = $('.intro_novel .content_novel #des_novel');
    body.find('script, style, iframe, noscript, ins').remove();
    if (!body.text().trim()) {
      throw createPluginError(PluginError.EmptyContent, { url: path });
    }
    return body.html()!.trim();
  }
}

export default new ReadOnlineFreeBook();
