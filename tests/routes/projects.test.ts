import { generateUUID } from '@/lib/utils';
import { expect, test } from '../fixtures';
import { TEST_PROMPTS } from '../prompts/routes';

test.describe
  .serial('/api/projects', () => {
    let folderId: string;
    let chatId: string;
    let documentId: string;

    test('Ада может создать проектную папку', async ({ adaContext }) => {
      const response = await adaContext.request.post('/api/projects', {
        data: {
          name: 'Проект: UI ревизия',
        },
      });

      expect(response.status()).toBe(201);
      const body = await response.json();

      expect(body.folder).toMatchObject({
        name: 'Проект: UI ревизия',
      });

      folderId = body.folder.id;
      expect(folderId).toBeDefined();
    });

    test('Ада видит папку в списке проектов', async ({ adaContext }) => {
      const response = await adaContext.request.get('/api/projects');
      expect(response.status()).toBe(200);

      const body = await response.json();
      const folders = body.folders as Array<{ folder: { id: string } }>;

      expect(folders.some((item) => item.folder.id === folderId)).toBe(true);
    });

    test('Ада может добавить чат в папку', async ({ adaContext }) => {
      chatId = generateUUID();

      const chatResponse = await adaContext.request.post('/api/chat', {
        data: {
          id: chatId,
          message: TEST_PROMPTS.SKY.MESSAGE,
          selectedChatModel: 'chat-model',
          selectedVisibilityType: 'private',
        },
      });

      expect(chatResponse.status()).toBe(200);

      const response = await adaContext.request.post(
        `/api/projects/${folderId}/items`,
        {
          data: {
            resourceId: chatId,
            resourceType: 'chat',
          },
        },
      );

      expect(response.status()).toBe(201);
      const body = await response.json();
      expect(body.item.resourceType).toBe('chat');
    });

    test('В папке отображается добавленный чат', async ({ adaContext }) => {
      const response = await adaContext.request.get(
        `/api/projects/${folderId}`,
      );
      expect(response.status()).toBe(200);

      const body = await response.json();
      expect(body.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            resourceId: chatId,
            resourceType: 'chat',
          }),
        ]),
      );
    });

    test('Повторное добавление чата не создаёт дубликат', async ({
      adaContext,
    }) => {
      const response = await adaContext.request.post(
        `/api/projects/${folderId}/items`,
        {
          data: {
            resourceId: chatId,
            resourceType: 'chat',
          },
        },
      );

      expect(response.status()).toBe(201);

      const folderResponse = await adaContext.request.get(
        `/api/projects/${folderId}`,
      );
      const folderBody = await folderResponse.json();

      const chatItems = folderBody.items.filter(
        (item: { resourceType: string }) => item.resourceType === 'chat',
      );

      expect(chatItems.length).toBe(1);
    });

    test('Ада может добавить документ в папку', async ({ adaContext }) => {
      documentId = generateUUID();

      const documentResponse = await adaContext.request.post(
        `/api/document?id=${documentId}`,
        {
          data: {
            title: 'Техническое задание',
            content: 'Описание задачи',
            kind: 'text',
          },
        },
      );

      expect(documentResponse.status()).toBe(200);

      const response = await adaContext.request.post(
        `/api/projects/${folderId}/items`,
        {
          data: {
            resourceId: documentId,
            resourceType: 'document',
          },
        },
      );

      expect(response.status()).toBe(201);

      const body = await response.json();
      expect(body.item.resourceType).toBe('document');
    });

    test('Папка возвращает чат и документ', async ({ adaContext }) => {
      const response = await adaContext.request.get(
        `/api/projects/${folderId}`,
      );
      expect(response.status()).toBe(200);

      const body = await response.json();
      expect(body.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ resourceId: chatId }),
          expect.objectContaining({ resourceId: documentId }),
        ]),
      );
    });

    test('Бэббидж не имеет доступа к папке Ады', async ({ babbageContext }) => {
      const response = await babbageContext.request.get(
        `/api/projects/${folderId}`,
      );
      expect(response.status()).toBe(404);
    });

    test('Ада может удалить материал из папки', async ({ adaContext }) => {
      const folderResponse = await adaContext.request.get(
        `/api/projects/${folderId}`,
      );
      const folderBody = await folderResponse.json();
      const firstItem = folderBody.items[0];

      const response = await adaContext.request.delete(
        `/api/projects/${folderId}/items/${firstItem.id}`,
      );

      expect(response.status()).toBe(200);
    });

    test('Ада может удалить проектную папку', async ({ adaContext }) => {
      const response = await adaContext.request.delete(
        `/api/projects/${folderId}`,
      );
      expect(response.status()).toBe(200);

      const listResponse = await adaContext.request.get('/api/projects');
      const body = await listResponse.json();
      const folders = body.folders as Array<{ folder: { id: string } }>;
      expect(folders.some((item) => item.folder.id === folderId)).toBe(false);
    });
  });
