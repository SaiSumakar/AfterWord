import type {
  SearchRepository,
  SearchResults,
} from "@/domain/repositories/search.repository";
import { NO_FILTERS, type SearchFilters } from "@/domain/search-filters";

export class SearchService {
  constructor(private readonly searchRepository: SearchRepository) {}

  /**
   * Search books and notes by keyword, narrowed by filters.
   */
  search(query: string, filters: SearchFilters = NO_FILTERS): Promise<SearchResults> {
    return this.searchRepository.search(query, filters);
  }

  /**
   * Make sure the search index is built. Call once at app startup, after migrations.
   */
  ensureIndex(): Promise<void> {
    return this.searchRepository.ensureIndex();
  }
}