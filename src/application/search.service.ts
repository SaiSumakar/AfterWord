import type {
  SearchRepository,
  SearchResults,
} from "@/domain/repositories/search.repository";

export class SearchService {
  constructor(private readonly searchRepository: SearchRepository) {}

  /**
   * Search books and notes by keyword.
   */
  search(query: string): Promise<SearchResults> {
    return this.searchRepository.search(query);
  }

  /**
   * Make sure the search index is built. Call once at app startup, after migrations.
   */
  ensureIndex(): Promise<void> {
    return this.searchRepository.ensureIndex();
  }
}