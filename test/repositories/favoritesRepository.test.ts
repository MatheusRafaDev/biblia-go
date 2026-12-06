import { describe, it, expect, beforeEach } from 'vitest';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import { FavoritesRepository } from '@/src/shared/db/repositories/favoritesRepository';

describe('FavoritesRepository', () => {
  let db: MockSqliteDb;
  let repo: FavoritesRepository;

  beforeEach(() => {
    db = new MockSqliteDb();
    repo = new FavoritesRepository(db);
  });

  it('deve alternar favorito (adicionar e remover na segunda chamada)', async () => {
    const isFavInitial = await repo.isFavorite('ACF11', 1, 1, 1);
    expect(isFavInitial).toBe(false);

    // Adiciona favorito
    const added = await repo.toggleFavorite('ACF11', 1, 1, 1, '#FFF59D');
    expect(added).toBe(true);

    const isFavAfterAdd = await repo.isFavorite('ACF11', 1, 1, 1);
    expect(isFavAfterAdd).toBe(true);

    // Remove favorito
    const removed = await repo.toggleFavorite('ACF11', 1, 1, 1);
    expect(removed).toBe(false);

    const isFavAfterRemove = await repo.isFavorite('ACF11', 1, 1, 1);
    expect(isFavAfterRemove).toBe(false);
  });

  it('deve permitir adicionar e atualizar anotação de estudo no versículo favorito', async () => {
    await repo.toggleFavorite('ACF11', 1, 1, 1, '#FFF59D');
    await repo.updateFavoriteNote('ACF11', 1, 1, 1, 'Versículo fundamental da criação do universo.');

    const favs = await repo.getFavorites('ACF11');
    expect(favs).toHaveLength(1);
    expect(favs[0].note).toBe('Versículo fundamental da criação do universo.');

    // Trocar a cor de destaque deve preservar a anotação e tags existentes
    const stillFav = await repo.toggleFavorite('ACF11', 1, 1, 1, '#DBE9D4');
    expect(stillFav).toBe(true);
    const updatedFavs = await repo.getFavorites('ACF11');
    expect(updatedFavs).toHaveLength(1);
    expect(updatedFavs[0].highlight_color).toBe('#DBE9D4');
    expect(updatedFavs[0].note).toBe('Versículo fundamental da criação do universo.');
  });

  it('deve registrar tombstone ao remover favorito e limpar ao re-adicionar ou sincronizar', async () => {
    await repo.toggleFavorite('ACF11', 19, 23, 1, '#FFF59D');
    expect(await repo.getDeletedFavorites()).toHaveLength(0);

    // Remover gera tombstone
    await repo.toggleFavorite('ACF11', 19, 23, 1);
    const deleted = await repo.getDeletedFavorites();
    expect(deleted).toHaveLength(1);
    expect(deleted[0].book_id).toBe(19);
    expect(deleted[0].chapter).toBe(23);
    expect(deleted[0].verse).toBe(1);

    // Re-adicionar limpa tombstone
    await repo.toggleFavorite('ACF11', 19, 23, 1, '#A7F3D0');
    expect(await repo.getDeletedFavorites()).toHaveLength(0);

    // Aplicar deleção vinda da nuvem remove localmente sem deixar tombstone pendente
    await repo.applyCloudFavorite({
      translationId: 'ACF11',
      bookId: 19,
      chapter: 23,
      verse: 1,
      highlightColor: null,
      note: null,
      deleted: true,
    });
    expect(await repo.isFavorite('ACF11', 19, 23, 1)).toBe(false);
    expect(await repo.getDeletedFavorites()).toHaveLength(0);
  });
});

