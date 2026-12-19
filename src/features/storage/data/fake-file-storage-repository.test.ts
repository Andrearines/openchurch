import { describe, expect, it } from 'vitest';
import { FakeFileStorageRepository } from './fake-file-storage-repository';

describe('FakeFileStorageRepository', () => {
  it('guarda, lee y borra objetos', async () => {
    const storage = new FakeFileStorageRepository();
    await storage.put('logos/a.png', new Uint8Array([1, 2, 3, 4]), 'image/png');

    const object = await storage.get('logos/a.png');
    expect(object.body).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(object.contentType).toBe('image/png');
    expect(object.status).toBe(200);

    await storage.delete('logos/a.png');
    expect(storage.deletedKeys).toEqual(['logos/a.png']);
    await expect(storage.get('logos/a.png')).rejects.toThrow(/no encontrado/);
  });

  it('sirve solo el fragmento pedido con metadatos de rango', async () => {
    const storage = new FakeFileStorageRepository();
    await storage.put('logos/a.png', new Uint8Array([10, 20, 30, 40]), 'image/png');

    const object = await storage.get('logos/a.png', { start: 1, end: 2 });
    expect(object.body).toEqual(new Uint8Array([20, 30]));
    expect(object.status).toBe(206);
    expect(object.contentRange).toBe('bytes 1-2/4');
  });
});
