import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { injectQuery } from '@tanstack/angular-query-experimental';
import { AskedRequest, LoadErrorComponent } from '@shared/component/business/load-error/load-error';
import { LANGUAGES } from '@shared/constants/languages';
import { LocalDigitsPipe } from '@shared/pipes/local-digits.pipe';
import { AppInfoService } from '@shared/service/integration/appinfo/appinfo.service';
import { DictionaryService } from '@shared/service/integration/dictionary/dictionary.service';
import { HadithService } from '@shared/service/integration/hadith/hadith.service';
import { ReciterService } from '@shared/service/integration/reciter/reciter.service';
import { TafsirService } from '@shared/service/integration/tafsir/tafsir.service';
import { TopicService } from '@shared/service/integration/topic/topic.service';
import { SettingsService } from '@shared/service/settings.service';
import { intlLocale, numberFormat } from '@shared/utils/digits';
import { reportLink } from '@shared/utils/quran-text';

/** A list whose items are counted. */
interface CountedList extends AskedRequest {
  /** Whether its answer is still on its way. */
  readonly isPending: () => boolean;
}

/** One number of the content. */
interface Count {
  /** The key of what is counted. */
  readonly label: string;
  /** How many, as the interface writes it. */
  readonly shown: string;
}

/**
 * About (F15): what the application is and what it promises, its content in numbers, its author and its open code, the way to the guide
 * and to report a mistake, then every content source with its licence. The numbers are counted from the backend's lists, in the browser
 * only, so that the page itself does not carry the lists.
 */
@Component({
  host: { class: 'design-page' },
  selector: 'tj-about',
  imports: [LoadErrorComponent, LocalDigitsPipe, TranslatePipe, RouterLink],
  templateUrl: './about.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutComponent {
  /** The backend's application facts. */
  private readonly appInfo = inject(AppInfoService);

  /** The page's language, part of the query keys (the answers are in that language). */
  protected readonly settings = inject(SettingsService);

  /** The application's facts. */
  protected readonly info = injectQuery(() => ({
    queryKey: ['app-info', this.settings.preferences().lang],
    queryFn: () => this.appInfo.getAppInfo(),
  }));

  /** The content sources. */
  protected readonly sources = injectQuery(() => ({
    queryKey: ['content-version', this.settings.preferences().lang],
    queryFn: () => this.appInfo.getContentVersion(),
  }));

  /** The open code of the application. */
  protected readonly code = 'https://github.com/tajweedforall';

  /** The link that reports a mistake in the application. */
  protected readonly report = reportLink('the application');

  /** Whether the page is drawn in the browser: the lists are asked for only then. */
  private readonly shown = signal(false);

  /** The reciters. */
  private readonly reciterService = inject(ReciterService);

  /** The reciters' list. */
  private readonly reciters = injectQuery(() => ({
    queryKey: ['reciters', this.settings.preferences().lang],
    queryFn: () => this.reciterService.getReciters(),
    enabled: this.shown(),
  }));

  /** The tafsirs. */
  private readonly tafsirService = inject(TafsirService);

  /** The tafsirs' list. */
  private readonly tafsirs = injectQuery(() => ({ queryKey: ['tafsirs'], queryFn: () => this.tafsirService.getTafsirs(), enabled: this.shown() }));

  /** The hadith. */
  private readonly hadithService = inject(HadithService);

  /** The hadith books. */
  private readonly collections = injectQuery(() => ({
    queryKey: ['hadith-collections'],
    queryFn: () => this.hadithService.getCollections(),
    enabled: this.shown(),
  }));

  /** The dictionary. */
  private readonly dictionaryService = inject(DictionaryService);

  /** The dictionary's books. */
  private readonly dictionaries = injectQuery(() => ({
    queryKey: ['dictionaries'],
    queryFn: () => this.dictionaryService.getDictionaries(),
    enabled: this.shown(),
  }));

  /** The subjects. */
  private readonly topicService = inject(TopicService);

  /** The subjects' list. */
  private readonly topics = injectQuery(() => ({ queryKey: ['topics'], queryFn: () => this.topicService.getTopics(), enabled: this.shown() }));

  /** The lists the numbers are counted from. */
  private readonly lists: readonly CountedList[] = [
    this.reciters, this.tafsirs, this.collections, this.dictionaries, this.topics,
  ];

  /** Every request of the page, to say when an answer did not come and to ask for it again. */
  protected readonly requests: readonly AskedRequest[] = [this.info, this.sources, ...this.lists];

  /** Whether a list is still on its way: the room of its number is kept, so that what stands below does not move. */
  protected readonly counting = computed(() => !this.shown() || this.lists.some((q) => q.isPending()));

  /** The numbers that are here; a list that has not come has none. */
  protected readonly counts = computed<Count[]>(() => {
    const books = this.collections.data()?.collections;
    const reciters = this.reciters.data();
    const all: [label: string, n: number | undefined][] = [
      ['how.reciters', reciters?.length],
      ['how.recitations', reciters?.reduce((n, r) => n + r.recitations.length, 0)],
      ['how.tafsirs', this.tafsirs.data()?.tafsirs.length],
      ['about.hadiths', books?.reduce((n, b) => n + b.hadithCount, 0)],
      ['how.collections', books?.length],
      ['feature.f54', this.topics.data()?.groups.reduce((n, g) => n + g.topics.length, 0)],
      ['how.entries', this.dictionaries.data()?.dictionaries.reduce((n, d) => n + d.entryCount, 0)],
      ['how.languages', LANGUAGES.length],
    ];
    const format = numberFormat(intlLocale(this.settings.preferences().lang));
    return all.flatMap(([label, n]) => (n ? [{ label, shown: format.format(n) }] : []));
  });

  /** Asks for the lists once the page is in the browser. */
  constructor() {
    afterNextRender(() => this.shown.set(true));
  }
}
