import CrudRepository from './crud.repository.js';
import { QrCode } from '../Models/index.js';

/**
 * Concrete repository for the QrCode mapping model. Inherits generic CRUD from
 * {@link CrudRepository} and adds QR-specific queries.
 */
class QrRepository extends CrudRepository {
  constructor() {
    super(QrCode);
  }

  /** Resolve a local document by its Short.io string id. */
  async findByShortioIdString(shortioIdString) {
    return this.model.findOne({ shortioIdString });
  }

  /**
   * Paginated search across the user-facing fields (title, destination URL,
   * short URL, slug). `search` is matched case-insensitively; `status` filters
   * by lifecycle state. Falls back to the base list behaviour when no search
   * term is given.
   *
   * @param {{ search?: string, status?: string }} filters
   * @param {{ page?: number, limit?: number }} pagination
   */
  async searchAndPaginate({ search, status } = {}, pagination = {}) {
    const filter = {};
    if (status) filter.status = status;

    if (search) {
      const rx = new RegExp(escapeRegExp(search), 'i');
      filter.$or = [{ title: rx }, { destinationUrl: rx }, { shortUrl: rx }, { slug: rx }];
    }

    return this.findAll(filter, pagination);
  }
}

/** Escape user input before using it inside a RegExp. */
const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default QrRepository;
